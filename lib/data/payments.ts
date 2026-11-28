import { createClient } from "@/lib/supabase/server";
import type { Payment, PaymentReconciliation } from "@/types/database";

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

/** One of the signed in player's own payments (RLS keeps it to theirs). */
export async function getMyPayment(txRef: string) {
  const supabase = await createClient();
  if (!supabase) return null;
  const { data } = await supabase
    .from("payments")
    .select("*, field:fields(id, name)")
    .eq("tx_ref", txRef)
    .maybeSingle();
  return data as (Payment & { field: { id: string; name: string } | null }) | null;
}

export type AdminPayment = Payment & {
  field: { name: string } | null;
  payer: { full_name: string; username: string | null } | null;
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
      .select("*, field:fields(name), payer:profiles(full_name, username)")
      .order("created_at", { ascending: false })
      .limit(200),
    supabase.from("payment_reconciliations").select("*").order("ran_at", { ascending: false }).limit(10),
  ]);
  // PGRST205: the table is not in the schema cache, i.e. the migration has not run.
  return {
    payments: (paymentsRes.data as AdminPayment[] | null) ?? [],
    runs: (runsRes.data as PaymentReconciliation[] | null) ?? [],
    needsMigration: paymentsRes.error?.code === "PGRST205" || paymentsRes.error?.code === "42P01",
  };
}
