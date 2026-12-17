import { PLACES } from "@places";
import { useCallback, useEffect, useState } from "react";

import { addDays, todayInAddis } from "./format";
import { supabase } from "./supabase";

export const SUB_CITIES = PLACES.subCities.map((s) => s.name);

export type Field = {
  id: string;
  name: string;
  description: string | null;
  location_name: string;
  sub_city: string;
  area: string | null;
  latitude: number | null;
  longitude: number | null;
  field_type: string;
  status: string;
  price_per_hour: number;
  image_url: string | null;
  rating: number;
  rating_count: number;
};

export type FieldSlot = {
  id: string;
  field_id: string;
  date: string;
  start_time: string;
  end_time: string;
  price: number;
  status: string;
};

export type FieldWithWeek = Field & { week: FieldSlot[] };

const FIELD_COLUMNS =
  "id, name, description, location_name, sub_city, area, latitude, longitude, field_type, status, price_per_hour, image_url, rating, rating_count";

// The same read as getFieldsForBrowse on the website: every listed field and
// the slots it has published for the next seven days. RLS only returns
// available slots to a guest, so the week is what could still be booked.
async function loadFieldsWithWeek(): Promise<FieldWithWeek[]> {
  const { data: fields, error } = await supabase
    .from("fields")
    .select(FIELD_COLUMNS)
    .neq("status", "unavailable")
    .order("created_at", { ascending: false });
  if (error) throw error;
  if (!fields?.length) return [];

  const from = todayInAddis();
  const { data: slots, error: slotError } = await supabase
    .from("field_slots")
    .select("id, field_id, date, start_time, end_time, price, status")
    .in("field_id", fields.map((f) => f.id))
    .gte("date", from)
    .lte("date", addDays(from, 6))
    .order("date")
    .order("start_time");
  if (slotError) throw slotError;

  return (fields as Field[]).map((field) => ({
    ...field,
    week: ((slots ?? []) as FieldSlot[]).filter((s) => s.field_id === field.id && s.status === "available"),
  }));
}

export function useFields() {
  const [fields, setFields] = useState<FieldWithWeek[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setFields(await loadFieldsWithWeek());
      setError(null);
    } catch {
      setError("Could not load fields. Check your connection and pull to try again.");
    }
  }, []);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  useEffect(() => {
    load();
  }, [load]);

  return { fields, error, refreshing, refresh };
}

/** `hours` holds every published hour with its status; `week` only the open ones. */
export type FieldDetail = FieldWithWeek & { photos: string[]; hours: FieldSlot[] };

async function loadField(id: string): Promise<FieldDetail | null> {
  const from = todayInAddis();
  const [fieldRes, slotRes, photoRes, weekRes] = await Promise.all([
    supabase.from("fields").select(FIELD_COLUMNS).eq("id", id).maybeSingle(),
    supabase
      .from("field_slots")
      .select("id, field_id, date, start_time, end_time, price, status")
      .eq("field_id", id)
      .eq("status", "available")
      .gte("date", from)
      .lte("date", addDays(from, 6))
      .order("date")
      .order("start_time"),
    supabase.from("field_images").select("url").eq("field_id", id).order("sort_order"),
    supabase.rpc("field_week", { field: id }),
  ]);
  if (fieldRes.error || slotRes.error) throw fieldRes.error ?? slotRes.error;
  if (!fieldRes.data) return null;
  const field = fieldRes.data as Field;
  const photos = (photoRes.data ?? []).map((row) => row.url as string);
  const week = (slotRes.data ?? []) as FieldSlot[];
  // Until supabase/migration-field-week.sql runs, only open hours can be read.
  const hours = weekRes.error ? week : ((weekRes.data ?? []) as Omit<FieldSlot, "field_id">[]).map((s) => ({ ...s, field_id: id }));
  return {
    ...field,
    week,
    hours,
    photos: photos.length ? photos : field.image_url ? [field.image_url] : [],
  };
}

export function useField(id: string) {
  const [field, setField] = useState<FieldDetail | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    loadField(id)
      .then(setField)
      .catch(() => setError("Could not load this field. Check your connection and try again."));
  }, [id]);
  return { field, error };
}

/** A field listed before its operator set a price carries 0, which is never shown as a price. */
export const hasPrice = (price: number) => Number(price) > 0;

/** Players on the pitch for a size like "5v5": both sides. */
export function lineup(fieldType: string) {
  const perSide = parseInt(fieldType, 10);
  return Number.isFinite(perSide) ? perSide * 2 : 10;
}

/** The hours of a field's week that have not started yet. */
export function openAhead(field: FieldWithWeek, now: string) {
  return field.week.filter((s) => `${s.date} ${s.start_time.slice(0, 5)}` > now);
}
