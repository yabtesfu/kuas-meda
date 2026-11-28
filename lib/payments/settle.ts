import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { getProvider } from "./provider";

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

export type SettleOutcome = "settled" | "refund" | "unreachable" | "unknown" | "off";

/**
 * Asks the gateway about one payment and applies its answer. Webhooks, the
 * return page and the reconcile job all come through here, so the outcome
 * only ever comes from the gateway's verify call.
 */
export async function settle(txRef: string): Promise<SettleOutcome> {
  const provider = getProvider();
  const admin = createAdminClient();
  if (!provider || !admin) return "off";

  const answer = await provider.verify(txRef);
  if (!answer) return "unreachable";
  await admin.rpc("log_payment_event", {
    p_provider: provider.name,
    p_tx_ref: txRef,
    p_kind: "verify",
    p_signature_ok: null,
    p_body: answer.raw ?? {},
  });

  const { data, error } = await admin.rpc("settle_payment", {
    p_tx_ref: txRef,
    p_result: answer.result,
    p_paid_santim: answer.paidSantim,
    p_currency: answer.currency,
    p_provider_ref: answer.providerRef,
    p_method: answer.method,
    p_fee_santim: answer.feeSantim,
  });
  if (error) {
    if (error.message.includes("unknown payment")) return "unknown";
    console.error("payments: settle failed", txRef, error.message);
    return "unreachable";
  }
  if (data === "refund") {
    await sendRefund(admin, txRef);
    return "refund";
  }
  return "settled";
}

/** Sends the refund for a payment waiting on one. */
export async function sendRefund(admin: Admin, txRef: string): Promise<boolean> {
  const provider = getProvider();
  if (!provider) return false;
  const { data: payment } = await admin
    .from("payments")
    .select("status, paid_santim, note")
    .eq("tx_ref", txRef)
    .maybeSingle();
  if (!payment || payment.status !== "refund_pending" || !payment.paid_santim) return false;

  const reason = payment.note || "Refund from Kuas Meda";
  const { ok, raw } = await provider.refund(txRef, Number(payment.paid_santim), reason);
  await admin.rpc("log_payment_event", {
    p_provider: provider.name,
    p_tx_ref: txRef,
    p_kind: "refund",
    p_signature_ok: null,
    p_body: (raw as object) ?? {},
  });
  const message = (raw as { message?: unknown } | null)?.message;
  await admin.rpc("refund_settled", {
    p_tx_ref: txRef,
    p_ok: ok,
    p_note: ok ? null : `Refund refused: ${typeof message === "string" ? message : "no answer"}`,
  });
  return ok;
}

type LedgerRow = {
  tx_ref: string;
  status: string;
  paid_santim: number | null;
  hold_expires_at: string;
};

const PAID = ["succeeded", "refund_pending", "refunded"];

/**
 * Checks every open payment and every payment changed in the last three
 * days against the gateway, settles what drifted, sends waiting refunds, and
 * records the run.
 */
export async function reconcile(): Promise<{ checked: number; drifted: number; remaining: number } | null> {
  const provider = getProvider();
  const admin = createAdminClient();
  if (!provider || !admin) return null;

  await admin.rpc("expire_stale_payments");

  const since = new Date(Date.now() - 3 * 86_400_000).toISOString();
  const { data: rows, error } = await admin
    .from("payments")
    .select("tx_ref, status, paid_santim, hold_expires_at")
    .or(`status.in.(initiated,pending,refund_pending),updated_at.gte.${since}`)
    .order("created_at")
    .limit(500);
  if (error) {
    console.error("payments: reconcile read failed", error.message);
    return null;
  }

  let drifted = 0;
  let remaining = 0;
  const details: { tx_ref: string; ledger: string; gateway: string; note: string }[] = [];

  for (const row of (rows ?? []) as LedgerRow[]) {
    if (row.status === "refund_pending") {
      if (!(await sendRefund(admin, row.tx_ref))) {
        remaining++;
        details.push({ tx_ref: row.tx_ref, ledger: row.status, gateway: "", note: "refund not sent" });
      }
      continue;
    }

    const answer = await provider.verify(row.tx_ref);
    if (!answer) {
      remaining++;
      details.push({ tx_ref: row.tx_ref, ledger: row.status, gateway: "unreachable", note: "" });
      continue;
    }

    const ledgerPaid = PAID.includes(row.status);
    const gatewayPaid = answer.result === "success";
    const differs =
      ledgerPaid !== gatewayPaid ||
      (gatewayPaid && answer.paidSantim !== Number(row.paid_santim)) ||
      (!ledgerPaid && answer.result === "failed" && row.status !== "failed" && row.status !== "expired");
    const holdOver = new Date(row.hold_expires_at).getTime() < Date.now();
    const open = row.status === "initiated" || row.status === "pending";

    if (!differs && !(open && holdOver && answer.result === "pending")) continue;
    if (differs) drifted++;

    await admin.rpc("settle_payment", {
      p_tx_ref: row.tx_ref,
      p_result: differs ? answer.result : "expired",
      p_paid_santim: answer.paidSantim,
      p_currency: answer.currency,
      p_provider_ref: answer.providerRef,
      p_method: answer.method,
      p_fee_santim: answer.feeSantim,
    });

    if (!differs) continue;
    const { data: after } = await admin
      .from("payments")
      .select("status, paid_santim")
      .eq("tx_ref", row.tx_ref)
      .maybeSingle();
    if (after?.status === "refund_pending") await sendRefund(admin, row.tx_ref);
    const fixed = !!after && PAID.includes(after.status) === gatewayPaid;
    if (!fixed) remaining++;
    details.push({ tx_ref: row.tx_ref, ledger: row.status, gateway: answer.result, note: fixed ? "settled" : "still differs" });
  }

  const checked = rows?.length ?? 0;
  await admin.rpc("record_reconciliation", {
    p_checked: checked,
    p_drifted: drifted,
    p_remaining: remaining,
    p_details: details,
  });
  return { checked, drifted, remaining };
}
