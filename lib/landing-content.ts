// The landing page reads the live fields and their open hours (guests may read
// both through the anon policies). LANDING_FIELDS mirrors
// supabase/seed-fields.sql and stands in when Supabase is not configured.

import { addDays, describeDay } from "@/lib/fields/availability";
import type { Field, FieldSlot, FieldType } from "@/types/database";

/** An open hour, in Addis Ababa wall clock time. */
export type LandingSlot = {
  /** 0 is Sunday. */
  weekday: number;
  /** "Today", "Tomorrow" or the weekday name. */
  day: string;
  start: string;
  end: string;
};

export type LandingField = {
  id: string;
  name: string;
  sub_city: string | null;
  field_type: FieldType;
  price_per_hour: number;
  image_url: string;
  rating: number;
  rating_count: number;
  slots: LandingSlot[];
};

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const FALLBACK_PHOTO = "/field-photos/cmc-football-pitch/card.webp";

/** Fields with their open hours that have not started yet, soonest first. */
export function toLandingFields(
  fields: (Field & { week_slots?: FieldSlot[] })[],
  today: string,
  now: string,
): LandingField[] {
  const tomorrow = addDays(today, 1);
  return fields.map((f) => ({
    id: f.id,
    name: f.name,
    sub_city: f.sub_city,
    field_type: f.field_type,
    price_per_hour: Number(f.price_per_hour),
    image_url: f.image_url || FALLBACK_PHOTO,
    rating: Number(f.rating ?? 0),
    rating_count: f.rating_count ?? 0,
    slots: (f.week_slots ?? [])
      .filter((s) => s.status === "available" && (s.date > today || s.start_time.slice(0, 5) > now))
      .map((s) => {
        const weekday = describeDay(s.date).weekday;
        return {
          weekday,
          day: s.date === today ? "Today" : s.date === tomorrow ? "Tomorrow" : DAY_NAMES[weekday],
          start: s.start_time.slice(0, 5),
          end: s.end_time.slice(0, 5),
        };
      }),
  }));
}

export const LANDING_FIELDS: LandingField[] = [
  {
    id: "aa000000-0000-4000-8000-000000000001",
    name: "CMC Football Pitch",
    sub_city: "Yeka",
    field_type: "7v7",
    price_per_hour: 1400,
    image_url: "/field-photos/cmc-football-pitch/card.webp",
    rating: 0,
    rating_count: 0,
    slots: [],
  },
  {
    id: "aa000000-0000-4000-8000-000000000002",
    name: "Friends Football Arena",
    sub_city: "Bole",
    field_type: "5v5",
    price_per_hour: 1200,
    image_url: "/field-photos/friends-football-arena/card.webp",
    rating: 0,
    rating_count: 0,
    slots: [],
  },
  {
    id: "aa000000-0000-4000-8000-000000000003",
    name: "Japan | Bole | Football Court",
    sub_city: "Bole",
    field_type: "5v5",
    price_per_hour: 1000,
    image_url: "/field-photos/japan-bole-football-court/card.webp",
    rating: 0,
    rating_count: 0,
    slots: [],
  },
];
