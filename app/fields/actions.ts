"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type BookState = { ok: boolean; error?: string };

/**
 * Request a booking for an available slot. RLS ("bookings: booker creates own")
 * requires booked_by = auth.uid(). The operator approves it from their
 * dashboard; the slot is only marked booked on approval.
 */
export async function bookSlot(
  _prev: BookState,
  formData: FormData,
): Promise<BookState> {
  const supabase = await createClient();
  if (!supabase) return { ok: false, error: "Authentication isn't configured." };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Please log in to book a slot." };

  const slot_id = String(formData.get("slot_id") ?? "");
  if (!slot_id) return { ok: false, error: "Missing slot." };

  const { data: slot } = await supabase
    .from("field_slots")
    .select("id, field_id, status")
    .eq("id", slot_id)
    .maybeSingle();

  if (!slot) return { ok: false, error: "That slot no longer exists." };
  if (slot.status !== "available") {
    return { ok: false, error: "That slot is no longer available." };
  }

  const { error } = await supabase.from("bookings").insert({
    field_id: slot.field_id as string,
    slot_id,
    booked_by: user.id,
    status: "pending",
    payment_status: "unpaid",
  });

  if (error) return { ok: false, error: error.message };

  revalidatePath(`/fields/${slot.field_id}`);
  return { ok: true };
}
