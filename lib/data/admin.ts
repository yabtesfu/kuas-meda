import "server-only";

import { createClient } from "@/lib/supabase/server";
import type {
  BookingWithRelations,
  Field,
  FieldStatus,
  GroupWithRelations,
  Profile,
  ReportWithRelations,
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

export interface AdminOverview {
  stats: AdminStats;
  recentUsers: Profile[];
  recentReports: ReportWithRelations[];
  fieldsBySubCity: {
    sub_city: string;
    total: number;
    available: number;
    unassigned: number;
  }[];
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
    fieldsBySubCity: [],
  };

  const supabase = await createClient();
  if (!supabase) return empty;

  const [profilesRes, fieldsRes, groupsRes, bookingsRes, reportsRes] =
    await Promise.all([
      supabase.from("profiles").select("*").order("created_at", { ascending: false }),
      supabase.from("fields").select("*").order("created_at", { ascending: false }),
      supabase.from("groups").select("id, status"),
      supabase.from("bookings").select("id"),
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
    ]);

  const profiles = (profilesRes.data as Profile[] | null) ?? [];
  const fields = (fieldsRes.data as Field[] | null) ?? [];
  const groups = (groupsRes.data as { id: string; status: string }[] | null) ?? [];
  const bookings = (bookingsRes.data as { id: string }[] | null) ?? [];
  const reports = (reportsRes.data as ReportWithRelations[] | null) ?? [];

  const bySubCity = new Map<
    string,
    { total: number; available: number; unassigned: number }
  >();
  for (const f of fields) {
    const entry =
      bySubCity.get(f.sub_city) ?? { total: 0, available: 0, unassigned: 0 };
    entry.total += 1;
    if (f.status === "available") entry.available += 1;
    if (!f.operator_id) entry.unassigned += 1;
    bySubCity.set(f.sub_city, entry);
  }

  return {
    stats: {
      users: profiles.length,
      players: profiles.filter((p) => p.role === "player").length,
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
    // The admin appears in their own list too, flagged "This is you" client-side.
    recentUsers: profiles.slice(0, 8),
    recentReports: reports.filter((r) => r.status === "pending").slice(0, 5),
    fieldsBySubCity: [...bySubCity.entries()]
      .map(([sub_city, v]) => ({ sub_city, ...v }))
      .sort((a, b) => b.total - a.total),
  };
}

/** Every user on the platform, for the Users screen. */
export async function getAllProfiles(): Promise<Profile[]> {
  const supabase = await createClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from("profiles")
    .select("*")
    .order("created_at", { ascending: false });

  return (data as Profile[] | null) ?? [];
}

export interface OperatorRow {
  profile: Profile;
  fields: Field[];
  /** Average score players have given this operator, and how many gave one. */
  avgScore: number;
  reviewCount: number;
  /** Pending disputes filed against them. */
  openReports: number;
}

/**
 * Field operators with the fields they run, their review score, and any open
 * complaints — everything the admin needs to decide whether to investigate.
 */
export async function getOperatorsWithFields(): Promise<OperatorRow[]> {
  const supabase = await createClient();
  if (!supabase) return [];

  const [profilesRes, fieldsRes, reportsRes] = await Promise.all([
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
  ]);

  const operators = (profilesRes.data as Profile[] | null) ?? [];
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

  return operators.map((profile) => ({
    profile,
    fields: fields.filter((f) => f.operator_id === profile.id),
    // profiles.rating is kept up to date by the operator_ratings roll-up
    // trigger, so we don't need to re-read every review row here.
    avgScore: profile.rating,
    reviewCount: profile.rating_count,
    openReports: openByOperator.get(profile.id) ?? 0,
  }));
}

export interface AdminFieldRow extends Field {
  operator?: Profile | null;
  open_slots: number;
  total_slots: number;
}

/** Every field with its operator and slot counts, for the admin Fields screen. */
export async function getAllFieldsForAdmin(): Promise<{
  fields: AdminFieldRow[];
  operators: Profile[];
}> {
  const supabase = await createClient();
  if (!supabase) return { fields: [], operators: [] };

  const [fieldsRes, operatorsRes, slotsRes] = await Promise.all([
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

  return {
    fields: fields.map((f) => ({
      ...f,
      open_slots: totals.get(f.id)?.open ?? 0,
      total_slots: totals.get(f.id)?.total ?? 0,
    })),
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
