"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { FieldType } from "@/types/database";

export type ActionState = { ok: boolean; error?: string };

const FIELD_TYPES: FieldType[] = ["5v5", "7v7", "11v11"];

/**
 * Create a field owned by the signed-in operator. RLS ("fields: operator
 * insert own") additionally requires operator_id = auth.uid() and the
 * field_operator role, so a non-operator can never insert here.
 */
export async function createField(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const supabase = await createClient();
  if (!supabase) return { ok: false, error: "Authentication isn't configured." };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "You are not signed in." };

  const name = String(formData.get("name") ?? "").trim();
  const location_name = String(formData.get("location_name") ?? "").trim();
  const sub_city = String(formData.get("sub_city") ?? "").trim() || "Bole";
  const description = String(formData.get("description") ?? "").trim();
  const typeRaw = String(formData.get("field_type") ?? "5v5");
  const field_type: FieldType = FIELD_TYPES.includes(typeRaw as FieldType)
    ? (typeRaw as FieldType)
    : "5v5";
  const price_per_hour = Number(formData.get("price_per_hour") ?? 0);

  if (!name || !location_name) {
    return { ok: false, error: "Field name and location are required." };
  }
  if (!Number.isFinite(price_per_hour) || price_per_hour < 0) {
    return { ok: false, error: "Enter a valid price per hour." };
  }

  const { error } = await supabase.from("fields").insert({
    operator_id: user.id,
    name,
    description,
    location_name,
    city: "Addis Ababa",
    sub_city,
    price_per_hour,
    field_type,
    status: "active",
  });

  if (error) return { ok: false, error: error.message };

  revalidatePath("/dashboard/operator");
  revalidatePath("/fields");
  return { ok: true };
}

/**
 * Publish a time slot for one of the operator's fields. RLS ("slots: operator
 * insert own field") checks the field belongs to the caller.
 */
export async function addSlot(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const supabase = await createClient();
  if (!supabase) return { ok: false, error: "Authentication isn't configured." };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "You are not signed in." };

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

  const { error } = await supabase.from("field_slots").insert({
    field_id,
    date,
    start_time,
    end_time,
    price,
    status: "available",
  });

  if (error) return { ok: false, error: error.message };

  revalidatePath("/dashboard/operator");
  revalidatePath(`/fields/${field_id}`);
  return { ok: true };
}

/**
 * Operator approves or cancels a booking on one of their fields, and keeps the
 * slot in sync (booked on approve, freed on cancel). RLS restricts both writes
 * to the field's operator.
 */
export async function setBookingStatus(
  bookingId: string,
  status: "approved" | "cancelled",
): Promise<void> {
  const supabase = await createClient();
  if (!supabase) return;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  const { data: booking } = await supabase
    .from("bookings")
    .select("field_id, slot_id")
    .eq("id", bookingId)
    .maybeSingle();
  if (!booking) return;

  await supabase.from("bookings").update({ status }).eq("id", bookingId);

  if (booking.slot_id) {
    await supabase
      .from("field_slots")
      .update({ status: status === "approved" ? "booked" : "available" })
      .eq("id", booking.slot_id as string);
  }

  revalidatePath("/dashboard/operator");
}
