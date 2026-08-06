import { requireRole } from "@/lib/auth/require-role";
import { getOperatorFields } from "@/lib/data/operator";
import { getBookingsForOperator } from "@/lib/data/bookings";
import OperatorDashboard from "./operator-client";
import OperatorPendingNotice from "./pending-notice";

export const metadata = { title: "My fields" };

/**
 * Field operator home.
 *
 * This route (unlike the rest of /dashboard/operator) uses requireRole rather
 * than requireApprovedOperator, because an operator who isn't approved yet
 * still needs somewhere to land — they get the holding notice instead of the
 * field controls.
 */
export default async function OperatorDashboardPage() {
  const { user, profile } = await requireRole("field_operator");

  if (profile.operator_status !== "approved") {
    return <OperatorPendingNotice status={profile.operator_status} />;
  }

  const [fields, bookings] = await Promise.all([
    getOperatorFields(user.id),
    getBookingsForOperator(user.id),
  ]);

  return (
    <OperatorDashboard
      fields={fields}
      bookings={bookings}
      subCity={profile.operator_sub_city}
      rating={profile.rating}
      ratingCount={profile.rating_count}
    />
  );
}
