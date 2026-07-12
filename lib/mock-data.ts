// ---------------------------------------------------------------------------
// Kuas Meda - mock data layer
// Realistic Addis Ababa sample data so the whole UI works with zero backend.
// When Supabase is connected, the data-access helpers at the bottom of this
// file are the only thing that needs to be swapped to real queries.
// ---------------------------------------------------------------------------

import type {
  Booking,
  Field,
  FieldSlot,
  Group,
  GroupApplication,
  GroupMember,
  Profile,
  Rating,
  Report,
} from "@/types/database";

// Fixed "today" reference so demo dates are stable & always in the near future.
const TODAY = "2026-07-12";
function daysFrom(base: string, offset: number) {
  const d = new Date(base + "T00:00:00");
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
}

// --- Profiles --------------------------------------------------------------

export const profiles: Profile[] = [
  {
    id: "u-player-1",
    full_name: "Abel Tesfaye",
    phone_number: "+251911234567",
    role: "player",
    preferred_position: "midfielder",
    skill_level: "intermediate",
    rating: 4.6,
    reliability_score: 92,
    created_at: TODAY,
  },
  {
    id: "u-player-2",
    full_name: "Mikiyas Alemu",
    phone_number: "+251912345678",
    role: "player",
    preferred_position: "forward",
    skill_level: "advanced",
    rating: 4.8,
    reliability_score: 88,
    created_at: TODAY,
  },
  {
    id: "u-player-3",
    full_name: "Nardos Bekele",
    phone_number: "+251913456789",
    role: "player",
    preferred_position: "defender",
    skill_level: "intermediate",
    rating: 4.3,
    reliability_score: 80,
    created_at: TODAY,
  },
  {
    id: "u-player-4",
    full_name: "Yohannes Girma",
    phone_number: "+251914567890",
    role: "player",
    preferred_position: "goalkeeper",
    skill_level: "beginner",
    rating: 4.0,
    reliability_score: 75,
    created_at: TODAY,
  },
  {
    id: "u-player-5",
    full_name: "Samuel Tadesse",
    phone_number: "+251918901234",
    role: "player",
    preferred_position: "midfielder",
    skill_level: "intermediate",
    rating: 4.4,
    reliability_score: 85,
    created_at: TODAY,
  },
  {
    id: "u-player-6",
    full_name: "Bethlehem Assefa",
    phone_number: "+251919012345",
    role: "player",
    preferred_position: "forward",
    skill_level: "advanced",
    rating: 4.7,
    reliability_score: 91,
    created_at: TODAY,
  },
  {
    id: "u-player-7",
    full_name: "Kaleb Mengistu",
    phone_number: "+251920123456",
    role: "player",
    preferred_position: "defender",
    skill_level: "beginner",
    rating: 3.9,
    reliability_score: 70,
    created_at: TODAY,
  },
  {
    id: "u-player-8",
    full_name: "Robel Desta",
    phone_number: "+251921234567",
    role: "player",
    preferred_position: "goalkeeper",
    skill_level: "intermediate",
    rating: 4.2,
    reliability_score: 82,
    created_at: TODAY,
  },
  {
    id: "u-operator-1",
    full_name: "Dawit Haile",
    phone_number: "+251915678901",
    role: "field_operator",
    preferred_position: "any",
    skill_level: "mixed",
    rating: 4.7,
    reliability_score: 95,
    created_at: TODAY,
  },
  {
    id: "u-operator-2",
    full_name: "Selamawit Kebede",
    phone_number: "+251916789012",
    role: "field_operator",
    preferred_position: "any",
    skill_level: "mixed",
    rating: 4.5,
    reliability_score: 90,
    created_at: TODAY,
  },
  {
    id: "u-operator-3",
    full_name: "Henok Assefa",
    phone_number: "+251922345678",
    role: "field_operator",
    preferred_position: "any",
    skill_level: "mixed",
    rating: 4.6,
    reliability_score: 93,
    created_at: TODAY,
  },
  {
    id: "u-admin-1",
    full_name: "Kuas Meda Admin",
    phone_number: "+251917890123",
    role: "admin",
    preferred_position: "any",
    skill_level: "mixed",
    rating: 5,
    reliability_score: 100,
    created_at: TODAY,
  },
];

// The "logged in" demo user for each role (used by mock auth).
export const DEMO_USERS = {
  player: profiles.find((p) => p.id === "u-player-1")!,
  field_operator: profiles.find((p) => p.id === "u-operator-1")!,
  admin: profiles.find((p) => p.id === "u-admin-1")!,
};

// --- Fields ----------------------------------------------------------------

export const fields: Field[] = [
  {
    id: "f-1",
    operator_id: "u-operator-1",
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
    created_at: TODAY,
  },
  {
    id: "f-2",
    operator_id: "u-operator-1",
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
    created_at: TODAY,
  },
  {
    id: "f-3",
    operator_id: "u-operator-2",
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
    created_at: TODAY,
  },
  {
    id: "f-4",
    operator_id: "u-operator-2",
    name: "CMC Football Ground",
    description:
      "Full 11v11 community ground built during corridor development. Natural grass, spacious sidelines.",
    location_name: "CMC, Saint Michael area",
    city: "Addis Ababa",
    sub_city: "Bole",
    latitude: 9.0243,
    longitude: 38.8318,
    price_per_hour: 2400,
    field_type: "11v11",
    status: "active",
    image_url:
      "https://images.unsplash.com/photo-1522778119026-d647f0596c20?w=1200&q=80",
    created_at: TODAY,
  },
  {
    id: "f-5",
    operator_id: "u-operator-1",
    name: "Gerji Neighborhood Turf",
    description:
      "Neighborhood 5v5 turf in Gerji. Affordable morning and late-night slots.",
    location_name: "Gerji, near Mebrat Hail",
    city: "Addis Ababa",
    sub_city: "Bole",
    latitude: 9.0034,
    longitude: 38.8195,
    price_per_hour: 900,
    field_type: "5v5",
    status: "active",
    image_url:
      "https://images.unsplash.com/photo-1508098682722-e99c43a406b2?w=1200&q=80",
    created_at: TODAY,
  },
  {
    id: "f-6",
    operator_id: "u-operator-2",
    name: "Lideta Corridor Court",
    description:
      "Brand-new 7v7 court from the Lideta corridor project. Modern LED lighting and clean facilities.",
    location_name: "Lideta, along the new corridor",
    city: "Addis Ababa",
    sub_city: "Lideta",
    latitude: 9.0128,
    longitude: 38.7358,
    price_per_hour: 1400,
    field_type: "7v7",
    status: "active",
    image_url:
      "https://images.unsplash.com/photo-1487466365202-1afdb86c764e?w=1200&q=80",
    created_at: TODAY,
  },
  {
    id: "f-7",
    operator_id: "u-operator-3",
    name: "Ayat Astro Turf",
    description:
      "Bright 5v5 astro turf in Ayat with affordable evening rates. Family-friendly and easy parking off the ring road.",
    location_name: "Ayat, near Ayat Square",
    city: "Addis Ababa",
    sub_city: "Yeka",
    latitude: 9.0246,
    longitude: 38.8756,
    price_per_hour: 1000,
    field_type: "5v5",
    status: "active",
    image_url:
      "https://images.unsplash.com/photo-1556056504-5c7696c4c28d?w=1200&q=80",
    created_at: TODAY,
  },
  {
    id: "f-8",
    operator_id: "u-operator-1",
    name: "Megenagna Sky Pitch",
    description:
      "Rooftop 7v7 pitch above Megenagna with city views and full floodlighting. A favourite for late-night league games.",
    location_name: "Megenagna, on top of Zefmesh Grand Mall",
    city: "Addis Ababa",
    sub_city: "Bole",
    latitude: 9.0201,
    longitude: 38.8005,
    price_per_hour: 1500,
    field_type: "7v7",
    status: "active",
    image_url:
      "https://images.unsplash.com/photo-1574629810360-7efbbe195018?w=1200&q=80",
    created_at: TODAY,
  },
  {
    id: "f-9",
    operator_id: "u-operator-2",
    name: "Sarbet Community Ground",
    description:
      "Spacious 11v11 grass ground in Sarbet. Real pitch dimensions with dugouts, ideal for weekend league matches.",
    location_name: "Sarbet, near the Total station",
    city: "Addis Ababa",
    sub_city: "Nifas Silk-Lafto",
    latitude: 8.9847,
    longitude: 38.7449,
    price_per_hour: 2000,
    field_type: "11v11",
    status: "active",
    image_url:
      "https://images.unsplash.com/photo-1600679472829-3044539ce8ed?w=1200&q=80",
    created_at: TODAY,
  },
  {
    id: "f-10",
    operator_id: "u-operator-3",
    name: "Piassa Heritage Court",
    description:
      "Central 5v5 caged court in historic Piassa. Steps from the light rail, popular for after-work games.",
    location_name: "Piassa, near De Gaulle Square",
    city: "Addis Ababa",
    sub_city: "Arada",
    latitude: 9.0357,
    longitude: 38.7513,
    price_per_hour: 950,
    field_type: "5v5",
    status: "active",
    image_url:
      "https://images.unsplash.com/photo-1518604666860-9ed391f76460?w=1200&q=80",
    created_at: TODAY,
  },
  {
    id: "f-11",
    operator_id: "u-operator-1",
    name: "Jemo Corridor Turf",
    description:
      "New neighbourhood 5v5 turf from the Jemo corridor works. Cheap sunrise and late-night slots for local crews.",
    location_name: "Jemo, along the new corridor road",
    city: "Addis Ababa",
    sub_city: "Nifas Silk-Lafto",
    latitude: 8.9532,
    longitude: 38.7126,
    price_per_hour: 900,
    field_type: "5v5",
    status: "active",
    image_url:
      "https://images.unsplash.com/photo-1553778263-73a83bab9b0c?w=1200&q=80",
    created_at: TODAY,
  },
  {
    id: "f-12",
    operator_id: "u-operator-2",
    name: "22 Mazoria Night Arena",
    description:
      "Competitive 7v7 arena at 22 Mazoria with premium turf and stands. Books out fast for evening league nights.",
    location_name: "22 Mazoria, near Bole Dembel",
    city: "Addis Ababa",
    sub_city: "Bole",
    latitude: 9.0092,
    longitude: 38.7841,
    price_per_hour: 1700,
    field_type: "7v7",
    status: "active",
    image_url:
      "https://images.unsplash.com/photo-1493924191574-2d8a55d8b0dc?w=1200&q=80",
    created_at: TODAY,
  },
];

// --- Field slots -----------------------------------------------------------

let slotSeq = 0;
function makeSlot(
  field_id: string,
  dateOffset: number,
  start_time: string,
  end_time: string,
  price: number,
  status: FieldSlot["status"] = "available",
): FieldSlot {
  slotSeq += 1;
  return {
    id: `s-${slotSeq}`,
    field_id,
    date: daysFrom(TODAY, dateOffset),
    start_time,
    end_time,
    price,
    status,
    created_at: TODAY,
  };
}

export const fieldSlots: FieldSlot[] = [
  makeSlot("f-1", 0, "18:00", "19:00", 1200),
  makeSlot("f-1", 0, "19:00", "20:00", 1200, "booked"),
  makeSlot("f-1", 0, "20:00", "21:00", 1200),
  makeSlot("f-1", 1, "18:00", "19:00", 1200),
  makeSlot("f-1", 1, "19:00", "20:00", 1200),
  makeSlot("f-2", 0, "16:00", "17:00", 1600),
  makeSlot("f-2", 1, "16:00", "17:00", 1600),
  makeSlot("f-2", 2, "17:00", "18:00", 1600, "booked"),
  makeSlot("f-3", 0, "07:00", "08:00", 1000),
  makeSlot("f-3", 0, "21:00", "22:00", 1000),
  makeSlot("f-3", 1, "20:00", "21:00", 1000),
  makeSlot("f-4", 2, "15:00", "16:30", 2400),
  makeSlot("f-4", 3, "15:00", "16:30", 2400),
  makeSlot("f-5", 0, "06:00", "07:00", 800),
  makeSlot("f-5", 0, "22:00", "23:00", 900),
  makeSlot("f-5", 1, "06:00", "07:00", 800),
  makeSlot("f-6", 0, "18:30", "19:30", 1400),
  makeSlot("f-6", 1, "18:30", "19:30", 1400),
  makeSlot("f-6", 2, "19:30", "20:30", 1400, "blocked"),
  // f-7 Ayat Astro Turf
  makeSlot("f-7", 0, "17:00", "18:00", 1000), // s-20
  makeSlot("f-7", 0, "18:00", "19:00", 1000), // s-21
  makeSlot("f-7", 1, "17:00", "18:00", 1000), // s-22
  // f-8 Megenagna Sky Pitch
  makeSlot("f-8", 0, "19:00", "20:00", 1500), // s-23
  makeSlot("f-8", 1, "19:00", "20:00", 1500), // s-24
  makeSlot("f-8", 2, "20:00", "21:00", 1500, "booked"), // s-25
  // f-9 Sarbet Community Ground
  makeSlot("f-9", 1, "14:00", "15:30", 2000), // s-26
  makeSlot("f-9", 2, "14:00", "15:30", 2000), // s-27
  // f-10 Piassa Heritage Court
  makeSlot("f-10", 0, "16:00", "17:00", 950), // s-28
  makeSlot("f-10", 0, "20:00", "21:00", 950), // s-29
  makeSlot("f-10", 1, "20:00", "21:00", 950), // s-30
  // f-11 Jemo Corridor Turf
  makeSlot("f-11", 0, "06:30", "07:30", 800), // s-31
  makeSlot("f-11", 0, "21:00", "22:00", 900), // s-32
  makeSlot("f-11", 1, "21:00", "22:00", 900), // s-33
  // f-12 22 Mazoria Night Arena
  makeSlot("f-12", 0, "20:00", "21:00", 1700), // s-34
  makeSlot("f-12", 1, "20:00", "21:00", 1700), // s-35
  makeSlot("f-12", 2, "21:00", "22:00", 1700, "blocked"), // s-36
];

// --- Groups ----------------------------------------------------------------

export const groups: Group[] = [
  {
    id: "g-1",
    field_id: "f-1",
    slot_id: "s-1",
    created_by: "u-player-1",
    title: "Tuesday Night 5s at Bole",
    description:
      "Friendly but competitive 5-a-side. We play every week and need 2 more solid players. Good vibes only.",
    skill_level: "intermediate",
    max_players: 10,
    current_players: 8,
    price_per_player: 120,
    status: "open",
    positions_needed: ["forward", "defender"],
    created_at: TODAY,
  },
  {
    id: "g-2",
    field_id: "f-2",
    slot_id: "s-6",
    created_by: "u-player-2",
    title: "Summit Weekend 7v7",
    description:
      "Advanced weekend run at Summit. Fast pace, quick passing. Looking for a couple more attacking players.",
    skill_level: "advanced",
    max_players: 14,
    current_players: 11,
    price_per_player: 150,
    status: "open",
    positions_needed: ["forward", "midfielder"],
    created_at: TODAY,
  },
  {
    id: "g-3",
    field_id: "f-3",
    slot_id: "s-9",
    created_by: "u-player-3",
    title: "Early Morning Kickabout",
    description:
      "Relaxed 7am game near Meskel Square. Perfect before work. Beginners very welcome!",
    skill_level: "beginner",
    max_players: 10,
    current_players: 5,
    price_per_player: 110,
    status: "open",
    positions_needed: ["goalkeeper", "defender", "midfielder"],
    created_at: TODAY,
  },
  {
    id: "g-4",
    field_id: "f-6",
    slot_id: "s-17",
    created_by: "u-player-1",
    title: "Lideta Corridor Mixed Game",
    description:
      "Mixed-level game on the brand new Lideta court. Everyone gets minutes. Great for meeting new players.",
    skill_level: "mixed",
    max_players: 14,
    current_players: 9,
    price_per_player: 130,
    status: "open",
    positions_needed: ["defender", "forward"],
    created_at: TODAY,
  },
  {
    id: "g-5",
    field_id: "f-4",
    slot_id: "s-12",
    created_by: "u-player-2",
    title: "Sunday Full-Pitch 11v11",
    description:
      "Full 11-a-side on the CMC ground. Real match feel with referees. Bring your boots.",
    skill_level: "intermediate",
    max_players: 22,
    current_players: 18,
    price_per_player: 140,
    status: "open",
    positions_needed: ["goalkeeper", "midfielder"],
    created_at: TODAY,
  },
  {
    id: "g-6",
    field_id: "f-5",
    slot_id: "s-14",
    created_by: "u-player-3",
    title: "Gerji Sunrise Session",
    description:
      "Early 6am turf session in Gerji. Cheap, fast, done before the day starts. This one is currently full.",
    skill_level: "intermediate",
    max_players: 10,
    current_players: 10,
    price_per_player: 100,
    status: "full",
    positions_needed: [],
    created_at: TODAY,
  },
  {
    id: "g-7",
    field_id: "f-7",
    slot_id: "s-20",
    created_by: "u-player-5",
    title: "Ayat Evening 5s",
    description:
      "Chilled but competitive 5-a-side in Ayat every evening. Looking for a midfielder and a striker to complete the squad.",
    skill_level: "intermediate",
    max_players: 10,
    current_players: 6,
    price_per_player: 110,
    status: "open",
    positions_needed: ["midfielder", "forward"],
    created_at: TODAY,
  },
  {
    id: "g-8",
    field_id: "f-8",
    slot_id: "s-23",
    created_by: "u-player-6",
    title: "Megenagna Rooftop 7v7",
    description:
      "High-tempo 7v7 under the lights on the Megenagna rooftop. Advanced players only. We need a keeper and a defender.",
    skill_level: "advanced",
    max_players: 14,
    current_players: 10,
    price_per_player: 160,
    status: "open",
    positions_needed: ["goalkeeper", "defender"],
    created_at: TODAY,
  },
  {
    id: "g-9",
    field_id: "f-9",
    slot_id: "s-26",
    created_by: "u-player-2",
    title: "Sarbet Sunday League 11v11",
    description:
      "Full 11-a-side league match on the Sarbet grass ground. Referees, bibs and water provided. Two spots still open.",
    skill_level: "intermediate",
    max_players: 22,
    current_players: 16,
    price_per_player: 130,
    status: "open",
    positions_needed: ["midfielder", "forward"],
    created_at: TODAY,
  },
  {
    id: "g-10",
    field_id: "f-10",
    slot_id: "s-28",
    created_by: "u-player-7",
    title: "Piassa After-Work 5s",
    description:
      "Beginner-friendly kickabout in central Piassa right after work. Come as you are, all positions welcome.",
    skill_level: "beginner",
    max_players: 10,
    current_players: 4,
    price_per_player: 100,
    status: "open",
    positions_needed: ["goalkeeper", "defender", "midfielder", "forward"],
    created_at: TODAY,
  },
  {
    id: "g-11",
    field_id: "f-11",
    slot_id: "s-31",
    created_by: "u-player-8",
    title: "Jemo Sunrise Turf",
    description:
      "Early 6:30am turf session in Jemo. Quick, cheap and great cardio before the day begins. Need one more defender.",
    skill_level: "intermediate",
    max_players: 10,
    current_players: 7,
    price_per_player: 90,
    status: "open",
    positions_needed: ["defender"],
    created_at: TODAY,
  },
  {
    id: "g-12",
    field_id: "f-12",
    slot_id: "s-34",
    created_by: "u-player-5",
    title: "22 Mazoria Night League",
    description:
      "Competitive 7v7 night league at 22 Mazoria. This week's squad is full - follow to catch the next open slot.",
    skill_level: "mixed",
    max_players: 14,
    current_players: 14,
    price_per_player: 140,
    status: "full",
    positions_needed: [],
    created_at: TODAY,
  },
];

// --- Group members ---------------------------------------------------------

export const groupMembers: GroupMember[] = [
  { id: "gm-1", group_id: "g-1", player_id: "u-player-1", role_in_group: "captain", joined_at: TODAY },
  { id: "gm-2", group_id: "g-1", player_id: "u-player-3", role_in_group: "player", joined_at: TODAY },
  { id: "gm-3", group_id: "g-2", player_id: "u-player-2", role_in_group: "captain", joined_at: TODAY },
  { id: "gm-4", group_id: "g-3", player_id: "u-player-3", role_in_group: "captain", joined_at: TODAY },
  { id: "gm-5", group_id: "g-3", player_id: "u-player-4", role_in_group: "player", joined_at: TODAY },
  { id: "gm-6", group_id: "g-4", player_id: "u-player-1", role_in_group: "captain", joined_at: TODAY },
  { id: "gm-7", group_id: "g-5", player_id: "u-player-2", role_in_group: "captain", joined_at: TODAY },
  { id: "gm-8", group_id: "g-7", player_id: "u-player-5", role_in_group: "captain", joined_at: TODAY },
  { id: "gm-9", group_id: "g-7", player_id: "u-player-7", role_in_group: "player", joined_at: TODAY },
  { id: "gm-10", group_id: "g-8", player_id: "u-player-6", role_in_group: "captain", joined_at: TODAY },
  { id: "gm-11", group_id: "g-9", player_id: "u-player-2", role_in_group: "captain", joined_at: TODAY },
  { id: "gm-12", group_id: "g-10", player_id: "u-player-7", role_in_group: "captain", joined_at: TODAY },
  { id: "gm-13", group_id: "g-11", player_id: "u-player-8", role_in_group: "captain", joined_at: TODAY },
  { id: "gm-14", group_id: "g-12", player_id: "u-player-5", role_in_group: "captain", joined_at: TODAY },
];

// --- Group applications ----------------------------------------------------

export const groupApplications: GroupApplication[] = [
  {
    id: "ga-1",
    group_id: "g-1",
    player_id: "u-player-2",
    message: "I play forward, free every Tuesday. Would love to join!",
    status: "pending",
    created_at: TODAY,
  },
  {
    id: "ga-2",
    group_id: "g-1",
    player_id: "u-player-4",
    message: "Can play defense or keeper. Reliable and on time.",
    status: "pending",
    created_at: TODAY,
  },
  {
    id: "ga-3",
    group_id: "g-3",
    player_id: "u-player-1",
    message: "Looking for a chilled morning game, count me in.",
    status: "accepted",
    created_at: TODAY,
  },
  {
    id: "ga-4",
    group_id: "g-2",
    player_id: "u-player-1",
    message: "Attacking mid, decent pace. Hope to get a spot.",
    status: "pending",
    created_at: TODAY,
  },
  {
    id: "ga-5",
    group_id: "g-7",
    player_id: "u-player-1",
    message: "Box-to-box midfielder, free most evenings in Ayat.",
    status: "pending",
    created_at: TODAY,
  },
  {
    id: "ga-6",
    group_id: "g-8",
    player_id: "u-player-4",
    message: "Goalkeeper here, played rooftop pitches before. Count me in!",
    status: "pending",
    created_at: TODAY,
  },
  {
    id: "ga-7",
    group_id: "g-9",
    player_id: "u-player-1",
    message: "Can cover midfield or wing for the Sunday league.",
    status: "accepted",
    created_at: TODAY,
  },
];

// --- Bookings --------------------------------------------------------------

export const bookings: Booking[] = [
  {
    id: "b-1",
    group_id: "g-1",
    field_id: "f-1",
    slot_id: "s-1",
    booked_by: "u-player-1",
    status: "approved",
    payment_status: "partially_paid",
    created_at: TODAY,
  },
  {
    id: "b-2",
    group_id: "g-2",
    field_id: "f-2",
    slot_id: "s-6",
    booked_by: "u-player-2",
    status: "pending",
    payment_status: "unpaid",
    created_at: TODAY,
  },
  {
    id: "b-3",
    group_id: "g-6",
    field_id: "f-5",
    slot_id: "s-14",
    booked_by: "u-player-3",
    status: "completed",
    payment_status: "paid",
    created_at: TODAY,
  },
];

// --- Ratings & reports (used by admin/profile placeholders) ----------------

export const ratings: Rating[] = [
  {
    id: "r-1",
    group_id: "g-6",
    rated_player_id: "u-player-1",
    rated_by: "u-player-3",
    attendance_score: 5,
    behavior_score: 5,
    teamwork_score: 4,
    payment_score: 5,
    comment: "Always on time and pays quickly.",
    created_at: TODAY,
  },
];

export const reports: Report[] = [
  {
    id: "rep-1",
    reported_player_id: "u-player-4",
    reported_by: "u-player-2",
    group_id: "g-3",
    reason: "No-show",
    description: "Did not show up and didn't cancel in advance.",
    status: "pending",
    created_at: TODAY,
  },
];

// ---------------------------------------------------------------------------
// Data-access helpers - swap these bodies for Supabase queries later.
// The rest of the app only imports these functions, never the raw arrays.
// ---------------------------------------------------------------------------

export function getProfile(id: string) {
  return profiles.find((p) => p.id === id);
}

export function getFields() {
  return fields.filter((f) => f.status === "active");
}

export function getField(id: string) {
  return fields.find((f) => f.id === id);
}

export function getFieldsByOperator(operatorId: string) {
  return fields.filter((f) => f.operator_id === operatorId);
}

export function getSlotsForField(fieldId: string) {
  return fieldSlots.filter((s) => s.field_id === fieldId);
}

export function getSlot(id: string) {
  return fieldSlots.find((s) => s.id === id);
}

export function getGroups() {
  return groups.map(hydrateGroup);
}

export function getOpenGroups() {
  return groups.filter((g) => g.status === "open").map(hydrateGroup);
}

export function getGroup(id: string) {
  const g = groups.find((x) => x.id === id);
  return g ? hydrateGroup(g) : undefined;
}

export function getGroupsByOrganizer(organizerId: string) {
  return groups.filter((g) => g.created_by === organizerId).map(hydrateGroup);
}

export function getApplicationsForPlayer(playerId: string) {
  return groupApplications
    .filter((a) => a.player_id === playerId)
    .map((a) => ({ ...a, group: getGroup(a.group_id) }));
}

export function getApplicationsForGroup(groupId: string) {
  return groupApplications
    .filter((a) => a.group_id === groupId)
    .map((a) => ({ ...a, player: getProfile(a.player_id) }));
}

export function getMembersForGroup(groupId: string) {
  return groupMembers
    .filter((m) => m.group_id === groupId)
    .map((m) => ({ ...m, player: getProfile(m.player_id) }));
}

export function getUpcomingMatchesForPlayer(playerId: string) {
  const memberGroupIds = groupMembers
    .filter((m) => m.player_id === playerId)
    .map((m) => m.group_id);
  return groups
    .filter(
      (g) =>
        memberGroupIds.includes(g.id) &&
        (g.status === "open" || g.status === "full"),
    )
    .map(hydrateGroup);
}

export function getBookings() {
  return bookings.map((b) => ({
    ...b,
    field: getField(b.field_id),
    slot: getSlot(b.slot_id),
    group: groups.find((g) => g.id === b.group_id),
  }));
}

export function getBookingsForOperator(operatorId: string) {
  const operatorFieldIds = getFieldsByOperator(operatorId).map((f) => f.id);
  return getBookings().filter((b) => operatorFieldIds.includes(b.field_id));
}

/** Attach related field / slot / organizer to a group for the UI. */
function hydrateGroup(g: Group) {
  return {
    ...g,
    field: getField(g.field_id),
    slot: getSlot(g.slot_id),
    organizer: getProfile(g.created_by),
    members: getMembersForGroup(g.id),
    applications: getApplicationsForGroup(g.id),
  };
}

// Simple aggregate stats for the admin dashboard.
export function getAdminStats() {
  return {
    users: profiles.length,
    players: profiles.filter((p) => p.role === "player").length,
    operators: profiles.filter((p) => p.role === "field_operator").length,
    fields: fields.length,
    groups: groups.length,
    openGroups: groups.filter((g) => g.status === "open").length,
    bookings: bookings.length,
    pendingReports: reports.filter((r) => r.status === "pending").length,
  };
}
