"use server";

import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getProvider } from "@/lib/payments/provider";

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
