import "server-only";

import { createClient } from "@/lib/supabase/server";
import { todayInAddis } from "@/lib/fields/availability";
import type { GroupDue, GroupWithRelations } from "@/types/database";

/**
 * Everything the player console's numbers are made of - matches, groups,
 * fields, attendance, money - computed from the player's own rows. Every
 * query runs through the player's session, so RLS keeps it to their data.
 */

export interface MatchRow {
  /** The group's id (a match IS a group playing its slot). */
  id: string;
  title: string;
  fieldId: string;
  fieldName: string;
  subCity: string;
  /** yyyy-mm-dd, Addis time. */
  date: string;
  start: string;
  end: string;
  price: number;
  status: "upcoming" | "attended" | "removed";
}

export interface PlayerStats {
  matchesPlayed: number;
  upcoming: MatchRow[];
  /** Every match, newest first: played, upcoming, and removed-from. */
  history: MatchRow[];
  groupsJoined: number;
  fieldsVisited: number;
  /** 0-100, from team-mates' attendance scores; 100 until someone rates you. */
  attendancePct: number;
  totalSpent: number;
  duesOwed: number;
  unpaidCount: number;
  /** Paid dues per week, oldest -> newest (8 buckets). */
  spendWeek: number[];
  /** Paid dues per month, oldest -> newest (8 buckets). */
  spendAll: number[];
  /** Matches played per week, oldest -> newest (8 buckets). */
  activity: number[];
  groupsCreated: number;
  /** Days of clean record (no removal, nothing unpaid), capped at 30. */
  perfectStreakDays: number;
  /** Sub-city of the most recent match, if any. */
  location: string | null;
  /** Things waiting on the player: pending applications + unpaid dues. */
  notifCount: number;
}

const BUCKETS = 8;

export const EMPTY_PLAYER_STATS: PlayerStats = {
  matchesPlayed: 0,
  upcoming: [],
  history: [],
  groupsJoined: 0,
  fieldsVisited: 0,
  attendancePct: 100,
  totalSpent: 0,
  duesOwed: 0,
  unpaidCount: 0,
  spendWeek: Array(BUCKETS).fill(0),
  spendAll: Array(BUCKETS).fill(0),
  activity: Array(BUCKETS).fill(0),
  groupsCreated: 0,
  perfectStreakDays: 0,
  location: null,
  notifCount: 0,
};

type MemberRow = {
  status: "active" | "removed";
  removed_at: string | null;
  joined_at: string;
  group: GroupWithRelations | null;
};

const DAY_MS = 86_400_000;
/** yyyy-mm-dd -> a Date pinned to noon UTC, so day maths never slips a day. */
const dayDate = (iso: string) => new Date(`${iso}T12:00:00Z`);

export async function getPlayerStats(
  userId: string,
  memberSinceIso: string,
): Promise<PlayerStats> {
  const supabase = await createClient();
  if (!supabase) return EMPTY_PLAYER_STATS;

  const [membersRes, duesRes, ratingsRes, createdRes, appsRes] = await Promise.all([
    supabase
      .from("group_members")
      .select("status, removed_at, joined_at, group:groups(*, field:fields(*), slot:field_slots(*))")
      .eq("player_id", userId),
    supabase.from("group_dues").select("*").eq("player_id", userId),
    supabase.from("ratings").select("attendance_score").eq("rated_player_id", userId),
    supabase
      .from("groups")
      .select("id", { count: "exact", head: true })
      .eq("created_by", userId),
    supabase
      .from("group_applications")
      .select("id", { count: "exact", head: true })
      .eq("player_id", userId)
      .eq("status", "pending"),
  ]);

  const members = (membersRes.data as MemberRow[] | null) ?? [];
  const dues = (duesRes.data as GroupDue[] | null) ?? [];
  const ratings = (ratingsRes.data as { attendance_score: number }[] | null) ?? [];

  const todayIso = todayInAddis();
  const today = dayDate(todayIso);

  // --- Matches -------------------------------------------------------------
  const history: MatchRow[] = [];
  for (const m of members) {
    const g = m.group;
    if (!g?.slot || !g.field) continue;
    const past = g.slot.date < todayIso;
    const status: MatchRow["status"] =
      m.status === "removed" ? "removed" : past ? "attended" : "upcoming";
    // A cancelled group never happened; a future one only counts if it's live.
    if (g.status === "cancelled") continue;
    if (status === "upcoming" && g.status !== "open" && g.status !== "full") continue;
    history.push({
      id: g.id,
      title: g.title,
      fieldId: g.field.id,
      fieldName: g.field.name,
      subCity: g.field.sub_city,
      date: g.slot.date,
      start: g.slot.start_time,
      end: g.slot.end_time,
      price: g.price_per_player,
      status,
    });
  }
  history.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

  const played = history.filter((h) => h.status === "attended");
  const upcoming = history
    .filter((h) => h.status === "upcoming")
    .sort((a, b) => (a.date < b.date ? -1 : 1));

  // --- Buckets: 8 weeks / 8 months, index 7 = now ---------------------------
  const weekIndex = (iso: string) => {
    const daysAgo = Math.floor((today.getTime() - dayDate(iso).getTime()) / DAY_MS);
    if (daysAgo < 0) return -1;
    return BUCKETS - 1 - Math.floor(daysAgo / 7);
  };
  const monthIndex = (iso: string) => {
    const [y, m] = iso.split("-").map(Number);
    const [ty, tm] = todayIso.split("-").map(Number);
    return BUCKETS - 1 - ((ty - y) * 12 + (tm - m));
  };

  const activity = Array(BUCKETS).fill(0) as number[];
  for (const h of played) {
    const i = weekIndex(h.date);
    if (i >= 0 && i < BUCKETS) activity[i] += 1;
  }

  const spendWeek = Array(BUCKETS).fill(0) as number[];
  const spendAll = Array(BUCKETS).fill(0) as number[];
  let totalSpent = 0;
  let duesOwed = 0;
  let unpaidCount = 0;
  let lastUnpaidAt: string | null = null;
  for (const d of dues) {
    if (d.status === "paid") {
      totalSpent += Number(d.amount);
      const paidIso = (d.marked_at ?? d.created_at).slice(0, 10);
      const wi = weekIndex(paidIso);
      if (wi >= 0 && wi < BUCKETS) spendWeek[wi] += Number(d.amount);
      const mi = monthIndex(d.period_month.slice(0, 10));
      if (mi >= 0 && mi < BUCKETS) spendAll[mi] += Number(d.amount);
    } else if (d.status === "unpaid") {
      duesOwed += Number(d.amount);
      unpaidCount += 1;
      if (!lastUnpaidAt || d.created_at > lastUnpaidAt) lastUnpaidAt = d.created_at;
    }
  }

  // --- Clean-record streak -------------------------------------------------
  const lastRemoval = members
    .filter((m) => m.status === "removed" && m.removed_at)
    .map((m) => m.removed_at as string)
    .sort()
    .pop();
  const streakFrom = [memberSinceIso, lastUnpaidAt, lastRemoval]
    .filter((x): x is string => !!x)
    .map((x) => new Date(x).getTime())
    .reduce((a, b) => Math.max(a, b), 0);
  const perfectStreakDays = Math.min(
    30,
    Math.max(0, Math.floor((Date.now() - streakFrom) / DAY_MS)),
  );

  const attendancePct = ratings.length
    ? Math.round(
        (ratings.reduce((s, r) => s + r.attendance_score, 0) / (ratings.length * 5)) * 100,
      )
    : 100;

  return {
    matchesPlayed: played.length,
    upcoming,
    history,
    groupsJoined: new Set(
      members.filter((m) => m.status === "active" && m.group).map((m) => m.group!.id),
    ).size,
    fieldsVisited: new Set(played.map((h) => h.fieldId)).size,
    attendancePct,
    totalSpent,
    duesOwed,
    unpaidCount,
    spendWeek,
    spendAll,
    activity,
    groupsCreated: createdRes.count ?? 0,
    perfectStreakDays,
    location: history[0]?.subCity ?? null,
    notifCount: (appsRes.count ?? 0) + unpaidCount,
  };
}
