// ---------------------------------------------------------------------------
// Kuas Meda - landing page showcase content
//
// The home page is public (anonymous visitors) and marketing-oriented, so it
// deliberately shows a small set of curated, illustrative fields and headline
// numbers rather than live Supabase data (which is gated behind auth by RLS).
// ---------------------------------------------------------------------------

import type { Field } from "@/types/database";

export type ShowcaseField = Field & { open_slots: number };

export const LANDING_FIELDS: ShowcaseField[] = [
  {
    id: "f-1",
    operator_id: "showcase",
    name: "Bole Arena Turf",
    description:
      "Premium 5-a-side artificial turf near Bole Medhanialem. Floodlights, changing rooms and parking. Popular for evening games.",
    location_name: "Bole Medhanialem, behind Getu Commercial",
    city: "Addis Ababa",
    sub_city: "Bole",
    latitude: 8.9959,
    longitude: 38.7896,
    price_per_hour: 1200,
    field_type: "5v5",
    status: "active",
    image_url:
      "https://images.unsplash.com/photo-1529900748604-07564a03e7a6?w=1200&q=80",
    created_at: "2026-07-12",
    open_slots: 3,
  },
  {
    id: "f-2",
    operator_id: "showcase",
    name: "Summit Green Pitch",
    description:
      "Well-maintained 7v7 grass pitch in Summit. Great for weekend tournaments and corporate games.",
    location_name: "Summit, near Figa roundabout",
    city: "Addis Ababa",
    sub_city: "Yeka",
    latitude: 9.0169,
    longitude: 38.8421,
    price_per_hour: 1600,
    field_type: "7v7",
    status: "active",
    image_url:
      "https://images.unsplash.com/photo-1459865264687-595d652de67e?w=1200&q=80",
    created_at: "2026-07-12",
    open_slots: 2,
  },
  {
    id: "f-3",
    operator_id: "showcase",
    name: "Meskel Square Mini Stadium",
    description:
      "Central 5v5 caged court steps from Meskel Square. Easy to reach by taxi and light rail.",
    location_name: "Kirkos, near Meskel Square",
    city: "Addis Ababa",
    sub_city: "Kirkos",
    latitude: 9.0107,
    longitude: 38.7613,
    price_per_hour: 1000,
    field_type: "5v5",
    status: "active",
    image_url:
      "https://images.unsplash.com/photo-1551958219-acbc608c6377?w=1200&q=80",
    created_at: "2026-07-12",
    open_slots: 4,
  },
];

/** Headline figures for the hero. Illustrative, not live counts. */
export const LANDING_STATS = {
  fields: 12,
  openGroups: 9,
};
