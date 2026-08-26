import { requireRole } from "@/lib/auth/require-role";
import {
  getOperatorFields,
  getOperatorGroups,
  getOperatorReports,
} from "@/lib/data/operator";
import { getBookingsForOperator } from "@/lib/data/bookings";
import { monthKey, todayKey } from "@/lib/utils";
import OperatorDashboard from "./operator-client";
import OperatorPendingNotice from "./pending-notice";

export const metadata = { title: "My fields" };

/**
 * Field operator home.
 *
 * This route (unlike the rest of /dashboard/operator) uses requireRole rather
 * than requireApprovedOperator, because an operator who isn't approved yet
 * still needs somewhere to land: they get the holding notice instead of the
 * field controls.
 */
export default async function OperatorDashboardPage() {
  const { user, profile } = await requireRole("field_operator");

  if (profile.operator_status !== "approved") {
    return <OperatorPendingNotice status={profile.operator_status} />;
  }

  const period = monthKey();
  const [fields, bookings, { groups }, reports] = await Promise.all([
    getOperatorFields(user.id),
    getBookingsForOperator(user.id),
    getOperatorGroups(user.id, period),
    getOperatorReports(user.id),
  ]);

  return (
    <OperatorDashboard
      fields={fields}
      bookings={bookings}
      groups={groups}
      period={period}
      reports={reports}
      today={todayKey()}
      operator={{
        name: profile.full_name,
        subCity: profile.operator_sub_city,
        avatarUrl: profile.avatar_url ?? null,
        status: profile.operator_status,
        rating: profile.rating,
        ratingCount: profile.rating_count,
        reliability: profile.reliability_score,
      }}
    />
  );
}
