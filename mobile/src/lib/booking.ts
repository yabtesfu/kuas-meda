import { supabase } from "@/lib/supabase";

/** The database's reason, as a sentence for the player or operator. */
function reason(message: string) {
  if (/could not find the function|does not exist/i.test(message))
    return "This needs a database update first. Use the website for now.";
  if (/slot not available/i.test(message)) return "Someone just requested this hour. Pick another one.";
  if (/match not started/i.test(message)) return "You can mark this once the game's hour has started.";
  if (/cannot go from/i.test(message)) return "This booking already moved on. Pull down to see where it stands.";
  if (/field not open/i.test(message)) return "This pitch isn't taking bookings right now.";
  if (/slot in the past/i.test(message)) return "This hour has already started.";
  if (/payment is in progress/i.test(message)) return "A payment for this booking is in progress, so it can't be withdrawn.";
  if (/only a pending request/i.test(message)) return "Only a request the operator hasn't confirmed can be withdrawn. Ask the operator to cancel it.";
  if (/not allowed|not your booking/i.test(message)) return "Your account can't do this right now.";
  return "Something went wrong. Check your connection and try again.";
}

/** Requests a slot for the signed in player. Returns an error sentence, or null. */
export async function bookSlot(slotId: string) {
  const { error } = await supabase.rpc("book_slot", { slot: slotId });
  return error ? reason(error.message) : null;
}

/** Withdraws the player's own pending, unpaid request. Returns an error sentence, or null. */
export async function cancelBooking(bookingId: string) {
  const { error } = await supabase.rpc("cancel_my_booking", { booking: bookingId });
  return error ? reason(error.message) : null;
}

export type DeskStep = "approved" | "cancelled" | "completed" | "no_show";

/** The field's operator moves a booking on. Returns an error sentence, or null. */
export async function setBookingStatus(bookingId: string, next: DeskStep) {
  const { error } = await supabase.rpc("set_booking_status", { booking: bookingId, next });
  return error ? reason(error.message) : null;
}
