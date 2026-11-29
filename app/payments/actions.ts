"use server";

import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getProvider } from "@/lib/payments/provider";
import { lookupReceipt, receivingAccount } from "@/lib/payments/transfer";
import { decideReceipt, paymentCode, readReceiptInput, type BankReceipt } from "@/lib/payments/receipts";

export type PayState = { ok: boolean; error?: string };

const SITE =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") ||
  "https://kuas-meda.yabtesfu.workers.dev";

const ERRORS: Record<string, string> = {
  "slot not available": "Someone else is holding that slot. Pick another one.",
  "slot in the past": "That slot has already started.",
  "online payment unavailable": "This field takes payment at the pitch only.",
  "nothing to pay": "There is nothing left to pay here.",
  "payment closed": "That payment has ended. Start again.",
  "not allowed": "You can't pay for this.",
};

const explain = (message: string) =>
  Object.entries(ERRORS).find(([key]) => message.includes(key))?.[1] ?? "The payment could not start. Try again.";

/** Pay for an open slot: holds it with a held booking, then opens the checkout. */
export async function payForSlot(_prev: PayState, formData: FormData): Promise<PayState> {
  return pay(formData, "slot");
}

/** Pay one unpaid monthly due. */
export async function payDue(_prev: PayState, formData: FormData): Promise<PayState> {
  return pay(formData, "due");
}

async function pay(formData: FormData, kind: "slot" | "due"): Promise<PayState> {
  const { user, profile } = await requireRole("player");
  const id = String(formData.get(kind === "slot" ? "slot_id" : "due_id") ?? "");
  if (!id) return { ok: false, error: "Missing slot." };

  const supabase = await createClient();
  const admin = createAdminClient();
  const provider = getProvider();
  if (!supabase || !admin || !provider) return { ok: false, error: "Online payment isn't set up yet." };

  // The amount comes from the slot or the due in the database, never the form.
  const { data: started, error } = await (kind === "slot"
    ? supabase.rpc("start_slot_payment", { slot: id })
    : supabase.rpc("start_due_payment", { due: id })
  ).single<{ payment_id: string; amount_santim: number }>();
  if (error || !started) return { ok: false, error: explain(error?.message ?? "") };

  const { data: attempt, error: attemptError } = await admin
    .rpc("open_payment_attempt", { p_payment: started.payment_id, p_provider: provider.name })
    .single<{ attempt_id: string; reference: string; checkout_url: string | null }>();
  if (attemptError || !attempt) return { ok: false, error: explain(attemptError?.message ?? "") };
  if (attempt.checkout_url) redirect(attempt.checkout_url);

  const { data: payment } = await admin
    .from("payments")
    .select("description, field:fields(operator_id)")
    .eq("id", started.payment_id)
    .maybeSingle<{ description: string; field: { operator_id: string | null } | null }>();
  let subaccountId: string | null = null;
  if (provider.name === "chapa") {
    const { data: account } = await admin
      .from("operator_payout_accounts")
      .select("subaccount_id")
      .eq("operator_id", payment?.field?.operator_id ?? "")
      .eq("provider", "chapa")
      .eq("active", true)
      .maybeSingle<{ subaccount_id: string | null }>();
    subaccountId = account?.subaccount_id ?? null;
  }

  const [firstName, ...rest] = (profile.full_name || "Kuas Meda player").trim().split(/\s+/);
  const checkout = await provider.createPayment({
    reference: attempt.reference,
    amountSantim: Number(started.amount_santim),
    email: user.email ?? "",
    firstName,
    lastName: rest.join(" ") || firstName,
    description: `Kuas Meda, ${payment?.description || (kind === "slot" ? "field booking" : "group dues")}`,
    callbackUrl: provider.name === "payo" ? `${SITE}/api/payments/payo/webhook` : `${SITE}/api/payments/chapa`,
    returnUrl: `${SITE}/dashboard/player/payments/return?ref=${attempt.reference}`,
    subaccountId,
  });
  if (!checkout.ok) {
    // Let the slot go at once rather than at the end of the hold.
    await admin.rpc("attempt_failed", { p_attempt: attempt.attempt_id, p_reason: checkout.error, p_raw: checkout.raw ?? {} });
    await supabase.rpc("cancel_payment", { payment: started.payment_id });
    console.error("payments: checkout did not open", attempt.reference, checkout.error);
    return { ok: false, error: "The payment page did not open. Try again, or pay at the pitch." };
  }

  await admin.rpc("attempt_opened", {
    p_attempt: attempt.attempt_id,
    p_provider_order_id: checkout.orderId,
    p_checkout_url: checkout.checkoutUrl,
    p_expires_at: checkout.expiresAt,
    p_raw: checkout.raw ?? {},
  });
  redirect(checkout.checkoutUrl);
}

export type ReceiptState = { ok: boolean; error?: string };

const RECEIPT_ERRORS: Record<string, string> = {
  "receipt already used": "That receipt already paid for something. Each transfer pays once.",
  "already paid": "This payment is already paid. If you sent money twice, contact support to get it back.",
  "receipt under review": "Your receipt is already being checked.",
  "too many receipts": "Too many receipts for this payment. Contact support.",
  "not allowed": "You can't pay for this.",
};

const BANK_NAME = { cbe: "CBE", "cbe-ft": "CBE", telebirr: "Telebirr" } as const;

type MyAttempt = {
  reference: string;
  provider: string;
  payment: { id: string; amount_santim: number; created_at: string; status: string } | null;
};

/**
 * Takes the receipt for a bank transfer: finds the receipt in what was pasted
 * or scanned, asks the bank for it, and records the answer. What pays is
 * decided from the bank's record, never from the pasted text.
 */
export async function submitReceipt(_prev: ReceiptState, formData: FormData): Promise<ReceiptState> {
  const { user } = await requireRole("player");
  const ref = String(formData.get("ref") ?? "");
  if (!/^km_[0-9a-f]{20}$/.test(ref)) return { ok: false, error: "Missing payment." };

  const supabase = await createClient();
  const admin = createAdminClient();
  const to = receivingAccount();
  if (!supabase || !admin || !to) return { ok: false, error: "Bank transfer isn't set up yet." };

  // RLS shows the attempt and its receipts to the payer only.
  const { data: attempt } = await supabase
    .from("payment_attempts")
    .select("reference, provider, payment:payments(id, amount_santim, created_at, status)")
    .eq("reference", ref)
    .maybeSingle<MyAttempt>();
  if (!attempt?.payment || attempt.provider !== "transfer") return { ok: false, error: "We can't find this payment." };
  const { data: earlier } = await supabase.from("payment_receipts").select("status").eq("payment_id", attempt.payment.id);
  if (earlier?.some((r) => r.status === "under_review")) return { ok: false, error: RECEIPT_ERRORS["receipt under review"] };
  if ((earlier?.length ?? 0) >= 5) return { ok: false, error: RECEIPT_ERRORS["too many receipts"] };

  const input = readReceiptInput(String(formData.get("receipt") ?? ""));
  if (!input) {
    return { ok: false, error: "There is no receipt link or transaction number in that. Paste the link from the receipt or the SMS, or add a screenshot with the receipt's QR code." };
  }

  const found = await lookupReceipt(input);
  let status: "verified" | "under_review" | "rejected";
  let note = "";
  let message = "";
  let receipt: BankReceipt | null = null;
  if (found.kind === "not_found") {
    status = "rejected";
    note = `${BANK_NAME[input.bank]} has no receipt ${input.ref}`;
    message = `${BANK_NAME[input.bank]} has no receipt for that reference. Check it and try again.`;
  } else if (found.kind === "unreachable") {
    status = "under_review";
    note = found.why;
  } else {
    receipt = found.receipt;
    const decision = decideReceipt(receipt, {
      amountSantim: Number(attempt.payment.amount_santim),
      createdAt: attempt.payment.created_at,
      code: paymentCode(ref),
      to,
    });
    status = decision.result === "paid" ? "verified" : decision.result === "review" ? "under_review" : "rejected";
    note = decision.result === "review" ? decision.note : decision.result === "reject" ? decision.message : "";
    message = decision.result === "reject" ? decision.message : "";
  }

  const { data, error } = await admin
    .rpc("record_transfer_receipt", {
      p_reference: ref,
      p_submitted_by: user.id,
      p_bank: input.bank === "telebirr" ? "telebirr" : "cbe",
      p_receipt_ref: input.ref,
      p_transaction_ref: receipt?.transactionRef ?? (input.bank === "cbe-ft" ? input.ref : null),
      p_status: status,
      p_amount_santim: receipt?.amountSantim ?? null,
      p_payer_name: receipt?.payerName ?? null,
      p_receiver_name: receipt?.receiverName ?? null,
      p_receiver_account: receipt?.receiverAccount ?? null,
      p_paid_at: receipt?.paidAt ?? null,
      p_note: note,
      p_details: receipt ? { ...receipt, raw: found.kind === "found" ? found.raw : null } : {},
    })
    .single<{ receipt_id: string; outcome: string }>();
  if (error || !data) {
    const known = Object.entries(RECEIPT_ERRORS).find(([key]) => error?.message.includes(key));
    if (!known) console.error("payments: receipt not recorded", ref, error?.message);
    return { ok: false, error: known?.[1] ?? "The receipt could not be saved. Try again." };
  }
  if (data.outcome === "rejected") return { ok: false, error: message || "That receipt can't pay for this." };
  redirect(`/dashboard/player/payments/return?ref=${ref}`);
}

/** Ends a bank transfer payment before any money moved, so the slot is free again. */
export async function cancelTransfer(formData: FormData): Promise<void> {
  await requireRole("player");
  const ref = String(formData.get("ref") ?? "");
  const supabase = await createClient();
  if (!supabase || !/^km_[0-9a-f]{20}$/.test(ref)) return;
  const { data: attempt } = await supabase
    .from("payment_attempts")
    .select("payment:payments(id, field_id)")
    .eq("reference", ref)
    .maybeSingle<{ payment: { id: string; field_id: string | null } | null }>();
  if (!attempt?.payment) return;
  const { error } = await supabase.rpc("cancel_payment", { payment: attempt.payment.id });
  if (error) console.error("payments: cancel failed", ref, error.message);
  redirect(attempt.payment.field_id ? `/fields/${attempt.payment.field_id}` : "/dashboard/player/payments");
}
