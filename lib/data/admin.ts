import "server-only";

import { attachPhones } from "@/lib/data/contacts";
import { attachPrivate } from "@/lib/data/private-profile";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { hhmm, todayKey } from "@/lib/utils";
import type {
  BookingWithRelations,
  Field,
  FieldSlot,
  FieldStatus,
  GroupWithRelations,
  Profile,
  ReportStatus,
  ReportWithRelations,
  SkillLevel,
  Story,
} from "@/types/database";

/**
 * Admin reads. Every table's admin policy grants full access via is_admin(),
 * and these all run through the ADMIN'S OWN session (not the service key), so
 * RLS is still the thing deciding what comes back.
 */

export interface AdminStats {
  users: number;
  players: number;
  operators: number;
  pendingOperators: number;
  bannedUsers: number;
  fields: number;
  unassignedFields: number;
  availableFields: number;
  downFields: number;
  groups: number;
  openGroups: number;
  bookings: number;
  pendingReports: number;
  /** Disputes already ruled on (anything no longer pending). */
  closedReports: number;
}

/** What a field is doing right now, as the overview colours it. */
export type BoardState = "available" | "occupied" | "maintenance" | "inactive";

export interface BoardField {
  id: string;
  name: string;
  sub_city: string;
  location_name: string;
  field_type: string;
  price_per_hour: number;
  state: BoardState;
  operator: string | null;
  /** Slots from today on, not counting blocked ones. */
  open_slots: number;
  booked_slots: number;
}

export interface AdminOverview {
  stats: AdminStats;
  recentUsers: Profile[];
  recentReports: ReportWithRelations[];
  board: BoardField[];
  today: {
    /** Addis Ababa date (yyyy-mm-dd) and wall clock (HH:mm) the numbers were read at. */
    date: string;
    time: string;
    bookings: number;
    openSlots: number;
    bookedSlots: number;
    activePlayers: number;
    newPlayers: number;
  };
  /** The fields query failed, so the board is empty for that reason. */
  failed: boolean;
  /** This period against the one before, for the overview's tiles. */
  trend: {
    bookingsYesterday: number;
    usersThisMonth: number;
    usersLastMonth: number;
    bookingsThisWeek: number;
    bookingsLastWeek: number;
  };
  /** Bookings made on each of the last 30 days, Addis Ababa dates, oldest first. */
  bookingDays: { date: string; booked: number; cancelled: number }[];
  /** Players per skill level. */
  skills: { level: SkillLevel; count: number }[];
  /** Newest first: disputes, operators to approve or place, fresh bookings and new fields. */
  attention: AttentionItem[];
}

export type AttentionKind = "dispute" | "approve" | "unplaced" | "booking" | "new_field";

export interface AttentionItem {
  id: string;
  kind: AttentionKind;
  /** ISO time the thing happened. */
  at: string;
  title: string;
  detail: string;
  href: string;
  avatar: string | null;
}

const EMPTY_STATS: AdminStats = {
  users: 0,
  players: 0,
  operators: 0,
  pendingOperators: 0,
  bannedUsers: 0,
  fields: 0,
  unassignedFields: 0,
  availableFields: 0,
  downFields: 0,
  groups: 0,
  openGroups: 0,
  bookings: 0,
  pendingReports: 0,
  closedReports: 0,
};

/** Statuses that mean "players cannot play here right now". */
const DOWN_STATUSES: FieldStatus[] = [
  "out_of_service",
  "under_construction",
  "unavailable",
];

export async function getAdminOverview(): Promise<AdminOverview> {
  const empty: AdminOverview = {
    stats: EMPTY_STATS,
    recentUsers: [],
    recentReports: [],
    board: [],
    today: { date: todayKey(), time: "", bookings: 0, openSlots: 0, bookedSlots: 0, activePlayers: 0, newPlayers: 0 },
    failed: false,
    trend: { bookingsYesterday: 0, usersThisMonth: 0, usersLastMonth: 0, bookingsThisWeek: 0, bookingsLastWeek: 0 },
    bookingDays: [],
    skills: [],
    attention: [],
  };

  const supabase = await createClient();
  if (!supabase) return empty;

  const {
    data: { user: viewer },
  } = await supabase.auth.getUser();

  const today = todayKey();
  const DAY = 86_400_000;
  const yesterday = todayKey(new Date(Date.now() - DAY));
  const [profilesRes, fieldsRes, groupsRes, bookingsRes, reportsRes, slotsRes] =
    await Promise.all([
      supabase.from("profiles").select("*").order("created_at", { ascending: false }),
      supabase
        .from("fields")
        .select("*, operator:profiles!fields_operator_id_fkey(full_name)")
        .order("sub_city", { ascending: true })
        .order("name", { ascending: true }),
      supabase.from("groups").select("id, status"),
      supabase
        .from("bookings")
        .select("id, status, slot_id, field_id, booked_by, created_at")
        .order("created_at", { ascending: false }),
      supabase
        .from("reports")
        .select(
          `*,
           reported_player:profiles!reports_reported_player_id_fkey(*),
           reported_operator:profiles!reports_reported_operator_id_fkey(*),
           reporter:profiles!reports_reported_by_fkey(*)`,
        )
        .order("created_at", { ascending: false })
        .limit(50),
      supabase
        .from("field_slots")
        .select("id, field_id, date, start_time, end_time, status")
        .gte("date", yesterday),
    ]);

  const profiles = await attachPrivate(supabase, (profilesRes.data as Profile[] | null) ?? []);
  const fields =
    (fieldsRes.data as (Field & { operator: { full_name: string } | null })[] | null) ?? [];
  const groups = (groupsRes.data as { id: string; status: string }[] | null) ?? [];
  const bookings =
    (bookingsRes.data as { id: string; status: string; slot_id: string; field_id: string; booked_by: string; created_at: string }[] | null) ?? [];
  const reports = (reportsRes.data as ReportWithRelations[] | null) ?? [];
  const slots =
    (slotsRes.data as Pick<FieldSlot, "id" | "field_id" | "date" | "start_time" | "end_time" | "status">[] | null) ?? [];

  // Wall clock time in Addis Ababa as HH:mm, to compare with slot times.
  const now = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Addis_Ababa",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date());

  const slotCounts = new Map<string, { open: number; booked: number }>();
  const playingNow = new Set<string>();
  const todaySlots = new Set<string>();
  const yesterdaySlots = new Set<string>();
  for (const s of slots) {
    if (s.date === yesterday) {
      yesterdaySlots.add(s.id);
      continue;
    }
    const entry = slotCounts.get(s.field_id) ?? { open: 0, booked: 0 };
    if (s.status === "available") entry.open += 1;
    if (s.status === "booked") entry.booked += 1;
    slotCounts.set(s.field_id, entry);
    if (s.date !== today) continue;
    todaySlots.add(s.id);
    if (s.status === "booked" && hhmm(s.start_time) <= now && now < hhmm(s.end_time)) {
      playingNow.add(s.field_id);
    }
  }

  const stateOf = (f: Field): BoardState => {
    if (f.status === "booked" || (f.status === "available" && playingNow.has(f.id))) return "occupied";
    if (f.status === "available") return "available";
    if (f.status === "unavailable") return "inactive";
    return "maintenance";
  };

  const board: BoardField[] = fields.map((f) => ({
    id: f.id,
    name: f.name,
    sub_city: f.sub_city,
    location_name: f.location_name,
    field_type: f.field_type,
    price_per_hour: f.price_per_hour,
    state: stateOf(f),
    operator: f.operator?.full_name ?? null,
    open_slots: slotCounts.get(f.id)?.open ?? 0,
    booked_slots: slotCounts.get(f.id)?.booked ?? 0,
  }));

  const players = profiles.filter((p) => p.role === "player");
  const live = (status: string) => status !== "cancelled" && status !== "no_show";
  const dayOf = (iso: string) => todayKey(new Date(iso));
  const ago = (iso: string) => Date.now() - Date.parse(iso);

  const month = today.slice(0, 7);
  const lastMonth = todayKey(new Date(Date.parse(`${month}-01T12:00:00Z`) - 15 * DAY)).slice(0, 7);
  const bookingDays = Array.from({ length: 30 }, (_, i) => ({
    date: todayKey(new Date(Date.now() - (29 - i) * DAY)),
    booked: 0,
    cancelled: 0,
  }));
  const dayIndex = new Map(bookingDays.map((d, i) => [d.date, i]));
  for (const b of bookings) {
    const i = dayIndex.get(dayOf(b.created_at));
    if (i === undefined) continue;
    if (live(b.status)) bookingDays[i].booked += 1;
    else bookingDays[i].cancelled += 1;
  }

  const levels: SkillLevel[] = ["beginner", "intermediate", "advanced", "mixed"];
  const byId = new Map(profiles.map((p) => [p.id, p]));
  const fieldById = new Map(fields.map((f) => [f.id, f]));
  const fieldsPerOperator = new Map<string, number>();
  for (const f of fields) {
    if (f.operator_id) fieldsPerOperator.set(f.operator_id, (fieldsPerOperator.get(f.operator_id) ?? 0) + 1);
  }

  const attention: AttentionItem[] = [
    ...reports
      .filter((r) => r.status === "pending")
      .slice(0, 6)
      .map((r) => ({
        id: `r-${r.id}`,
        kind: "dispute" as const,
        at: r.created_at,
        title: r.reporter?.full_name ?? "A player",
        detail: r.reason,
        href: "/dashboard/admin/reports",
        avatar: r.reporter?.avatar_url ?? null,
      })),
    ...profiles
      .filter((p) => p.role === "field_operator" && p.operator_status === "pending")
      .map((p) => ({
        id: `a-${p.id}`,
        kind: "approve" as const,
        at: p.created_at,
        title: p.full_name,
        detail: "Operator waiting for approval",
        href: "/dashboard/admin/operators",
        avatar: p.avatar_url ?? null,
      })),
    ...profiles
      .filter((p) => p.role === "field_operator" && p.operator_status === "approved" && !fieldsPerOperator.has(p.id))
      .map((p) => ({
        id: `u-${p.id}`,
        kind: "unplaced" as const,
        at: p.created_at,
        title: p.full_name,
        detail: p.operator_sub_city ? `${p.operator_sub_city} operator with no field` : "Operator with no field",
        href: "/dashboard/admin/fields",
        avatar: p.avatar_url ?? null,
      })),
    ...bookings
      .filter((b) => live(b.status) && ago(b.created_at) < 14 * DAY)
      .slice(0, 6)
      .map((b) => ({
        id: `b-${b.id}`,
        kind: "booking" as const,
        at: b.created_at,
        title: fieldById.get(b.field_id)?.name ?? "A field",
        detail: `Booked by ${byId.get(b.booked_by)?.full_name ?? "a player"}`,
        href: `/dashboard/admin/fields?field=${b.field_id}`,
        avatar: null,
      })),
    ...fields
      .filter((f) => ago(f.created_at) < 30 * DAY)
      .map((f) => ({
        id: `f-${f.id}`,
        kind: "new_field" as const,
        at: f.created_at,
        title: f.name,
        detail: f.operator ? `${f.sub_city}, run by ${f.operator.full_name}` : `${f.sub_city}, no operator yet`,
        href: `/dashboard/admin/fields?field=${f.id}`,
        avatar: null,
      })),
  ]
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .slice(0, 16);

  return {
    stats: {
      users: profiles.length,
      players: players.length,
      operators: profiles.filter((p) => p.role === "field_operator").length,
      pendingOperators: profiles.filter(
        (p) => p.role === "field_operator" && p.operator_status === "pending",
      ).length,
      bannedUsers: profiles.filter((p) => p.account_status === "banned").length,
      fields: fields.length,
      unassignedFields: fields.filter((f) => !f.operator_id).length,
      availableFields: fields.filter((f) => f.status === "available").length,
      downFields: fields.filter((f) => DOWN_STATUSES.includes(f.status)).length,
      groups: groups.length,
      openGroups: groups.filter((g) => g.status === "open").length,
      bookings: bookings.length,
      pendingReports: reports.filter((r) => r.status === "pending").length,
      closedReports: reports.filter((r) => r.status !== "pending").length,
    },
    // Everyone except the viewing admin, their own account isn't "news".
    // Other admins still show, so a team of admins can see each other join.
    recentUsers: profiles.filter((p) => p.id !== viewer?.id).slice(0, 24),
    recentReports: reports.filter((r) => r.status === "pending").slice(0, 5),
    board,
    today: {
      date: today,
      time: now,
      bookings: bookings.filter((b) => todaySlots.has(b.slot_id) && live(b.status)).length,
      openSlots: board.reduce((sum, f) => sum + f.open_slots, 0),
      bookedSlots: board.reduce((sum, f) => sum + f.booked_slots, 0),
      activePlayers: players.filter((p) => p.account_status === "active").length,
      newPlayers: players.filter((p) => Date.now() - Date.parse(p.created_at) < 7 * 86_400_000).length,
    },
    failed: Boolean(fieldsRes.error),
    trend: {
      bookingsYesterday: bookings.filter((b) => yesterdaySlots.has(b.slot_id) && live(b.status)).length,
      usersThisMonth: profiles.filter((p) => dayOf(p.created_at).startsWith(month)).length,
      usersLastMonth: profiles.filter((p) => dayOf(p.created_at).startsWith(lastMonth)).length,
      bookingsThisWeek: bookings.filter((b) => live(b.status) && ago(b.created_at) < 7 * DAY).length,
      bookingsLastWeek: bookings.filter((b) => live(b.status) && ago(b.created_at) >= 7 * DAY && ago(b.created_at) < 14 * DAY).length,
    },
    bookingDays,
    skills: levels.map((level) => ({ level, count: players.filter((p) => p.skill_level === level).length })),
    attention,
  };
}

/** One thing an admin did, read from the row that records who acted. */
export interface AdminActivity {
  kind: "field" | "report" | "ban";
  /** The field registered, the party ruled on, or the account banned. */
  target: string;
  at: string;
}

/**
 * What this admin has done, newest first, for the profile summary. The full
 * record is audit_log (getAuditLog); this reads only
 * the three columns that name the acting admin (fields.created_by,
 * reports.resolved_by, profiles.banned_by), so a deleted field or a lifted
 * ban takes its entry with it.
 */
export async function getAdminActivity(adminId: string): Promise<AdminActivity[]> {
  const supabase = await createClient();
  if (!supabase) return [];

  const [fieldsRes, reportsRes, bansRes] = await Promise.all([
    supabase
      .from("fields")
      .select("name, created_at")
      .eq("created_by", adminId)
      .order("created_at", { ascending: false })
      .limit(40),
    supabase
      .from("reports")
      .select(
        `resolved_at,
         reported_player:profiles!reports_reported_player_id_fkey(full_name),
         reported_operator:profiles!reports_reported_operator_id_fkey(full_name)`,
      )
      .eq("resolved_by", adminId)
      .not("resolved_at", "is", null)
      .order("resolved_at", { ascending: false })
      .limit(40),
    supabase
      .from("profile_private")
      .select("banned_at, profile:profiles!profile_private_id_fkey(full_name)")
      .eq("banned_by", adminId)
      .not("banned_at", "is", null)
      .order("banned_at", { ascending: false })
      .limit(40),
  ]);

  type Named = { full_name: string } | null;
  const fields = (fieldsRes.data as { name: string; created_at: string }[] | null) ?? [];
  const reports =
    (reportsRes.data as unknown as
      | { resolved_at: string; reported_player: Named; reported_operator: Named }[]
      | null) ?? [];
  const bans = (
    (bansRes.data as unknown as { banned_at: string; profile: Named | Named[] }[] | null) ?? []
  ).map((b) => ({
    banned_at: b.banned_at,
    full_name: (Array.isArray(b.profile) ? b.profile[0] : b.profile)?.full_name ?? "",
  }));

  return [
    ...fields.map((f) => ({ kind: "field" as const, target: f.name, at: f.created_at })),
    ...reports.map((r) => ({
      kind: "report" as const,
      target: r.reported_player?.full_name ?? r.reported_operator?.full_name ?? "",
      at: r.resolved_at,
    })),
    ...bans.map((b) => ({ kind: "ban" as const, target: b.full_name, at: b.banned_at })),
  ].sort((a, b) => b.at.localeCompare(a.at));
}

/** Every user on the platform, for the Users screen. */
export async function getAllProfiles(): Promise<Profile[]> {
  const supabase = await createClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from("profiles")
    .select("*")
    .order("created_at", { ascending: false });

  return attachPrivate(supabase, await attachPhones(supabase, (data as Profile[] | null) ?? []));
}

export interface OperatorRow {
  profile: Profile;
  fields: Field[];
  /** Average score players have given this operator, and how many gave one. */
  avgScore: number;
  reviewCount: number;
  /** Pending disputes filed against them. */
  openReports: number;
  /** Bookable slots still free across all their fields. */
  openSlots: number;
  /** Every slot on their fields, booked or not. */
  totalSlots: number;
}

/**
 * Field operators with the fields they run, their review score, and any open
 * complaints, everything the admin needs to decide whether to investigate.
 */
export async function getOperatorsWithFields(): Promise<OperatorRow[]> {
  const supabase = await createClient();
  if (!supabase) return [];

  const [profilesRes, fieldsRes, reportsRes, slotsRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("*")
      .eq("role", "field_operator")
      .order("created_at", { ascending: false }),
    supabase.from("fields").select("*").order("name", { ascending: true }),
    supabase
      .from("reports")
      .select("reported_operator_id, status")
      .eq("target_type", "operator"),
    supabase.from("field_slots").select("field_id, status"),
  ]);

  const operators = await attachPrivate(
    supabase,
    await attachPhones(supabase, (profilesRes.data as Profile[] | null) ?? []),
  );
  const fields = (fieldsRes.data as Field[] | null) ?? [];
  const reports =
    (reportsRes.data as { reported_operator_id: string | null; status: string }[] | null) ??
    [];

  const openByOperator = new Map<string, number>();
  for (const r of reports) {
    if (!r.reported_operator_id || r.status !== "pending") continue;
    openByOperator.set(
      r.reported_operator_id,
      (openByOperator.get(r.reported_operator_id) ?? 0) + 1,
    );
  }

  // Slot availability per field, so a card can say "all booked" vs "2 open".
  const slots = (slotsRes.data as { field_id: string; status: string }[] | null) ?? [];
  const slotsByField = new Map<string, { total: number; open: number }>();
  for (const s of slots) {
    const entry = slotsByField.get(s.field_id) ?? { total: 0, open: 0 };
    entry.total += 1;
    if (s.status === "available") entry.open += 1;
    slotsByField.set(s.field_id, entry);
  }

  return operators.map((profile) => {
    const own = fields.filter((f) => f.operator_id === profile.id);
    const tally = own.reduce(
      (acc, f) => {
        const entry = slotsByField.get(f.id);
        return {
          open: acc.open + (entry?.open ?? 0),
          total: acc.total + (entry?.total ?? 0),
        };
      },
      { open: 0, total: 0 },
    );
    return {
    profile,
    fields: own,
    // profiles.rating is kept up to date by the operator_ratings roll-up
    // trigger, so we don't need to re-read every review row here.
    avgScore: profile.rating,
    reviewCount: profile.rating_count,
    openReports: openByOperator.get(profile.id) ?? 0,
    openSlots: tally.open,
    totalSlots: tally.total,
    };
  });
}

export interface AdminFieldRow extends Field {
  operator?: Profile | null;
  open_slots: number;
  total_slots: number;
  /** Gallery photos, cover first. Empty when nobody has uploaded any. */
  images: string[];
}

/** Every field with its operator and slot counts, for the admin Fields screen. */
export async function getAllFieldsForAdmin(): Promise<{
  fields: AdminFieldRow[];
  operators: Profile[];
}> {
  const supabase = await createClient();
  if (!supabase) return { fields: [], operators: [] };

  const [fieldsRes, operatorsRes, slotsRes, imagesRes] = await Promise.all([
    supabase
      .from("fields")
      .select("*, operator:profiles!fields_operator_id_fkey(*)")
      .order("sub_city", { ascending: true })
      .order("name", { ascending: true }),
    supabase
      .from("profiles")
      .select("*")
      .eq("role", "field_operator")
      .eq("operator_status", "approved")
      .order("full_name", { ascending: true }),
    supabase.from("field_slots").select("field_id, status"),
    supabase
      .from("field_images")
      .select("field_id, url, sort_order")
      .order("sort_order", { ascending: true }),
  ]);

  const fields =
    (fieldsRes.data as (Field & { operator: Profile | null })[] | null) ?? [];
  const slots = (slotsRes.data as { field_id: string; status: string }[] | null) ?? [];

  const totals = new Map<string, { total: number; open: number }>();
  for (const s of slots) {
    const entry = totals.get(s.field_id) ?? { total: 0, open: 0 };
    entry.total += 1;
    if (s.status === "available") entry.open += 1;
    totals.set(s.field_id, entry);
  }

  // Gallery photos, grouped per field. The field's own image_url is the
  // cover, so it leads and is never repeated in the gallery behind it.
  const imageRows =
    (imagesRes.data as { field_id: string; url: string }[] | null) ?? [];
  const galleryByField = new Map<string, string[]>();
  for (const row of imageRows) {
    const list = galleryByField.get(row.field_id) ?? [];
    list.push(row.url);
    galleryByField.set(row.field_id, list);
  }

  return {
    fields: fields.map((f) => {
      const gallery = galleryByField.get(f.id) ?? [];
      const images = f.image_url
        ? [f.image_url, ...gallery.filter((u) => u !== f.image_url)]
        : gallery;
      return {
        ...f,
        open_slots: totals.get(f.id)?.open ?? 0,
        total_slots: totals.get(f.id)?.total ?? 0,
        images,
      };
    }),
    operators: (operatorsRes.data as Profile[] | null) ?? [],
  };
}

/** Every dispute, newest first, with both sides resolved. */
export async function getReportsForAdmin(): Promise<ReportWithRelations[]> {
  const supabase = await createClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from("reports")
    .select(
      `*,
       reported_player:profiles!reports_reported_player_id_fkey(*),
       reported_operator:profiles!reports_reported_operator_id_fkey(*),
       reporter:profiles!reports_reported_by_fkey(*),
       group:groups(*),
       field:fields(*)`,
    )
    .order("created_at", { ascending: false });

  return (data as ReportWithRelations[] | null) ?? [];
}

// ===========================================================================
// One user, in full: the admin's profile view
// ===========================================================================

export interface AdminUserFieldComment {
  id: string;
  score: number;
  comment: string;
  created_at: string;
  field: { id: string; name: string } | null;
}

export interface AdminUserOperatorComment {
  id: string;
  score: number;
  comment: string;
  created_at: string;
  /** Set on comments the user WROTE (who they rated). */
  operator?: { id: string; full_name: string } | null;
  /** Set on comments the user RECEIVED (who rated them). */
  player?: { id: string; full_name: string } | null;
}

export interface AdminUserReportRow {
  id: string;
  reason: string;
  description: string;
  status: ReportStatus;
  created_at: string;
}

export interface AdminUserDetail {
  profile: Profile;
  /** Every story row still on file (live, highlighted, or expired). */
  stories: Story[];
  /** Field reviews they posted, these comments are public on field pages. */
  fieldComments: AdminUserFieldComment[];
  /** Operator reviews they posted (comments are admin-visible only). */
  operatorCommentsAuthored: AdminUserOperatorComment[];
  /** If they ARE an operator: what players have said about them. */
  operatorCommentsReceived: AdminUserOperatorComment[];
  /** Disputes filed against this user, newest first. */
  reportsAgainst: AdminUserReportRow[];
  /** Fields this user runs (operators only). */
  fieldsRun: Field[];
}

/**
 * Everything the admin sees on /dashboard/admin/users/[id]: the profile, their
 * stories, the comments they've written and received, and any disputes filed
 * against them. Stories are read with the service-role client when available:
 * their RLS is owner-scoped, and the admin policy in schema.sql only helps
 * once the schema has been re-applied, the fallback keeps the page whole
 * either way (every caller has already passed requireRole("admin")).
 */
export async function getAdminUserDetail(
  userId: string,
): Promise<AdminUserDetail | null> {
  // The id comes from the URL and is interpolated into a PostgREST or()
  // filter below, only a well-formed UUID gets anywhere near it.
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)) {
    return null;
  }

  const supabase = await createClient();
  if (!supabase) return null;

  const storiesClient = createAdminClient() ?? supabase;

  const [profileRes, storiesRes, fieldRes, opAuthoredRes, opReceivedRes, reportsRes, fieldsRes] =
    await Promise.all([
      supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
      storiesClient
        .from("stories")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false }),
      supabase
        .from("field_ratings")
        .select("id, score, comment, created_at, field:fields(id, name)")
        .eq("player_id", userId)
        .order("created_at", { ascending: false }),
      supabase
        .from("operator_ratings")
        .select(
          "id, score, comment, created_at, operator:profiles!operator_ratings_operator_id_fkey(id, full_name)",
        )
        .eq("player_id", userId)
        .order("created_at", { ascending: false }),
      supabase
        .from("operator_ratings")
        .select(
          "id, score, comment, created_at, player:profiles!operator_ratings_player_id_fkey(id, full_name)",
        )
        .eq("operator_id", userId)
        .order("created_at", { ascending: false }),
      supabase
        .from("reports")
        .select("id, reason, description, status, created_at")
        .or(`reported_player_id.eq.${userId},reported_operator_id.eq.${userId}`)
        .order("created_at", { ascending: false })
        .limit(20),
      supabase
        .from("fields")
        .select("*")
        .eq("operator_id", userId)
        .order("name", { ascending: true }),
    ]);

  const found = (profileRes.data as Profile | null) ?? null;
  const profile = found ? (await attachPrivate(supabase, await attachPhones(supabase, [found])))[0] : null;
  if (!profile) return null;

  return {
    profile,
    stories: (storiesRes.data as Story[] | null) ?? [],
    fieldComments: (fieldRes.data as unknown as AdminUserFieldComment[] | null) ?? [],
    operatorCommentsAuthored:
      (opAuthoredRes.data as unknown as AdminUserOperatorComment[] | null) ?? [],
    operatorCommentsReceived:
      (opReceivedRes.data as unknown as AdminUserOperatorComment[] | null) ?? [],
    reportsAgainst: (reportsRes.data as AdminUserReportRow[] | null) ?? [],
    fieldsRun: (fieldsRes.data as Field[] | null) ?? [],
  };
}

/** Groups + bookings for the admin overview tables. */
export async function getGroupsAndBookingsForAdmin(): Promise<{
  groups: GroupWithRelations[];
  bookings: BookingWithRelations[];
}> {
  const supabase = await createClient();
  if (!supabase) return { groups: [], bookings: [] };

  const [groupsRes, bookingsRes] = await Promise.all([
    supabase
      .from("groups")
      .select("*, field:fields(*)")
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("bookings")
      .select("*, field:fields(*), slot:field_slots(*), group:groups(*)")
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  return {
    groups: (groupsRes.data as GroupWithRelations[] | null) ?? [],
    bookings: (bookingsRes.data as BookingWithRelations[] | null) ?? [],
  };
}

// ===========================================================================
// One field operator, in full: their public profile
// ===========================================================================

export interface OperatorReview {
  id: string;
  score: number;
  comment: string;
  created_at: string;
  player: { id: string; full_name: string; avatar_url: string | null } | null;
}

/** A field they run, with how much of it is still bookable. */
export interface OperatorFieldRow extends Field {
  open_slots: number;
  total_slots: number;
}

export interface OperatorDetail {
  profile: Profile;
  fields: OperatorFieldRow[];
  /** Photos they have posted (stories, newest first). */
  posts: Story[];
  /** What players have said about them, newest first. */
  reviews: OperatorReview[];
  /** Pending disputes filed against them. */
  openReports: number;
  /** Their sign in email, read with the service role; null without the key. */
  email: string | null;
}

/**
 * Everything on /dashboard/admin/operators/[id]: the operator's profile, the
 * fields they run, the photos they have posted, and every review players have
 * left. Posts use the service-role client for the same reason the user
 * profile does, stories are owner-scoped under RLS, and the admin policy
 * only applies once schema.sql has been re-applied.
 *
 * Returns null for a non-operator id, so the route can 404 rather than
 * rendering an operator page for a plain player.
 */
export async function getOperatorDetail(
  operatorId: string,
): Promise<OperatorDetail | null> {
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      operatorId,
    )
  ) {
    return null;
  }

  const supabase = await createClient();
  if (!supabase) return null;

  const svc = createAdminClient();
  const postsClient = svc ?? supabase;

  const [profileRes, fieldsRes, postsRes, reviewsRes, reportsRes, slotsRes, emailRes] =
    await Promise.all([
      supabase.from("profiles").select("*").eq("id", operatorId).maybeSingle(),
      supabase
        .from("fields")
        .select("*")
        .eq("operator_id", operatorId)
        .order("name", { ascending: true }),
      postsClient
        .from("stories")
        .select("*")
        .eq("user_id", operatorId)
        .order("created_at", { ascending: false }),
      supabase
        .from("operator_ratings")
        .select(
          "id, score, comment, created_at, player:profiles!operator_ratings_player_id_fkey(id, full_name, avatar_url)",
        )
        .eq("operator_id", operatorId)
        .order("created_at", { ascending: false }),
      supabase
        .from("reports")
        .select("id, status")
        .eq("reported_operator_id", operatorId)
        .eq("status", "pending"),
      supabase.from("field_slots").select("field_id, status"),
      svc ? svc.auth.admin.getUserById(operatorId) : Promise.resolve(null),
    ]);

  const found = (profileRes.data as Profile | null) ?? null;
  const profile = found ? (await attachPrivate(supabase, await attachPhones(supabase, [found])))[0] : null;
  if (!profile || profile.role !== "field_operator") return null;

  const fields = (fieldsRes.data as Field[] | null) ?? [];
  const slots = (slotsRes.data as { field_id: string; status: string }[] | null) ?? [];
  const byField = new Map<string, { total: number; open: number }>();
  for (const s of slots) {
    const entry = byField.get(s.field_id) ?? { total: 0, open: 0 };
    entry.total += 1;
    if (s.status === "available") entry.open += 1;
    byField.set(s.field_id, entry);
  }

  return {
    profile,
    fields: fields.map((f) => ({
      ...f,
      open_slots: byField.get(f.id)?.open ?? 0,
      total_slots: byField.get(f.id)?.total ?? 0,
    })),
    posts: (postsRes.data as Story[] | null) ?? [],
    reviews: (reviewsRes.data as unknown as OperatorReview[] | null) ?? [],
    openReports: ((reportsRes.data as { id: string }[] | null) ?? []).length,
    email: emailRes?.data?.user?.email ?? null,
  };
}

/** How many fields have an operator, for the coverage card on Field operators. */
export interface FieldCoverage {
  operated: number;
  unassigned: number;
  /** Operated fields registered this calendar month, Addis Ababa time. */
  operatedThisMonth: number;
}

export async function getFieldCoverage(): Promise<FieldCoverage> {
  const supabase = await createClient();
  const { data } = (await supabase
    ?.from("fields")
    .select("operator_id, created_at")) ?? { data: null };
  const fields =
    (data as { operator_id: string | null; created_at: string }[] | null) ?? [];

  const month = todayKey().slice(0, 7);
  const operated = fields.filter((f) => f.operator_id);
  return {
    operated: operated.length,
    unassigned: fields.length - operated.length,
    operatedThisMonth: operated.filter(
      (f) => todayKey(new Date(f.created_at)).slice(0, 7) === month,
    ).length,
  };
}

/**
 * Sign in emails by user id. They live in auth.users, which only the service
 * role can read, so this is empty without the key.
 */
export async function getUserEmails(): Promise<Record<string, string>> {
  const { data } =
    (await createAdminClient()?.auth.admin.listUsers({ page: 1, perPage: 1000 })) ?? {};
  const emails: Record<string, string> = {};
  for (const user of data?.users ?? []) {
    if (user.email) emails[user.id] = user.email;
  }
  return emails;
}

export interface AuditEntry {
  id: number;
  at: string;
  actor_id: string | null;
  actor_name: string | null;
  actor_role: string | null;
  source: "app" | "server" | "system";
  table_name: string;
  row_id: string | null;
  action: "insert" | "update" | "delete";
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  /** The record's name now, or as it was when it was deleted. */
  target: string | null;
}

export interface AuditPage {
  entries: AuditEntry[];
  /** The id to pass as `before` for the next page, when there is one. */
  next: number | null;
  /** audit_log is missing: supabase/migration-audit-log.sql has not run. */
  needsMigration: boolean;
}

const AUDIT_PAGE_SIZE = 50;

// An update stores only the columns that changed, so the record's name comes
// from the table itself for these.
const AUDIT_NAME_COLUMN: Record<string, string> = {
  fields: "name",
  groups: "title",
  profiles: "full_name",
};

/** The audit log, newest first, 50 entries a page. */
export async function getAuditLog(opts: {
  table?: string;
  actor?: string;
  before?: number;
}): Promise<AuditPage> {
  const supabase = await createClient();
  if (!supabase) return { entries: [], next: null, needsMigration: false };

  let query = supabase
    .from("audit_log")
    .select("*")
    .order("id", { ascending: false })
    .limit(AUDIT_PAGE_SIZE + 1);
  if (opts.table) query = query.eq("table_name", opts.table);
  if (opts.actor) query = query.eq("actor_id", opts.actor);
  if (opts.before) query = query.lt("id", opts.before);

  const { data, error } = await query;
  if (error) {
    const missing = error.code === "42P01" || error.code === "PGRST205";
    return { entries: [], next: null, needsMigration: missing };
  }

  const rows = (data ?? []) as Omit<AuditEntry, "target">[];
  const page = rows.slice(0, AUDIT_PAGE_SIZE);

  const names = new Map<string, string>();
  await Promise.all(
    Object.entries(AUDIT_NAME_COLUMN).map(async ([table, column]) => {
      const ids = [
        ...new Set(
          page.filter((r) => r.table_name === table && r.row_id).map((r) => r.row_id!),
        ),
      ];
      if (ids.length === 0) return;
      const { data: found } = await supabase.from(table).select(`id, ${column}`).in("id", ids);
      for (const row of (found ?? []) as unknown as Record<string, string>[]) {
        names.set(`${table}:${row.id}`, row[column]);
      }
    }),
  );

  const entries = page.map((r) => {
    const data = { ...r.old_data, ...r.new_data };
    const column = AUDIT_NAME_COLUMN[r.table_name];
    const target =
      names.get(`${r.table_name}:${r.row_id}`) ??
      (column ? (data[column] as string | undefined) : undefined) ??
      (data.reference as string | undefined) ??
      null;
    return { ...r, target };
  });

  return {
    entries,
    next: rows.length > AUDIT_PAGE_SIZE ? page[page.length - 1].id : null,
    needsMigration: false,
  };
}
