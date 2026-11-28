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
  "not allowed": "You can't pay for this.",
};

const explain = (message: string) =>
  Object.entries(ERRORS).find(([key]) => message.includes(key))?.[1] ?? "The payment could not start. Try again.";

type Started = { payment_id: string; tx_ref: string; amount_santim: number; checkout_url: string | null };

/** Pay for an open slot: holds it with a pending booking, then opens the checkout. */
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

  const { data, error } = await (kind === "slot"
    ? supabase.rpc("start_slot_payment", { slot: id })
    : supabase.rpc("start_due_payment", { due: id })
  ).single<Started>();
  if (error || !data) return { ok: false, error: explain(error?.message ?? "") };
  if (data.checkout_url) redirect(data.checkout_url);

  const { data: payment } = await admin
    .from("payments")
    .select("field:fields(operator_id)")
    .eq("tx_ref", data.tx_ref)
    .maybeSingle<{ field: { operator_id: string | null } | null }>();
  const { data: account } = await admin
    .from("operator_payout_accounts")
    .select("subaccount_id")
    .eq("operator_id", payment?.field?.operator_id ?? "")
    .eq("active", true)
    .maybeSingle<{ subaccount_id: string }>();

  if (!account) {
    await release(admin, data.tx_ref);
    return { ok: false, error: ERRORS["online payment unavailable"] };
  }

  const [firstName, ...rest] = (profile.full_name || "Kuas Meda player").trim().split(/\s+/);
  const init = await provider.initialize({
    txRef: data.tx_ref,
    amountSantim: Number(data.amount_santim),
    email: user.email ?? "",
    firstName,
    lastName: rest.join(" ") || firstName,
    description: kind === "slot" ? "Field booking" : "Group dues",
    callbackUrl: `${SITE}/api/payments/chapa`,
    returnUrl: `${SITE}/dashboard/player/payments/return?tx_ref=${data.tx_ref}`,
    subaccountId: account.subaccount_id,
  });
  if (!init.ok) {
    await release(admin, data.tx_ref);
    console.error("payments: checkout did not open", data.tx_ref, init.error, init.raw);
    return { ok: false, error: "The payment page did not open. Try again, or pay at the pitch." };
  }

  await admin.rpc("payment_opened", { p_tx_ref: data.tx_ref, p_checkout_url: init.checkoutUrl, p_provider_ref: null });
  redirect(init.checkoutUrl);
}

/** Fails an attempt whose checkout never opened, which frees its slot at once. */
async function release(admin: NonNullable<ReturnType<typeof createAdminClient>>, txRef: string) {
  await admin.rpc("settle_payment", {
    p_tx_ref: txRef,
    p_result: "failed",
    p_paid_santim: null,
    p_currency: null,
    p_provider_ref: null,
    p_method: null,
    p_fee_santim: null,
  });
}
