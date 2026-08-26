import { requireApprovedOperator } from "@/lib/auth/require-role";
import { getOperatorFields } from "@/lib/data/operator";
import { getBookingsForOperator } from "@/lib/data/bookings";
import { todayKey } from "@/lib/utils";
import OperatorCalendarClient from "./calendar-client";

export const metadata = { title: "Calendar" };

/**
 * Field operator → Calendar.
 *
 * Every slot on the operator's pitches laid out by month: who booked it, who
 * paid, and what is still open. New slots are published from here too, onto
 * whichever day is selected.
 */
export default async function OperatorCalendarPage() {
  const { user } = await requireApprovedOperator();

  const [fields, bookings] = await Promise.all([
    getOperatorFields(user.id),
    getBookingsForOperator(user.id),
  ]);

  return (
    <OperatorCalendarClient
      fields={fields}
      bookings={bookings}
      today={todayKey()}
    />
  );
}
