import { requireRole } from "@/lib/auth/require-role";
import AdminDashboard from "./admin-client";

/**
 * Admin dashboard. Server-side gate: only admins get in. Players and field
 * operators are bounced to their own dashboard; signed-out users to /login.
 */
export default async function AdminDashboardPage() {
  await requireRole("admin");
  return <AdminDashboard />;
}
