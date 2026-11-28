import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { getProvider, type PaymentResult, type ProviderName } from "./provider";

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

export type ApplyOutcome = "applied" | "refund_due" | "unknown" | "error";

/**
 * Applies one provider answer the caller has already authenticated (a signed
 * webhook or the provider's own lookup). The database checks the order, the
 * amount and the currency against the payment.
 */
export async function applyResult(
  admin: Admin,
  provider: ProviderName,
  answer: {
    orderId: string | null;
    reference: string | null;
    result: PaymentResult;
    paidSantim: number | null;
    currency: string | null;
    method: string | null;
  },
): Promise<ApplyOutcome> {
  const { data, error } = await admin.rpc("apply_payment_result", {
    p_provider: provider,
    p_provider_order_id: answer.orderId,
    p_reference: answer.reference,
    p_result: answer.result,
    p_paid_santim: answer.paidSantim,
    p_currency: answer.currency,
    p_method: answer.method,
  });
  if (error) {
    if (error.message.includes("unknown payment")) return "unknown";
    console.error("payments: apply failed", provider, answer.orderId ?? answer.reference, error.message);
    return "error";
  }
  if (data === "refund_due") {
    console.warn("payments: money owed back", provider, answer.orderId ?? answer.reference);
    return "refund_due";
  }
  return "applied";
}

export type CheckOutcome = ApplyOutcome | "no_lookup" | "unreachable" | "off";

/**
 * Asks the provider about one attempt and applies its answer, for providers
 * that have a lookup (Chapa). Payo has none, so its webhook decides.
 */
export async function checkWithProvider(reference: string): Promise<CheckOutcome> {
  const admin = createAdminClient();
  if (!admin) return "off";
  const { data: attempt } = await admin
    .from("payment_attempts")
    .select("provider, reference, provider_order_id")
    .eq("reference", reference)
    .maybeSingle<{ provider: ProviderName; reference: string; provider_order_id: string | null }>();
  if (!attempt) return "unknown";
  const provider = getProvider(attempt.provider);
  if (!provider) return "off";
  if (!provider.lookup) return "no_lookup";

  const answer = await provider.lookup({ reference, orderId: attempt.provider_order_id });
  if (!answer) return "unreachable";
  await admin.rpc("record_payment_event", {
    p_provider: provider.name,
    p_kind: "verify",
    p_provider_event_id: null,
    p_provider_order_id: attempt.provider_order_id,
    p_reference: reference,
    p_signature_ok: null,
    p_body: answer.raw ?? {},
  });
  return applyResult(admin, provider.name, { orderId: null, reference, ...answer });
}

type OpenAttempt = { reference: string; provider: ProviderName; status: string };

/**
 * Ends payments past their time, then checks every open attempt with a
 * provider that has a lookup, and records the run.
 */
export async function reconcile(): Promise<{ checked: number; drifted: number; remaining: number } | null> {
  const admin = createAdminClient();
  if (!admin) return null;

  await admin.rpc("expire_stale_payments");

  const { data: rows, error } = await admin
    .from("payment_attempts")
    .select("reference, provider, status")
    .in("status", ["created", "pending", "under_review"])
    .order("created_at")
    .limit(500);
  if (error) {
    console.error("payments: reconcile read failed", error.message);
    return null;
  }

  let checked = 0;
  let drifted = 0;
  let remaining = 0;
  const details: { tx_ref: string; ledger: string; gateway: string; note: string }[] = [];

  for (const row of (rows ?? []) as OpenAttempt[]) {
    const provider = getProvider(row.provider);
    if (!provider?.lookup) continue;
    checked++;
    const answer = await provider.lookup({ reference: row.reference, orderId: null });
    if (!answer) {
      remaining++;
      details.push({ tx_ref: row.reference, ledger: row.status, gateway: "unreachable", note: "" });
      continue;
    }
    if (answer.result === "pending") continue;
    drifted++;
    const outcome = await applyResult(admin, provider.name, { orderId: null, reference: row.reference, ...answer });
    if (outcome === "error" || outcome === "unknown") remaining++;
    details.push({ tx_ref: row.reference, ledger: row.status, gateway: answer.result, note: outcome === "applied" ? "settled" : outcome });
  }

  await admin.rpc("record_reconciliation", {
    p_checked: checked,
    p_drifted: drifted,
    p_remaining: remaining,
    p_details: details,
  });
  return { checked, drifted, remaining };
}
