// ---------------------------------------------------------------------------
// Kuas Meda - landing page showcase content
//
// The home page is public (anonymous visitors) and marketing-oriented, so it
// renders this static copy of the real fields rather than querying Supabase
// (fields are gated behind auth by RLS, so a guest would see an empty page).
//
// These mirror supabase/seed-fields.sql — same ids, coordinates and photos, so
// the "See all" links land on the real field pages once you sign in.
// Prices are the same placeholders as the seed; update both when the real
// numbers are set.
// ---------------------------------------------------------------------------

import type { Field } from "@/types/database";

export type ShowcaseField = Field & { open_slots: number };

export const LANDING_FIELDS: ShowcaseField[] = [
  {
    id: "aa000000-0000-4000-8000-000000000001",
    operator_id: null,
    created_by: null,
    name: "CMC Football Pitch",
    description:
      "Full-size artificial turf at CMC, north-east Addis. Floodlit for evening games with parking on site and space for spectators along the touchline.",
    location_name: "CMC, near CMC St. Michael Church",
    city: "Addis Ababa",
    sub_city: "Yeka",
    latitude: 9.0192696,
    longitude: 38.8514509,
    price_per_hour: 1400,
    monthly_fee_per_player: 600,
    field_type: "7v7",
    status: "available",
    image_url: "/field-photos/cmc-football-pitch/card.webp",
    rating: 0,
    rating_count: 0,
    created_at: "2026-08-06",
    open_slots: 0,
  },
  {
    id: "aa000000-0000-4000-8000-000000000002",
    operator_id: null,
    created_by: null,
    name: "Friends Football Arena",
    description:
      "Enclosed 5-a-side arena with high perimeter netting and floodlights. A regular home for weeknight league games and weekend friendlies.",
    location_name: "Off Goro road, eastern Bole",
    city: "Addis Ababa",
    sub_city: "Bole",
    latitude: 9.0006872,
    longitude: 38.8127876,
    price_per_hour: 1200,
    monthly_fee_per_player: 500,
    field_type: "5v5",
    status: "available",
    image_url: "/field-photos/friends-football-arena/card.webp",
    rating: 0,
    rating_count: 0,
    created_at: "2026-08-06",
    open_slots: 0,
  },
  {
    id: "aa000000-0000-4000-8000-000000000003",
    operator_id: null,
    created_by: null,
    name: "Japan | Bole | Football Court",
    description:
      "Caged all-weather court in the Japan neighbourhood of Bole. Compact, quick to reach, and busy from late afternoon onwards.",
    location_name: "Japan area, Bole",
    city: "Addis Ababa",
    sub_city: "Bole",
    latitude: 8.988759,
    longitude: 38.7813043,
    price_per_hour: 1000,
    monthly_fee_per_player: 450,
    field_type: "5v5",
    status: "available",
    image_url: "/field-photos/japan-bole-football-court/card.webp",
    rating: 0,
    rating_count: 0,
    created_at: "2026-08-06",
    open_slots: 0,
  },
];

/** Headline figures for the hero. */
export const LANDING_STATS = {
  fields: LANDING_FIELDS.length,
  openGroups: 0,
};
