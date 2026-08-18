import "server-only";

import { createClient } from "@/lib/supabase/server";
import { WEEK_LENGTH, addDays, todayInAddis } from "@/lib/fields/availability";
import type {
  Field,
  FieldImage,
  FieldRatingWithPlayer,
  FieldSlot,
  Profile,
} from "@/types/database";

/** A directory row: the field, the slots it has open this week, and the count. */
export type FieldWithWeek = Field & {
  week_slots: FieldSlot[];
  open_slots: number;
};

/**
 * Field reads for the PLAYER side of the product.
 *
 * Operators don't browse — their own fields come from lib/data/operator.ts, and
 * the "fields: select scoped by role" policy means these queries return nothing
 * for them anyway.
 */

/**
 * Fields for the browse list, each with its open-slot count.
 *
 * `unavailable` is the operator's "hide this" switch, so it's excluded. Pitches
 * that are out of service, under construction, or currently booked ARE listed —
 * players should be able to see that a field exists and why they can't book it,
 * rather than have it silently vanish.
 */
export async function getBrowsableFields(): Promise<
  (Field & { open_slots: number })[]
> {
  const supabase = await createClient();
  if (!supabase) return [];

  const { data: fields } = await supabase
    .from("fields")
    .select("*")
    .neq("status", "unavailable")
    .order("created_at", { ascending: false });

  if (!fields || fields.length === 0) return [];

  const ids = (fields as Field[]).map((f) => f.id);
  const { data: slots } = await supabase
    .from("field_slots")
    .select("field_id")
    .eq("status", "available")
    .in("field_id", ids);

  const counts = new Map<string, number>();
  for (const s of (slots ?? []) as { field_id: string }[]) {
    counts.set(s.field_id, (counts.get(s.field_id) ?? 0) + 1);
  }

  return (fields as Field[]).map((f) => ({
    ...f,
    open_slots: counts.get(f.id) ?? 0,
  }));
}

/** A single field (used by generateMetadata). Null if not visible/found. */
export async function getFieldById(id: string): Promise<Field | null> {
  const supabase = await createClient();
  if (!supabase) return null;

  const { data } = await supabase
    .from("fields")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  return (data as Field | null) ?? null;
}

/**
 * Field detail bundle: the field, its operator, slots, photo gallery, and the
 * player reviews.
 *
 * Field reviews (score AND comment) are public. Operator reviews are NOT read
 * here — only the operator's rolled-up score on their profile is shown; the
 * comments stay private to their author and to admins.
 */
export async function getFieldDetail(id: string): Promise<{
  field: Field;
  operator: Profile | null;
  slots: FieldSlot[];
  images: FieldImage[];
  reviews: FieldRatingWithPlayer[];
} | null> {
  const supabase = await createClient();
  if (!supabase) return null;

  const { data: field } = await supabase
    .from("fields")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!field) return null;

  const operatorId = (field as Field).operator_id;

  const [operatorRes, slotsRes, imagesRes, reviewsRes] = await Promise.all([
    operatorId
      ? supabase.from("profiles").select("*").eq("id", operatorId).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase
      .from("field_slots")
      .select("*")
      .eq("field_id", id)
      .order("date", { ascending: true })
      .order("start_time", { ascending: true }),
    supabase
      .from("field_images")
      .select("*")
      .eq("field_id", id)
      .order("sort_order", { ascending: true }),
    supabase
      .from("field_ratings")
      .select("*, player:profiles(*)")
      .eq("field_id", id)
      .order("created_at", { ascending: false }),
  ]);

  return {
    field: field as Field,
    operator: (operatorRes.data as Profile | null) ?? null,
    slots: (slotsRes.data as FieldSlot[] | null) ?? [],
    images: (imagesRes.data as FieldImage[] | null) ?? [],
    reviews: (reviewsRes.data as FieldRatingWithPlayer[] | null) ?? [],
  };
}

/**
 * Fields a player can actually book on right now, with only their free slots —
 * for the create-group form. A pitch that's out of service or under
 * construction can't host a new group, so it isn't offered.
 */
export async function getBookableFieldsWithAvailableSlots(): Promise<
  (Field & { slots: FieldSlot[] })[]
> {
  const supabase = await createClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from("fields")
    .select("*, slots:field_slots(*)")
    .eq("status", "available")
    .order("name", { ascending: true });

  return ((data as (Field & { slots: FieldSlot[] })[] | null) ?? []).map((f) => ({
    ...f,
    slots: (f.slots ?? []).filter((s) => s.status === "available"),
  }));
}

/** The player's own review of a field, if they've left one. */
export async function getMyFieldReview(
  fieldId: string,
  playerId: string,
): Promise<{ score: number; comment: string } | null> {
  const supabase = await createClient();
  if (!supabase) return null;

  const { data } = await supabase
    .from("field_ratings")
    .select("score, comment")
    .eq("field_id", fieldId)
    .eq("player_id", playerId)
    .maybeSingle();

  return (data as { score: number; comment: string } | null) ?? null;
}

/** The player's own review of an operator, if they've left one. */
export async function getMyOperatorReview(
  operatorId: string,
  playerId: string,
): Promise<{ score: number; comment: string } | null> {
  const supabase = await createClient();
  if (!supabase) return null;

  const { data } = await supabase
    .from("operator_ratings")
    .select("score, comment")
    .eq("operator_id", operatorId)
    .eq("player_id", playerId)
    .maybeSingle();

  return (data as { score: number; comment: string } | null) ?? null;
}

/**
 * The browse directory: every listed field plus the slots it has published for
 * the next seven days.
 *
 * The whole design keys off availability — card chips, "N with open slots",
 * the calendar badges — and the player re-filters by day and time-of-day
 * without a round trip, so the week ships with the page rather than one
 * request per interaction.
 *
 * Row-level security only returns `status = 'available'` slots to a player, so
 * `week_slots` is effectively "what you could still book". Booked and blocked
 * slots stay invisible, which is what we want here: the directory advertises
 * openings, not the operator's full ledger.
 */
export async function getFieldsForBrowse(): Promise<FieldWithWeek[]> {
  const supabase = await createClient();
  if (!supabase) return [];

  const { data: fields } = await supabase
    .from("fields")
    .select("*")
    .neq("status", "unavailable")
    .order("created_at", { ascending: false });

  if (!fields || fields.length === 0) return [];

  const from = todayInAddis();
  const to = addDays(from, WEEK_LENGTH - 1);
  const ids = (fields as Field[]).map((f) => f.id);

  const { data: slots } = await supabase
    .from("field_slots")
    .select("*")
    .in("field_id", ids)
    .gte("date", from)
    .lte("date", to)
    .order("date", { ascending: true })
    .order("start_time", { ascending: true });

  const grouped = new Map<string, FieldSlot[]>();
  for (const slot of (slots ?? []) as FieldSlot[]) {
    const list = grouped.get(slot.field_id);
    if (list) list.push(slot);
    else grouped.set(slot.field_id, [slot]);
  }

  return (fields as Field[]).map((field) => {
    const week = grouped.get(field.id) ?? [];
    return {
      ...field,
      week_slots: week,
      open_slots: week.filter((s) => s.status === "available").length,
    };
  });
}
