import { requireRole } from "@/lib/auth/require-role";
import { getOperatorFields, getOperatorGroups } from "@/lib/data/operator";
import { getBookingsForOperator } from "@/lib/data/bookings";
import { monthKey } from "@/lib/utils";
import OperatorProfileClient from "./operator-profile-client";

export const metadata = { title: "Profile" };

/**
 * The operator's own profile, inside the console shell.
 *
 * It lives here rather than at /profile so it inherits the console chrome:
 * the shared /profile route sits outside /dashboard/operator, so an operator
 * landing there dropped back to the public site header, which read as a
 * different product mid-session.
 *
 * Uses requireRole, not requireApprovedOperator: an operator who is still
 * waiting for approval can look after their own account.
 */
export default async function OperatorProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string }>;
}) {
  const { user, profile } = await requireRole("field_operator");
  const openEditor = (await searchParams).edit === "1";

  const now = new Date();
  const period = monthKey(now);
  const lastPeriod = monthKey(new Date(now.getFullYear(), now.getMonth() - 1, 1));

  const [fields, bookings, thisMonth, lastMonth] = await Promise.all([
    getOperatorFields(user.id),
    getBookingsForOperator(user.id),
    getOperatorGroups(user.id, period),
    getOperatorGroups(user.id, lastPeriod),
  ]);

  return (
    <OperatorProfileClient
      profile={profile}
      email={user.email ?? ""}
      fields={fields}
      bookings={bookings}
      groupsThisMonth={thisMonth.groups}
      groupsLastMonth={lastMonth.groups}
      period={period}
      lastPeriod={lastPeriod}
      openEditor={openEditor}
    />
  );
}
