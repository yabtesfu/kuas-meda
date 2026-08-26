import { requireRole } from "@/lib/auth/require-role";
import { getAdminOverview } from "@/lib/data/admin";
import AdminOverviewClient from "./admin-client";

export const metadata = { title: "Admin" };

/**
 * Admin home. Platform-wide health at a glance: unassigned pitches, missing
 * operator logins, open disputes, the newest users, and coverage per sub-city.
 */
export default async function AdminDashboardPage() {
  await requireRole("admin");

  const overview = await getAdminOverview();

  return <AdminOverviewClient {...overview} />;
}
