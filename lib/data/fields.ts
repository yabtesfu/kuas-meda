import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { Field, FieldSlot, Profile } from "@/types/database";

/** Active fields for the public browse list, each with its open-slot count. */
export async function getActiveFields(): Promise<
  (Field & { open_slots: number })[]
> {
  const supabase = await createClient();
  if (!supabase) return [];

  const { data: fields } = await supabase
    .from("fields")
    .select("*")
    .eq("status", "active")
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

/** Field detail bundle: the field, its operator profile, and its slots. */
export async function getFieldDetail(id: string): Promise<{
  field: Field;
  operator: Profile | null;
  slots: FieldSlot[];
} | null> {
  const supabase = await createClient();
  if (!supabase) return null;

  const { data: field } = await supabase
    .from("fields")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!field) return null;

  const [{ data: operator }, { data: slots }] = await Promise.all([
    supabase
      .from("profiles")
      .select("*")
      .eq("id", (field as Field).operator_id)
      .maybeSingle(),
    supabase
      .from("field_slots")
      .select("*")
      .eq("field_id", id)
      .order("date", { ascending: true })
      .order("start_time", { ascending: true }),
  ]);

  return {
    field: field as Field,
    operator: (operator as Profile | null) ?? null,
    slots: (slots as FieldSlot[] | null) ?? [],
  };
}

/** Active fields with only their available slots — for the create-group form. */
export async function getActiveFieldsWithAvailableSlots(): Promise<
  (Field & { slots: FieldSlot[] })[]
> {
  const supabase = await createClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from("fields")
    .select("*, slots:field_slots(*)")
    .eq("status", "active")
    .order("name", { ascending: true });

  return ((data as (Field & { slots: FieldSlot[] })[] | null) ?? []).map((f) => ({
    ...f,
    slots: (f.slots ?? []).filter((s) => s.status === "available"),
  }));
}

/** All of an operator's fields with their slots embedded (operator dashboard). */
export async function getOperatorFieldsWithSlots(
  operatorId: string,
): Promise<(Field & { slots: FieldSlot[] })[]> {
  const supabase = await createClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from("fields")
    .select("*, slots:field_slots(*)")
    .eq("operator_id", operatorId)
    .order("created_at", { ascending: false });

  return ((data as (Field & { slots: FieldSlot[] })[] | null) ?? []).map((f) => ({
    ...f,
    slots: (f.slots ?? []) as FieldSlot[],
  }));
}
