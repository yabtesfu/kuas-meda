import { requireRole } from "@/lib/auth/require-role";
import { getReportsForAdmin } from "@/lib/data/admin";
import AdminReportsClient from "./reports-client";

export const metadata = { title: "Disputes" };

/**
 * Admin → Disputes. Everything escalated to an admin: players reporting
 * players, players reporting operators, and operators escalating a conflict
 * they can't settle on the pitch.
 */
export default async function AdminReportsPage() {
  await requireRole("admin");
  const reports = await getReportsForAdmin();
  return <AdminReportsClient reports={reports} />;
}
