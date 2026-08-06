"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth/require-role";
import { isFieldBookable } from "@/lib/auth/roles";
import type { FieldStatus } from "@/types/database";

export type BookState = { ok: boolean; error?: string };
export type ReviewState = { ok: boolean; error?: string; message?: string };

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
    .select("id, field_id, status, field:fields(status)")
    .eq("id", slot_id)
    .maybeSingle();

  if (!slot) return { ok: false, error: "That slot no longer exists." };
  if (slot.status !== "available") {
    return { ok: false, error: "That slot is no longer available." };
  }

  // The operator may have taken the whole pitch out of service since the page
  // was rendered — don't take a booking they can't honour. (PostgREST types the
  // embedded relation loosely, hence the narrowing here.)
  const embedded = (slot as unknown as {
    field?: { status: FieldStatus } | { status: FieldStatus }[] | null;
  }).field;
  const fieldStatus = Array.isArray(embedded) ? embedded[0]?.status : embedded?.status;

  if (fieldStatus && !isFieldBookable(fieldStatus)) {
    return {
      ok: false,
      error: "This pitch isn't accepting bookings right now.",
    };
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

/**
 * A player reviews a FIELD. Score and comment are both public — this is the
 * feedback other players read on the field page before booking.
 */
export async function rateField(
  _prev: ReviewState,
  formData: FormData,
): Promise<ReviewState> {
  const { user } = await requireRole("player");
  const supabase = await createClient();
  if (!supabase) return { ok: false, error: "Authentication isn't configured." };

  const fieldId = String(formData.get("field_id") ?? "");
  const score = Number(formData.get("score") ?? 0);
  const comment = String(formData.get("comment") ?? "").trim();

  if (!fieldId) return { ok: false, error: "Missing field." };
  if (!Number.isInteger(score) || score < 1 || score > 5) {
    return { ok: false, error: "Give the pitch a score from 1 to 5." };
  }

  const { error } = await supabase.from("field_ratings").upsert(
    { field_id: fieldId, player_id: user.id, score, comment },
    { onConflict: "field_id,player_id" },
  );

  if (error) return { ok: false, error: error.message };

  revalidatePath(`/fields/${fieldId}`);
  revalidatePath("/fields");
  return { ok: true, message: "Thanks — your review is live on this field." };
}

/**
 * A player reviews a FIELD OPERATOR.
 *
 * The score is public (it rolls up into the operator's profile rating, which
 * players and the operator both see). The comment is NOT: RLS restricts reading
 * an operator_ratings row to its author and to admins, so an admin can
 * investigate an operator whose reviews keep coming in bad.
 */
export async function rateOperator(
  _prev: ReviewState,
  formData: FormData,
): Promise<ReviewState> {
  const { user } = await requireRole("player");
  const supabase = await createClient();
  if (!supabase) return { ok: false, error: "Authentication isn't configured." };

  const operatorId = String(formData.get("operator_id") ?? "");
  const fieldId = String(formData.get("field_id") ?? "");
  const score = Number(formData.get("score") ?? 0);
  const comment = String(formData.get("comment") ?? "").trim();

  if (!operatorId) return { ok: false, error: "This field has no operator yet." };
  if (!Number.isInteger(score) || score < 1 || score > 5) {
    return { ok: false, error: "Give the operator a score from 1 to 5." };
  }

  const { error } = await supabase.from("operator_ratings").upsert(
    {
      operator_id: operatorId,
      field_id: fieldId || null,
      player_id: user.id,
      score,
      comment,
    },
    { onConflict: "operator_id,player_id" },
  );

  if (error) return { ok: false, error: error.message };

  revalidatePath(`/fields/${fieldId}`);
  return {
    ok: true,
    message:
      "Recorded. Your score counts towards their public rating; your note is only visible to you and the admins.",
  };
}

/** A player reports a field operator to an admin. */
export async function reportOperator(
  _prev: ReviewState,
  formData: FormData,
): Promise<ReviewState> {
  const { user } = await requireRole("player");
  const supabase = await createClient();
  if (!supabase) return { ok: false, error: "Authentication isn't configured." };

  const operatorId = String(formData.get("operator_id") ?? "");
  const fieldId = String(formData.get("field_id") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();

  if (!operatorId) return { ok: false, error: "This field has no operator yet." };
  if (!reason) return { ok: false, error: "Tell the admin what happened." };

  const { error } = await supabase.from("reports").insert({
    target_type: "operator",
    reported_operator_id: operatorId,
    reported_by: user.id,
    field_id: fieldId || null,
    reason,
    description,
    status: "pending",
  });

  if (error) return { ok: false, error: error.message };

  revalidatePath(`/fields/${fieldId}`);
  return { ok: true, message: "Sent to the admins. They'll look into it." };
}
