import { requireApprovedOperator } from "@/lib/auth/require-role";
import { getOperatorFields, getOperatorGroups } from "@/lib/data/operator";
import { getBookingsForOperator } from "@/lib/data/bookings";
import { todayKey } from "@/lib/utils";
import OperatorCalendarClient from "./calendar-client";

export const metadata = { title: "Calendar" };

/**
 * Field operator → Calendar.
 *
 * Every slot on the operator's pitches laid out by month: who booked it, who
 * paid, and what is still open. Bookings are added from here too (a group on
 * one hour of one pitch, on whichever day is selected), and open hours are
 * published the same way.
 */
export default async function OperatorCalendarPage() {
  const { user } = await requireApprovedOperator();

  const [fields, bookings, { groups }] = await Promise.all([
    getOperatorFields(user.id),
    getBookingsForOperator(user.id),
    getOperatorGroups(user.id),
  ]);

  return (
    <OperatorCalendarClient
      fields={fields}
      bookings={bookings}
      groups={groups
        .filter((g) => g.group.status !== "cancelled")
        .map((g) => ({
          id: g.group.id,
          title: g.group.title,
          fieldId: g.group.field_id,
        }))}
      today={todayKey()}
    />
  );
}
