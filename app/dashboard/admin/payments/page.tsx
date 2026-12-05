import { requireRole } from "@/lib/auth/require-role";
import { todayKey } from "@/lib/utils";
import { getAdminPayments } from "@/lib/data/payments";
import AdminPaymentsClient from "./payments-client";

export const metadata = { title: "Payments" };

/** Admin → Payments. Every online payment, refunds waiting, and the reconciliation runs. */
export default async function AdminPaymentsPage() {
  await requireRole("admin");
  const data = await getAdminPayments();
  return <AdminPaymentsClient {...data} today={todayKey()} />;
}
