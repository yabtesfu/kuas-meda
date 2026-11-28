import "server-only";

import { createClient } from "@/lib/supabase/server";
import { todayInAddis } from "@/lib/fields/availability";
import { getUnreadMessageCount } from "@/lib/data/messages";
import type { GroupDue, GroupRole, GroupStatus, GroupWithRelations } from "@/types/database";

/**
 * Everything the player console's numbers are made of - matches, groups,
 * fields, attendance, money - computed from the player's own rows. Every
 * query runs through the player's session, so RLS keeps it to their data.
 */

export interface MatchRow {
  /** The match's id. */
  id: string;
  /** The group that played it, for links to the group page. */
  groupId: string;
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

/** One line of the dues ledger, with its group named. */
export interface DueRow {
  id: string;
  groupId: string;
  groupTitle: string;
  /** yyyy-mm-01 */
  period: string;
  amount: number;
  status: GroupDue["status"];
  /** yyyy-mm-dd: the day it was marked, else the day it was raised. */
  date: string;
}

/** One money line in the player's own history: a month's dues or a field booking. */
export interface TransactionRow {
  id: string;
  kind: "dues" | "booking";
  /** The group for dues, the field for a booking. */
  title: string;
  /** yyyy-mm-01 for dues, the slot's yyyy-mm-dd for a booking. */
  period: string;
  /** HH:MM for a booking, null for dues. */
  time: string | null;
  amount: number;
  status: "paid" | "unpaid" | "partially_paid" | "waived" | "cancelled" | "refunded";
  /** yyyy-mm-dd the line is sorted by: when it was marked or made. */
  date: string;
}

/** A group the player is active in. */
export interface MembershipRow {
  groupId: string;
  title: string;
  players: number;
  maxPlayers: number;
  fieldId: string;
  fieldName: string;
  subCity: string;
  captain: boolean;
  status: GroupStatus;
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
  /** Matches played per week over the season chart's window, oldest first. */
  seasonMatches: number[];
  /** Birr settled per week over the same window, oldest first. */
  seasonSpend: number[];
  /** Share of dues settled rather than outstanding. 100 when none were owed. */
  paymentsPct: number;
  groupsCreated: number;
  /** Days of clean record (no removal, nothing unpaid), capped at 30. */
  perfectStreakDays: number;
  /** Sub-city of the most recent match, if any. */
  location: string | null;
  /** Things waiting on the player: unread notifications, pending applications, unpaid dues. */
  notifCount: number;
  /** Friend requests waiting on the player. */
  friendRequests: number;
  /** Accepted friendships. */
  friendCount: number;
  /** Every due, newest first. */
  dues: DueRow[];
  /** Dues and bookings together, newest first: what the player paid and owes. */
  transactions: TransactionRow[];
  /** Groups the player is active in, most recently joined first. */
  memberships: MembershipRow[];
  /** First photo of each field on the player's record, by field id. */
  fieldCovers: Record<string, string>;
  /** Applications that were accepted. */
  acceptedApplications: number;
  /** Team-mate ratings that scored behavior 4 or 5. */
  positiveRatings: number;
}

const BUCKETS = 8;
/** Weeks on the overview's season chart. */
export const SEASON_WEEKS = 12;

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
  seasonMatches: Array(SEASON_WEEKS).fill(0),
  seasonSpend: Array(SEASON_WEEKS).fill(0),
  paymentsPct: 100,
  groupsCreated: 0,
  perfectStreakDays: 0,
  location: null,
  notifCount: 0,
  friendRequests: 0,
  friendCount: 0,
  dues: [],
  transactions: [],
  memberships: [],
  fieldCovers: {},
  acceptedApplications: 0,
  positiveRatings: 0,
};

type MatchQueryRow = {
  id: string;
  status: "scheduled" | "played";
  group_id: string;
  slot: { date: string; start_time: string; end_time: string } | null;
  group: {
    title: string;
    status: GroupStatus;
    price_per_player: number;
    field: { id: string; name: string; sub_city: string } | null;
  } | null;
  responses: { player_id: string; response: "in" | "out" }[] | null;
};

type MemberRow = {
  status: "active" | "removed";
  removed_at: string | null;
  joined_at: string;
  role_in_group: GroupRole;
  group: GroupWithRelations | null;
};

type DueWithGroup = GroupDue & { group: { title: string } | null };

const DAY_MS = 86_400_000;
/** yyyy-mm-dd -> a Date pinned to noon UTC, so day maths never slips a day. */
const dayDate = (iso: string) => new Date(`${iso}T12:00:00Z`);

export async function getPlayerStats(
  userId: string,
  memberSinceIso: string,
): Promise<PlayerStats> {
  const supabase = await createClient();
  if (!supabase) return EMPTY_PLAYER_STATS;

  const [membersRes, duesRes, ratingsRes, createdRes, appsRes, acceptedRes, notifRes, friendsRes, matchesRes, bookingsRes] = await Promise.all([
    supabase
      .from("group_members")
      .select(
        "status, removed_at, joined_at, role_in_group, group:groups(*, field:fields(*))",
      )
      .eq("player_id", userId),
    supabase.from("group_dues").select("*, group:groups(title)").eq("player_id", userId),
    supabase
      .from("ratings")
      .select("attendance_score, behavior_score")
      .eq("rated_player_id", userId),
    supabase
      .from("groups")
      .select("id", { count: "exact", head: true })
      .eq("created_by", userId),
    supabase
      .from("group_applications")
      .select("id", { count: "exact", head: true })
      .eq("player_id", userId)
      .eq("status", "pending"),
    supabase
      .from("group_applications")
      .select("id", { count: "exact", head: true })
      .eq("player_id", userId)
      .eq("status", "accepted"),
    supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .is("read_at", null),
    supabase.from("friendships").select("requester_id, addressee_id, status"),
    supabase
      .from("group_matches")
      .select(
        "id, status, group_id, slot:field_slots(date, start_time, end_time), group:groups(title, status, price_per_player, field:fields(id, name, sub_city)), responses:match_responses(player_id, response)",
      )
      .in("status", ["scheduled", "played"]),
    supabase
      .from("bookings")
      .select("id, status, payment_status, created_at, field:fields(name), slot:field_slots(date, start_time, price)")
      .eq("booked_by", userId),
  ]);

  const members = (membersRes.data as MemberRow[] | null) ?? [];
  const friendships = (friendsRes.data as { requester_id: string; addressee_id: string; status: string }[] | null) ?? [];
  const dues = (duesRes.data as DueWithGroup[] | null) ?? [];
  const ratings =
    (ratingsRes.data as { attendance_score: number; behavior_score: number | null }[] | null) ??
    [];

  const todayIso = todayInAddis();
  const today = dayDate(todayIso);

  // --- Matches -------------------------------------------------------------
  // A played match counts when the player answered In; a scheduled one shows
  // while they are an active member of its group.
  const activeGroups = new Set(members.filter((m) => m.status === "active").map((m) => m.group?.id));
  const history: MatchRow[] = [];
  for (const gm of (matchesRes.data as MatchQueryRow[] | null) ?? []) {
    const g = gm.group;
    if (!gm.slot || !g?.field) continue;
    const answeredIn = gm.responses?.some((r) => r.player_id === userId && r.response === "in");
    const status: MatchRow["status"] | null =
      gm.status === "played" && answeredIn
        ? "attended"
        : gm.status === "scheduled" && activeGroups.has(gm.group_id) && g.status !== "deleted"
          ? "upcoming"
          : null;
    if (!status) continue;
    history.push({
      id: gm.id,
      groupId: gm.group_id,
      title: g.title,
      fieldId: g.field.id,
      fieldName: g.field.name,
      subCity: g.field.sub_city,
      date: gm.slot.date,
      start: gm.slot.start_time,
      end: gm.slot.end_time,
      price: g.price_per_player,
      status,
    });
  }
  history.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

  const played = history.filter((h) => h.status === "attended");
  const upcoming = history
    .filter((h) => h.status === "upcoming")
    .sort((a, b) => (a.date < b.date ? -1 : 1));

  // --- Groups the player is in, newest first --------------------------------
  const memberships: MembershipRow[] = members
    .filter((m) => m.status === "active" && m.group?.field && m.group.status !== "cancelled" && m.group.status !== "deleted")
    .sort((a, b) => (a.joined_at < b.joined_at ? 1 : -1))
    .map((m) => {
      const g = m.group!;
      return {
        groupId: g.id,
        title: g.title,
        players: g.current_players,
        maxPlayers: g.max_players,
        fieldId: g.field!.id,
        fieldName: g.field!.name,
        subCity: g.field!.sub_city,
        captain: m.role_in_group === "captain",
        status: g.status,
      };
    });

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

  // The overview's season chart runs a longer window than the 8 week cards,
  // and plots matches and money on the same 12 buckets so the two lines line up.
  const seasonIndex = (iso: string) => {
    const daysAgo = Math.floor((today.getTime() - dayDate(iso).getTime()) / DAY_MS);
    if (daysAgo < 0) return -1;
    return SEASON_WEEKS - 1 - Math.floor(daysAgo / 7);
  };
  const seasonMatches = Array(SEASON_WEEKS).fill(0) as number[];
  const seasonSpend = Array(SEASON_WEEKS).fill(0) as number[];
  for (const h of played) {
    const i = seasonIndex(h.date);
    if (i >= 0 && i < SEASON_WEEKS) seasonMatches[i] += 1;
  }

  const spendWeek = Array(BUCKETS).fill(0) as number[];
  const spendAll = Array(BUCKETS).fill(0) as number[];
  let totalSpent = 0;
  let duesOwed = 0;
  let unpaidCount = 0;
  let paidCount = 0;
  let lastUnpaidAt: string | null = null;
  const dueRows: DueRow[] = [];
  for (const d of dues) {
    dueRows.push({
      id: d.id,
      groupId: d.group_id,
      groupTitle: d.group?.title ?? "",
      period: d.period_month.slice(0, 10),
      amount: Number(d.amount),
      status: d.status,
      date: (d.marked_at ?? d.created_at).slice(0, 10),
    });
    if (d.status === "paid") {
      totalSpent += Number(d.amount);
      const paidIso = (d.marked_at ?? d.created_at).slice(0, 10);
      const wi = weekIndex(paidIso);
      if (wi >= 0 && wi < BUCKETS) spendWeek[wi] += Number(d.amount);
      const si = seasonIndex(paidIso);
      if (si >= 0 && si < SEASON_WEEKS) seasonSpend[si] += Number(d.amount);
      paidCount += 1;
      const mi = monthIndex(d.period_month.slice(0, 10));
      if (mi >= 0 && mi < BUCKETS) spendAll[mi] += Number(d.amount);
    } else if (d.status === "unpaid") {
      duesOwed += Number(d.amount);
      unpaidCount += 1;
      if (!lastUnpaidAt || d.created_at > lastUnpaidAt) lastUnpaidAt = d.created_at;
    }
  }
  dueRows.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

  // Field bookings the player made, priced at their slot. Read under RLS:
  // only the booker, the group's owner, the field's operator and admins.
  type BookingLine = {
    id: string;
    status: string;
    payment_status: "unpaid" | "partially_paid" | "paid" | "refunded";
    created_at: string;
    field: { name: string } | null;
    slot: { date: string; start_time: string; price: number } | null;
  };
  const bookingLines = (bookingsRes.data as unknown as BookingLine[] | null) ?? [];
  const transactions: TransactionRow[] = [
    ...dueRows.map((d) => ({
      id: `due-${d.id}`,
      kind: "dues" as const,
      title: d.groupTitle,
      period: d.period,
      time: null,
      amount: d.amount,
      status: d.status,
      date: d.date,
    })),
    ...bookingLines.map((b) => ({
      id: `booking-${b.id}`,
      kind: "booking" as const,
      title: b.field?.name ?? "",
      period: b.slot?.date ?? b.created_at.slice(0, 10),
      time: b.slot?.start_time?.slice(0, 5) ?? null,
      amount: Number(b.slot?.price ?? 0),
      status: b.payment_status === "refunded" ? ("refunded" as const) : b.status === "cancelled" ? ("cancelled" as const) : b.payment_status,
      date: b.created_at.slice(0, 10),
    })),
  ].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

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

  // --- One photo per field on the record ------------------------------------
  const fieldIds = [...new Set(history.map((h) => h.fieldId))];
  const fieldCovers: Record<string, string> = {};
  if (fieldIds.length) {
    const { data } = await supabase
      .from("field_images")
      .select("field_id, url, sort_order")
      .in("field_id", fieldIds)
      .order("sort_order");
    for (const img of (data as { field_id: string; url: string }[] | null) ?? []) {
      if (!fieldCovers[img.field_id]) fieldCovers[img.field_id] = img.url;
    }
  }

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
    seasonMatches,
    seasonSpend,
    paymentsPct: paidCount + unpaidCount === 0
      ? 100
      : Math.round((paidCount / (paidCount + unpaidCount)) * 100),
    groupsCreated: createdRes.count ?? 0,
    perfectStreakDays,
    location: history[0]?.subCity ?? null,
    notifCount: (notifRes.count ?? 0) + (appsRes.count ?? 0) + unpaidCount,
    friendRequests: friendships.filter((f) => f.status === "pending" && f.addressee_id === userId).length,
    friendCount: friendships.filter((f) => f.status === "accepted").length,
    dues: dueRows,
    transactions,
    memberships,
    fieldCovers,
    acceptedApplications: acceptedRes.count ?? 0,
    positiveRatings: ratings.filter((r) => (r.behavior_score ?? 0) >= 4).length,
  };
}

/** The one open group the overview puts forward as worth joining. */
export interface FeaturedGroup {
  id: string;
  title: string;
  fieldName: string;
  subCity: string;
  players: number;
  maxPlayers: number;
  date: string;
  start: string;
  end: string;
  price: number;
}

/**
 * Picks the group to show in the overview's featured card: open, playing on a
 * day that has not passed, still short of its cap, and one the player has not
 * already joined or applied to. Soonest kick off wins, and among same day
 * groups the one with the most room, so the card never points at a slot that
 * fills before the player clicks it.
 */
export async function getFeaturedGroup(userId: string): Promise<FeaturedGroup | null> {
  const supabase = await createClient();
  if (!supabase) return null;

  const todayIso = todayInAddis();
  const [groupsRes, mineRes, appliedRes] = await Promise.all([
    supabase
      .from("groups")
      .select("*, field:fields(*), slot:field_slots(*)")
      .eq("status", "open"),
    supabase.from("group_members").select("group_id").eq("player_id", userId),
    supabase.from("group_applications").select("group_id").eq("player_id", userId),
  ]);

  const taken = new Set<string>([
    ...((mineRes.data as { group_id: string }[] | null) ?? []).map((r) => r.group_id),
    ...((appliedRes.data as { group_id: string }[] | null) ?? []).map((r) => r.group_id),
  ]);

  const open = ((groupsRes.data as GroupWithRelations[] | null) ?? [])
    .filter((g) => g.field && g.slot && !taken.has(g.id))
    .filter((g) => g.slot!.date >= todayIso)
    .filter((g) => g.current_players < g.max_players)
    .sort((a, b) => {
      const byDate = a.slot!.date.localeCompare(b.slot!.date);
      if (byDate !== 0) return byDate;
      const roomA = a.max_players - a.current_players;
      const roomB = b.max_players - b.current_players;
      if (roomA !== roomB) return roomB - roomA;
      return a.slot!.start_time.localeCompare(b.slot!.start_time);
    });

  const g = open[0];
  if (!g) return null;
  return {
    id: g.id,
    title: g.title,
    fieldName: g.field!.name,
    subCity: g.field!.sub_city,
    players: g.current_players,
    maxPlayers: g.max_players,
    date: g.slot!.date,
    start: g.slot!.start_time,
    end: g.slot!.end_time,
    price: g.price_per_player,
  };
}

/** Just the two numbers the console chrome shows: the dues pill and the bell. */
export interface ConsoleCounts {
  duesOwed: number;
  /** Everything waiting on the player: unread notifications, applications pending, dues, unread messages. */
  notifCount: number;
  pendingApplications: number;
  unreadMessages: number;
  /** Friend requests waiting on the player; badges the Friends door. */
  friendRequests: number;
}

/**
 * The dues total and the bell count on their own.
 *
 * Pages that only need to wear the console chrome (browsing fields, finding
 * groups, a group's squad) use this instead of getPlayerStats, which runs five
 * queries to build numbers those pages never read.
 */
export async function getConsoleCounts(userId: string): Promise<ConsoleCounts> {
  const supabase = await createClient();
  if (!supabase) return { duesOwed: 0, notifCount: 0, pendingApplications: 0, unreadMessages: 0, friendRequests: 0 };

  const [duesRes, appsRes, notifRes, unreadMessages, requestsRes] = await Promise.all([
    supabase.from("group_dues").select("amount").eq("player_id", userId).eq("status", "unpaid"),
    supabase
      .from("group_applications")
      .select("id", { count: "exact", head: true })
      .eq("player_id", userId)
      .eq("status", "pending"),
    supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .is("read_at", null),
    getUnreadMessageCount(userId),
    supabase
      .from("friendships")
      .select("id", { count: "exact", head: true })
      .eq("addressee_id", userId)
      .eq("status", "pending"),
  ]);

  const unpaid = (duesRes.data as { amount: number }[] | null) ?? [];
  return {
    duesOwed: unpaid.reduce((sum, d) => sum + Number(d.amount), 0),
    notifCount: (notifRes.count ?? 0) + (appsRes.count ?? 0) + unpaid.length + unreadMessages,
    pendingApplications: appsRes.count ?? 0,
    unreadMessages,
    friendRequests: requestsRes.count ?? 0,
  };
}
