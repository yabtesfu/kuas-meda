// ---------------------------------------------------------------------------
// Kuas Meda — mock data layer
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
// Data-access helpers — swap these bodies for Supabase queries later.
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
