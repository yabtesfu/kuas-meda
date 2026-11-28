import { createClient } from "@/lib/supabase/server";
import type { Payment, PaymentAttempt, PaymentReconciliation } from "@/types/database";

/**
 * Whether a field's operator takes payment online. False when the payments
 * migration has not run yet, so the page falls back to paying at the pitch.
 */
export async function takesOnlinePayment(fieldId: string): Promise<boolean> {
  const supabase = await createClient();
  if (!supabase) return false;
  const { data } = await supabase.rpc("takes_online_payment", { fid: fieldId });
  return data === true;
}

export async function onlineFieldIds(fieldIds: string[]): Promise<string[]> {
  const ids = [...new Set(fieldIds)];
  const answers = await Promise.all(ids.map(takesOnlinePayment));
  return ids.filter((_, i) => answers[i]);
}

export type MyPayment = Payment & { field: { id: string; name: string } | null };

/** The payment behind one of the signed in player's attempts (RLS keeps it to theirs). */
export async function getMyPayment(reference: string) {
  const supabase = await createClient();
  if (!supabase) return null;
  const { data } = await supabase
    .from("payment_attempts")
    .select("provider, status, payment:payments(*, field:fields(id, name))")
    .eq("reference", reference)
    .maybeSingle<{ provider: PaymentAttempt["provider"]; status: PaymentAttempt["status"]; payment: MyPayment | null }>();
  return data?.payment ?? null;
}

export type AdminPayment = Payment & {
  field: { name: string } | null;
  payer: { full_name: string; username: string | null } | null;
  attempts: Pick<PaymentAttempt, "provider" | "reference" | "provider_order_id" | "status" | "created_at">[];
};

/** The latest payments and reconciliation runs, for the admin console. */
export async function getAdminPayments(): Promise<{
  payments: AdminPayment[];
  runs: PaymentReconciliation[];
  needsMigration: boolean;
}> {
  const supabase = await createClient();
  if (!supabase) return { payments: [], runs: [], needsMigration: false };
  const [paymentsRes, runsRes] = await Promise.all([
    supabase
      .from("payments")
      .select("*, field:fields(name), payer:profiles(full_name, username), attempts:payment_attempts(provider, reference, provider_order_id, status, created_at)")
      .order("created_at", { ascending: false })
      .limit(200),
    supabase.from("payment_reconciliations").select("*").order("ran_at", { ascending: false }).limit(10),
  ]);
  // PGRST205: the table is not in the schema cache; PGRST200: payment_attempts
  // is missing. Either way a migration has not run.
  return {
    payments: (paymentsRes.data as AdminPayment[] | null) ?? [],
    runs: (runsRes.data as PaymentReconciliation[] | null) ?? [],
    needsMigration: ["PGRST205", "PGRST200", "42P01"].includes(paymentsRes.error?.code ?? ""),
  };
}
