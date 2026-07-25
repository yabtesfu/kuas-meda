import { requireRole } from "@/lib/auth/require-role";
import { getAdminData } from "@/lib/data/admin";
import AdminDashboard from "./admin-client";

/**
 * Admin dashboard. Server-side gate: only admins get in. Loads platform-wide
 * users, fields, groups, and bookings from Supabase.
 */
export default async function AdminDashboardPage() {
  await requireRole("admin");
  const data = await getAdminData();
  return <AdminDashboard {...data} />;
}
