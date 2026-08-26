"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireApprovedOperator } from "@/lib/auth/require-role";
import { REACH_ADMIN_PREFIX, REACH_ADMIN_TOPICS } from "@/lib/operator/reach-admin";
import type { DuesStatus, FieldStatus } from "@/types/database";

export type ActionState = { ok: boolean; error?: string; message?: string };

const FIELD_STATUSES: FieldStatus[] = [
  "available",
  "unavailable",
  "out_of_service",
  "under_construction",
  "booked",
];

const DUES_STATUSES: DuesStatus[] = ["unpaid", "paid", "waived"];

/**
 * Every action here re proves the caller is an APPROVED field operator, then
 * re proves the target field is one of theirs. Server Actions are public HTTP
 * endpoints: the dashboard gate isn't authorization on its own.
 *
 * Note there is deliberately NO createField action: operators do not register
 * their own pitches. An admin registers a field and assigns it to them.
 */
async function operatorContext() {
  const { user, profile } = await requireApprovedOperator();
  const supabase = await createClient();
  if (!supabase) throw new Error("Supabase isn't configured.");
  return { supabase, operatorId: user.id, profile };
}

type Supa = Awaited<ReturnType<typeof createClient>>;

/** True when `fieldId` is assigned to `operatorId`. */
async function ownsField(supabase: Supa, operatorId: string, fieldId: string) {
  if (!supabase) return false;
  const { data } = await supabase
    .from("fields")
    .select("id")
    .eq("id", fieldId)
    .eq("operator_id", operatorId)
    .maybeSingle();
  return !!data;
}

/** The field a group plays on, if that field belongs to this operator. */
async function fieldForOwnedGroup(
  supabase: Supa,
  operatorId: string,
  groupId: string,
) {
  if (!supabase) return null;
  const { data } = await supabase
    .from("groups")
    .select("id, field_id, field:fields(id, operator_id, monthly_fee_per_player)")
    .eq("id", groupId)
    .maybeSingle();

  const field = (data as { field?: { id: string; operator_id: string | null; monthly_fee_per_player: number } } | null)
    ?.field;

  if (!field || field.operator_id !== operatorId) return null;
  return field;
}

function revalidateOperator() {
  revalidatePath("/dashboard/operator");
  revalidatePath("/dashboard/operator/calendar");
  revalidatePath("/dashboard/operator/groups");
  revalidatePath("/dashboard/operator/reports");
  revalidatePath("/dashboard/operator/reach-admin");
}

// ===========================================================================
// Field status
// ===========================================================================

/**
 * The operator's core job: say whether the pitch can be played on right now.
 * The database also stops them touching anything else about the field (see the
 * fields_operator_update_guard trigger).
 */
export async function setFieldStatus(
  fieldId: string,
  status: FieldStatus,
): Promise<void> {
  const { supabase, operatorId } = await operatorContext();
  if (!FIELD_STATUSES.includes(status)) return;
  if (!(await ownsField(supabase, operatorId, fieldId))) return;

  await supabase.from("fields").update({ status }).eq("id", fieldId);

  revalidateOperator();
  revalidatePath("/fields");
  revalidatePath(`/fields/${fieldId}`);
}

/**
 * The "Accepting bookings" switch on the operator home. One flip covers every
 * field the operator runs:
 *
 *   off: every field that is currently "available" becomes "unavailable", so
 *        new requests stop while existing paid bookings stay held.
 *   on:  every "unavailable" field goes back to "available".
 *
 * Fields marked out of service or under construction are left alone in both
 * directions; those are deliberate states the operator set by hand.
 */
export async function setAcceptingBookings(accepting: boolean): Promise<void> {
  const { supabase, operatorId } = await operatorContext();

  const from: FieldStatus = accepting ? "unavailable" : "available";
  const to: FieldStatus = accepting ? "available" : "unavailable";

  const { data } = await supabase
    .from("fields")
    .update({ status: to })
    .eq("operator_id", operatorId)
    .eq("status", from)
    .select("id");

  revalidateOperator();
  revalidatePath("/fields");
  for (const row of (data as { id: string }[] | null) ?? []) {
    revalidatePath(`/fields/${row.id}`);
  }
}

// ===========================================================================
// Time slots
// ===========================================================================

export async function addSlot(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { supabase, operatorId } = await operatorContext();

  const field_id = String(formData.get("field_id") ?? "");
  const date = String(formData.get("date") ?? "");
  const start_time = String(formData.get("start_time") ?? "");
  const end_time = String(formData.get("end_time") ?? "");
  const price = Number(formData.get("price") ?? 0);

  if (!field_id || !date || !start_time || !end_time) {
    return { ok: false, error: "Date, start, and end times are required." };
  }
  if (end_time <= start_time) {
    return { ok: false, error: "End time must be after the start time." };
  }
  if (!Number.isFinite(price) || price < 0) {
    return { ok: false, error: "Enter a valid slot price." };
  }
  if (!(await ownsField(supabase, operatorId, field_id))) {
    return { ok: false, error: "That field isn't assigned to you." };
  }

  const { error } = await supabase.from("field_slots").insert({
    field_id,
    date,
    start_time,
    end_time,
    price,
    status: "available",
  });

  if (error) return { ok: false, error: error.message };

  revalidateOperator();
  revalidatePath(`/fields/${field_id}`);
  return { ok: true, message: "Slot published." };
}

/** Take a slot off the schedule. */
export async function deleteSlot(slotId: string): Promise<void> {
  const { supabase, operatorId } = await operatorContext();

  const { data: slot } = await supabase
    .from("field_slots")
    .select("field_id")
    .eq("id", slotId)
    .maybeSingle();

  if (!slot) return;
  const fieldId = slot.field_id as string;
  if (!(await ownsField(supabase, operatorId, fieldId))) return;

  await supabase.from("field_slots").delete().eq("id", slotId);

  revalidateOperator();
  revalidatePath(`/fields/${fieldId}`);
}

// ===========================================================================
// Bookings
// ===========================================================================

/**
 * Approve or cancel a booking and keep the slot in sync.
 *
 * "A booking only holds the pitch once it's paid" is the operator's rule: an
 * unpaid, unapproved request can be cancelled so the slot goes back on sale for
 * a group that has paid.
 */
export async function setBookingStatus(
  bookingId: string,
  status: "approved" | "cancelled",
): Promise<void> {
  const { supabase, operatorId } = await operatorContext();

  const { data: booking } = await supabase
    .from("bookings")
    .select("field_id, slot_id")
    .eq("id", bookingId)
    .maybeSingle();

  if (!booking) return;
  const fieldId = booking.field_id as string;
  if (!(await ownsField(supabase, operatorId, fieldId))) return;

  await supabase.from("bookings").update({ status }).eq("id", bookingId);

  if (booking.slot_id) {
    await supabase
      .from("field_slots")
      .update({ status: status === "approved" ? "booked" : "available" })
      .eq("id", booking.slot_id as string);
  }

  revalidateOperator();
  revalidatePath(`/fields/${fieldId}`);
}

/** Mark a booking paid / partially paid / unpaid. */
export async function setBookingPayment(
  bookingId: string,
  payment: "unpaid" | "partially_paid" | "paid",
): Promise<void> {
  const { supabase, operatorId } = await operatorContext();

  const { data: booking } = await supabase
    .from("bookings")
    .select("field_id")
    .eq("id", bookingId)
    .maybeSingle();

  if (!booking) return;
  if (!(await ownsField(supabase, operatorId, booking.field_id as string))) return;

  await supabase
    .from("bookings")
    .update({ payment_status: payment })
    .eq("id", bookingId);

  revalidateOperator();
}

// ===========================================================================
// Monthly dues, per player
// ===========================================================================

/**
 * Record whether ONE player has paid their monthly fee for ONE group.
 *
 * This is what makes "the group paid, but he didn't" visible: the group's
 * collective booking can be settled while an individual member is still marked
 * unpaid, and that member is the one the operator may remove.
 */
export async function setPlayerDues(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { supabase, operatorId } = await operatorContext();

  const groupId = String(formData.get("group_id") ?? "");
  const playerId = String(formData.get("player_id") ?? "");
  const period = String(formData.get("period_month") ?? "");
  const statusRaw = String(formData.get("status") ?? "unpaid");
  const note = String(formData.get("note") ?? "").trim();
  const amountRaw = String(formData.get("amount") ?? "").trim();

  if (!groupId || !playerId || !period) {
    return { ok: false, error: "Missing group, player, or month." };
  }
  if (!/^\d{4}-\d{2}-01$/.test(period)) {
    return { ok: false, error: "Invalid billing month." };
  }

  const status: DuesStatus = DUES_STATUSES.includes(statusRaw as DuesStatus)
    ? (statusRaw as DuesStatus)
    : "unpaid";

  const field = await fieldForOwnedGroup(supabase, operatorId, groupId);
  if (!field) {
    return { ok: false, error: "That group doesn't play on one of your fields." };
  }

  const amount =
    amountRaw === "" ? field.monthly_fee_per_player : Number(amountRaw);
  if (!Number.isFinite(amount) || amount < 0) {
    return { ok: false, error: "Enter a valid amount." };
  }

  const { error } = await supabase.from("group_dues").upsert(
    {
      group_id: groupId,
      field_id: field.id,
      player_id: playerId,
      period_month: period,
      amount,
      status,
      note,
      marked_by: operatorId,
      marked_at: new Date().toISOString(),
    },
    { onConflict: "group_id,player_id,period_month" },
  );

  if (error) return { ok: false, error: error.message };

  revalidateOperator();
  return { ok: true, message: "Payment recorded." };
}

// ===========================================================================
// Removing a player
// ===========================================================================

/**
 * Remove a player from a group playing on this operator's field: the sanction
 * for not paying their share for the month.
 *
 * The membership row is kept with status='removed' (rather than deleted) so the
 * captain and the admin can see who was removed, by whom, and why.
 */
export async function removePlayerFromGroup(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { supabase, operatorId } = await operatorContext();

  const groupId = String(formData.get("group_id") ?? "");
  const playerId = String(formData.get("player_id") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();

  if (!groupId || !playerId) return { ok: false, error: "Missing group or player." };
  if (!reason) {
    return { ok: false, error: "Give a reason: the player and the admin both see it." };
  }

  const field = await fieldForOwnedGroup(supabase, operatorId, groupId);
  if (!field) {
    return { ok: false, error: "That group doesn't play on one of your fields." };
  }

  const { error } = await supabase
    .from("group_members")
    .update({
      status: "removed",
      removed_at: new Date().toISOString(),
      removed_by: operatorId,
      removal_reason: reason,
    })
    .eq("group_id", groupId)
    .eq("player_id", playerId);

  if (error) return { ok: false, error: error.message };

  // Keep the group's headcount honest.
  const { count } = await supabase
    .from("group_members")
    .select("id", { count: "exact", head: true })
    .eq("group_id", groupId)
    .eq("status", "active");

  if (typeof count === "number") {
    await supabase.from("groups").update({ current_players: count }).eq("id", groupId);
  }

  revalidateOperator();
  revalidatePath(`/groups/${groupId}`);
  return { ok: true, message: "Player removed from the squad." };
}

/** Put a removed player back (paid up, or it was a misunderstanding). */
export async function reinstatePlayer(
  groupId: string,
  playerId: string,
): Promise<void> {
  const { supabase, operatorId } = await operatorContext();

  const field = await fieldForOwnedGroup(supabase, operatorId, groupId);
  if (!field) return;

  await supabase
    .from("group_members")
    .update({
      status: "active",
      removed_at: null,
      removed_by: null,
      removal_reason: null,
    })
    .eq("group_id", groupId)
    .eq("player_id", playerId);

  const { count } = await supabase
    .from("group_members")
    .select("id", { count: "exact", head: true })
    .eq("group_id", groupId)
    .eq("status", "active");

  if (typeof count === "number") {
    await supabase.from("groups").update({ current_players: count }).eq("id", groupId);
  }

  revalidateOperator();
  revalidatePath(`/groups/${groupId}`);
}

// ===========================================================================
// Escalating to an admin
// ===========================================================================

/**
 * "If there is a conflict between players, the operator is obliged to consent
 * the admin and let them know about the behaviour, then the admin decides."
 * That's this: the operator files it, the admin rules on it.
 */
export async function escalateToAdmin(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { supabase, operatorId } = await operatorContext();

  const playerId = String(formData.get("player_id") ?? "");
  const groupId = String(formData.get("group_id") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();

  if (!playerId) return { ok: false, error: "Choose the player involved." };
  if (!reason) return { ok: false, error: "A short reason is required." };

  if (groupId) {
    const field = await fieldForOwnedGroup(supabase, operatorId, groupId);
    if (!field) {
      return { ok: false, error: "That group doesn't play on one of your fields." };
    }
  }

  const { error } = await supabase.from("reports").insert({
    target_type: "player",
    reported_player_id: playerId,
    reported_by: operatorId,
    group_id: groupId || null,
    reason,
    description,
    status: "pending",
  });

  if (error) return { ok: false, error: error.message };

  revalidateOperator();
  return {
    ok: true,
    message: "Sent to the admins. They'll review it and decide what happens next.",
  };
}

// ===========================================================================
// Reaching the admin directly
// ===========================================================================

/**
 * The serious matters door: disputes, ban appeals, money conflicts, a problem
 * with the field itself. Unlike an escalation this need not be about a
 * specific player, so it lands in the same disputes queue the admin already
 * works from, with no player attached, the operator's own field attached when
 * the topic is their field, and a call back number folded into the message.
 * Everyday app issues belong on /support instead.
 */
export async function reachAdmin(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { supabase, operatorId, profile } = await operatorContext();

  const topicRaw = String(formData.get("topic") ?? "");
  const phone = String(formData.get("phone") ?? "").trim();
  const message = String(formData.get("message") ?? "").trim();
  const fieldId = String(formData.get("field_id") ?? "").trim();

  const topic = REACH_ADMIN_TOPICS.find((t) => t.value === topicRaw);
  if (!topic) return { ok: false, error: "Choose what this is about." };
  if (message.length < 10) {
    return {
      ok: false,
      error: "Describe what happened in a sentence or two, so the admin can act on it.",
    };
  }
  if (message.length > 2000) {
    return { ok: false, error: "Keep the message under 2,000 characters." };
  }
  if (phone && !/^\+?[0-9 ()]{7,20}$/.test(phone)) {
    return { ok: false, error: "Enter a phone number the admin can call back." };
  }

  let field_id: string | null = null;
  if (fieldId) {
    if (!(await ownsField(supabase, operatorId, fieldId))) {
      return { ok: false, error: "That field isn't assigned to you." };
    }
    field_id = fieldId;
  }

  const callBack = phone || profile.phone_number?.trim() || "";
  const description = callBack
    ? `${message}\n\nCall back: ${callBack}`
    : message;

  const { error } = await supabase.from("reports").insert({
    target_type: "player",
    reported_player_id: null,
    reported_operator_id: null,
    reported_by: operatorId,
    field_id,
    reason: `${REACH_ADMIN_PREFIX}${topic.label}`,
    description,
    status: "pending",
  });

  if (error) return { ok: false, error: error.message };

  revalidateOperator();
  revalidatePath("/dashboard/admin");
  revalidatePath("/dashboard/admin/reports");
  return { ok: true, message: "Sent to the admin." };
}

// ===========================================================================
// Adding a booking from the calendar
// ===========================================================================

const HOUR_RE = /^([01]\d|2[0-3]):00$/;

/**
 * The calendar's "Add booking": the operator puts a group on one hour of one
 * pitch on the selected day. Walk ins and phone bookings, mostly, which is why
 * it lands already approved but unpaid ("unpaid until you mark it paid"). If
 * the hour is already published it is reused; otherwise it is published now at
 * the field's hourly price. With no group chosen the hour is simply published
 * as an open slot for a group to book.
 */
export async function addBooking(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { supabase, operatorId } = await operatorContext();

  const fieldId = String(formData.get("field_id") ?? "");
  const date = String(formData.get("date") ?? "");
  const start = String(formData.get("start_time") ?? "");
  const groupId = String(formData.get("group_id") ?? "").trim();

  if (!fieldId || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return { ok: false, error: "Pick a day and a field." };
  }
  if (!HOUR_RE.test(start) || start === "23:00") {
    return { ok: false, error: "Pick an hour." };
  }
  const end = `${String(Number(start.slice(0, 2)) + 1).padStart(2, "0")}:00`;

  const { data: field } = await supabase
    .from("fields")
    .select("id, price_per_hour")
    .eq("id", fieldId)
    .eq("operator_id", operatorId)
    .maybeSingle();
  if (!field) return { ok: false, error: "That field isn't assigned to you." };

  if (groupId) {
    const owned = await fieldForOwnedGroup(supabase, operatorId, groupId);
    if (!owned) {
      return { ok: false, error: "That group doesn't play on one of your fields." };
    }
  }

  // Reuse the hour if it is already published, otherwise publish it now.
  const { data: existingRows } = await supabase
    .from("field_slots")
    .select("id, status")
    .eq("field_id", fieldId)
    .eq("date", date)
    .eq("start_time", start)
    .limit(1);
  const existing = (existingRows as { id: string; status: string }[] | null)?.[0];

  let slotId: string;
  let createdSlot = false;

  if (existing) {
    if (existing.status === "booked") {
      return { ok: false, error: "That hour is already booked." };
    }
    if (!groupId) {
      return { ok: false, error: "That hour is already published." };
    }
    slotId = existing.id;
  } else {
    const { data: slot, error } = await supabase
      .from("field_slots")
      .insert({
        field_id: fieldId,
        date,
        start_time: start,
        end_time: end,
        price: field.price_per_hour as number,
        status: groupId ? "booked" : "available",
      })
      .select("id")
      .single();
    if (error || !slot) {
      return { ok: false, error: error?.message ?? "Could not publish that hour." };
    }
    slotId = slot.id as string;
    createdSlot = true;
  }

  if (!groupId) {
    revalidateOperator();
    revalidatePath(`/fields/${fieldId}`);
    return { ok: true, message: "Slot published." };
  }

  const { error } = await supabase.from("bookings").insert({
    group_id: groupId,
    field_id: fieldId,
    slot_id: slotId,
    booked_by: operatorId,
    status: "approved",
    payment_status: "unpaid",
  });

  if (error) {
    // Don't leave an hour marked booked with nothing on it.
    if (createdSlot) {
      await supabase.from("field_slots").delete().eq("id", slotId);
    }
    return { ok: false, error: error.message };
  }

  if (!createdSlot) {
    await supabase.from("field_slots").update({ status: "booked" }).eq("id", slotId);
  }

  revalidateOperator();
  revalidatePath(`/fields/${fieldId}`);
  return { ok: true, message: "Booking saved. Unpaid until you mark it paid." };
}
