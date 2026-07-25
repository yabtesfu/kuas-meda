import { requireRole } from "@/lib/auth/require-role";
import { getOperatorFieldsWithSlots } from "@/lib/data/fields";
import { getBookingsForOperator } from "@/lib/data/bookings";
import OperatorDashboard from "./operator-client";

/**
 * Field operator dashboard. Server-side gate: only field operators get in.
 * Loads this operator's own fields + slots and the bookings on those fields.
 */
export default async function OperatorDashboardPage() {
  const { user } = await requireRole("field_operator");
  const [fields, bookings] = await Promise.all([
    getOperatorFieldsWithSlots(user.id),
    getBookingsForOperator(user.id),
  ]);
  return <OperatorDashboard fields={fields} bookings={bookings} />;
}
