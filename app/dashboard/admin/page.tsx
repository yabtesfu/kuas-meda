import { requireRole } from "@/lib/auth/require-role";
import {
  getAdminOverview,
  getGroupsAndBookingsForAdmin,
} from "@/lib/data/admin";
import AdminOverviewClient from "./admin-client";

export const metadata = { title: "Admin" };

/**
 * Admin home. Platform-wide health at a glance: who needs approving, which
 * pitches are down, which disputes are still open — plus the group and booking
 * activity that has no dedicated screen of its own.
 */
export default async function AdminDashboardPage() {
  await requireRole("admin");

  const [overview, activity] = await Promise.all([
    getAdminOverview(),
    getGroupsAndBookingsForAdmin(),
  ]);

  return (
    <AdminOverviewClient
      {...overview}
      groups={activity.groups}
      bookings={activity.bookings}
    />
  );
}
