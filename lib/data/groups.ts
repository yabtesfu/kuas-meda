import "server-only";

import { getPhones } from "@/lib/data/contacts";
import { createClient } from "@/lib/supabase/server";
import { recentMonthKeys } from "@/lib/utils";
import type {
  ApplicationWithRelations,
  Field,
  Group,
  GroupApplication,
  GroupDue,
  GroupInvite,
  GroupMatch,
  GroupMember,
  GroupWithRelations,
  Profile,
  Rating,
} from "@/types/database";

/** A group as Explore and My group show it: with its next booked match. */
export interface ExploreGroup extends GroupWithRelations {
  next_match: GroupMatch | null;
}

export type GroupViewerRole = "captain" | "admin" | "player" | null;

/** Everything the group page shows, cut to what this viewer may see. */
export interface GroupPage {
  group: GroupWithRelations;
  members: (GroupMember & { player?: Profile })[];
  role: GroupViewerRole;
  upcoming: GroupMatch[];
  played: GroupMatch[];
  /** Cancelled matches, so their call up cards can say so. */
  cancelled: GroupMatch[];
  applications: (GroupApplication & { player?: Profile })[];
  invites: GroupInvite[];
  conversationId: string | null;
  pinnedMessageId: string | null;
  /** Members' phones the viewer may read (the database decides: owner, admins, friends). */
  phones: Record<string, string>;
  /** migration-lasting-groups has not run on this database yet. */
  needsMigration: boolean;
}

const missingTable = (code?: string) => code === "PGRST205" || code === "42P01";

/** Older rows say open; the lasting group says recruiting. */
function normalize<T extends Group>(g: T): T {
  return g.status === "open" ? { ...g, status: "recruiting" } : g;
}

const MATCH_SELECT = "*, slot:field_slots(*, field:fields(*)), booking:bookings(id, status), responses:match_responses(*)";

/** Scheduled matches for these groups, soonest first, keyed by group. */
async function nextMatches(
  supabase: NonNullable<Awaited<ReturnType<typeof createClient>>>,
  groupIds: string[],
): Promise<{ byGroup: Map<string, GroupMatch>; needsMigration: boolean }> {
  const byGroup = new Map<string, GroupMatch>();
  if (groupIds.length === 0) return { byGroup, needsMigration: false };
  const { data, error } = await supabase
    .from("group_matches")
    .select(MATCH_SELECT)
    .in("group_id", groupIds)
    .eq("status", "scheduled");
  const rows = ((data as (GroupMatch & { slot: GroupMatch["slot"] & { field?: Field } })[] | null) ?? [])
    .map((m) => ({ ...m, field: m.slot?.field ?? null }))
    .sort((a, b) => slotKey(a).localeCompare(slotKey(b)));
  for (const m of rows) if (!byGroup.has(m.group_id)) byGroup.set(m.group_id, m);
  return { byGroup, needsMigration: missingTable(error?.code) };
}

/** The next match's slot also rides as `slot`, which the cards and filters read. */
const withNext = (g: GroupWithRelations, m: GroupMatch | null): ExploreGroup => ({
  ...g,
  next_match: m,
  slot: m?.slot ?? undefined,
});

const slotKey = (m: GroupMatch) => `${m.slot?.date ?? "9999"}T${m.slot?.start_time ?? ""}`;

/**
 * Groups taking applications, for Explore: field, owner and members, plus the
 * next match each has booked.
 */
export async function getExploreGroups(): Promise<ExploreGroup[]> {
  const supabase = await createClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from("groups")
    .select(
      "*, field:fields(*), organizer:profiles!groups_created_by_fkey(id, full_name, username, avatar_url, reliability_score), members:group_members(id, status, role_in_group, player:profiles!group_members_player_id_fkey(id, full_name, username, avatar_url))",
    )
    .in("status", ["recruiting", "open"])
    .order("created_at", { ascending: false });
  const groups = ((data as GroupWithRelations[] | null) ?? []).map(normalize);
  const { byGroup } = await nextMatches(supabase, groups.map((g) => g.id));
  return groups.map((g) => withNext(g, byGroup.get(g.id) ?? null));
}

/** The player's one active group, or null. */
export async function getMyGroup(userId: string): Promise<ExploreGroup | null> {
  const supabase = await createClient();
  if (!supabase) return null;

  const { data } = await supabase
    .from("group_members")
    .select(
      "group:groups(*, field:fields(*), organizer:profiles!groups_created_by_fkey(id, full_name, username, avatar_url, reliability_score), members:group_members(id, status, role_in_group, player:profiles!group_members_player_id_fkey(id, full_name, username, avatar_url)))",
    )
    .eq("player_id", userId)
    .eq("status", "active")
    .order("joined_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const group = (data as { group: GroupWithRelations | null } | null)?.group;
  if (!group || group.status === "deleted") return null;
  const { byGroup } = await nextMatches(supabase, [group.id]);
  return withNext(normalize(group), byGroup.get(group.id) ?? null);
}

/**
 * The group page: the group, its members with roles, its matches, and for the
 * owner and admins its applications and invites. RLS decides what comes back;
 * `role` is the viewer's own role, null when they are not a member.
 */
export async function getGroupPage(id: string, viewerId: string): Promise<GroupPage | null> {
  const supabase = await createClient();
  if (!supabase) return null;

  // Played and lapsed matches settle before anyone reads them.
  await supabase.rpc("expire_stale_applications");

  const { data } = await supabase
    .from("groups")
    .select(
      `*,
       field:fields(*),
       organizer:profiles!groups_created_by_fkey(*),
       members:group_members(*, player:profiles!group_members_player_id_fkey(*))`,
    )
    .eq("id", id)
    .maybeSingle();
  if (!data) return null;
  const group = normalize(data as GroupWithRelations);
  const members = (group.members ?? []) as (GroupMember & { player?: Profile })[];
  const mine = members.find((m) => m.player_id === viewerId && m.status === "active");
  const role = (mine?.role_in_group ?? null) as GroupViewerRole;

  const [matchesRes, appsRes, invitesRes, convoRes, phones] = await Promise.all([
    supabase.from("group_matches").select(MATCH_SELECT).eq("group_id", id),
    supabase.from("group_applications").select("*, player:profiles(*)").eq("group_id", id).eq("status", "pending"),
    supabase.from("group_invites").select("*, player:profiles!group_invites_player_id_fkey(*)").eq("group_id", id).eq("status", "pending"),
    supabase.from("conversations").select("id, pinned_message_id").eq("group_id", id).maybeSingle(),
    getPhones(
      supabase,
      members.filter((m) => m.status === "active" && m.player_id !== viewerId).map((m) => m.player_id),
    ),
  ]);

  const matches = ((matchesRes.data as (GroupMatch & { slot: GroupMatch["slot"] & { field?: Field } })[] | null) ?? [])
    .map((m) => ({ ...m, field: m.slot?.field ?? null }))
    .sort((a, b) => slotKey(a).localeCompare(slotKey(b)));
  const convo = convoRes.data as { id: string; pinned_message_id: string | null } | null;

  return {
    group,
    members,
    role,
    upcoming: matches.filter((m) => m.status === "scheduled"),
    played: matches.filter((m) => m.status === "played").reverse(),
    cancelled: matches.filter((m) => m.status === "cancelled"),
    applications: (appsRes.data as GroupPage["applications"] | null) ?? [],
    invites: (invitesRes.data as GroupInvite[] | null) ?? [],
    conversationId: convo?.id ?? null,
    pinnedMessageId: convo?.pinned_message_id ?? null,
    phones,
    needsMigration: missingTable(matchesRes.error?.code),
  };
}

/**
 * The groups playing on a field, one entry per scheduled match there, with
 * that match's slot as `slot` (what the booking panel marks as taken).
 */
export async function getOpenGroupsForField(
  fieldId: string,
): Promise<GroupWithRelations[]> {
  const supabase = await createClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from("group_matches")
    .select("slot_id, slot:field_slots!inner(*), group:groups(*, field:fields(*))")
    .eq("status", "scheduled")
    .eq("slot.field_id", fieldId);
  return ((data as { slot_id: string; slot: GroupWithRelations["slot"]; group: GroupWithRelations | null }[] | null) ?? [])
    .filter((m) => m.group && m.group.status !== "deleted")
    .map((m) => ({ ...normalize(m.group!), slot_id: m.slot_id, slot: m.slot }));
}

/**
 * All open groups for the browse page and the home's pick: field and slot for
 * the cards, the organizer for the featured card, the active members' names
 * for the stacked initials.
 */
export async function getOpenGroups(): Promise<GroupWithRelations[]> {
  const supabase = await createClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from("groups")
    .select(
      "*, field:fields(*), slot:field_slots(*), organizer:profiles!groups_created_by_fkey(id, full_name, reliability_score), members:group_members(id, status, player:profiles!group_members_player_id_fkey(id, full_name))",
    )
    .eq("status", "open")
    .order("created_at", { ascending: false });

  return (data as GroupWithRelations[] | null) ?? [];
}

/**
 * Full group detail: field, slot, organizer, members (+player), and
 * applications (+player). Applications only come back for the organizer/admin
 * per RLS; other viewers just see their own application, if any.
 *
 * Removed members are returned too (status='removed') so the squad can see who
 * was taken out and why, that transparency is the point of keeping the row.
 */
export async function getGroupDetail(
  id: string,
): Promise<GroupWithRelations | null> {
  const supabase = await createClient();
  if (!supabase) return null;

  // Pending rows for played matches turn expired before the organizer sees them.
  await supabase.rpc("expire_stale_applications");

  const { data } = await supabase
    .from("groups")
    .select(
      `*,
       field:fields(*),
       slot:field_slots(*),
       organizer:profiles!groups_created_by_fkey(*),
       members:group_members(*, player:profiles!group_members_player_id_fkey(*)),
       applications:group_applications(*, player:profiles(*))`,
    )
    .eq("id", id)
    .maybeSingle();

  return (data as GroupWithRelations | null) ?? null;
}

/** A player's own applications, with the group (+field/slot) embedded. */
export async function getApplicationsForPlayer(
  playerId: string,
): Promise<ApplicationWithRelations[]> {
  const supabase = await createClient();
  if (!supabase) return [];

  // Pending rows for played matches turn expired before the player sees them.
  await supabase.rpc("expire_stale_applications");

  const { data } = await supabase
    .from("group_applications")
    .select("*, group:groups(*, field:fields(*))")
    .eq("player_id", playerId)
    .order("created_at", { ascending: false });

  // Each group's next booked match stands in for the slot it used to carry.
  const apps = (data as ApplicationWithRelations[] | null) ?? [];
  const { byGroup } = await nextMatches(supabase, [...new Set(apps.map((a) => a.group_id))]);
  return apps.map((a) => (a.group ? { ...a, group: withNext(normalize(a.group), byGroup.get(a.group_id) ?? null) } : a));
}

/**
 * Open/full groups the player is an ACTIVE member of, their upcoming matches.
 * A player removed from a squad (unpaid dues, misconduct) stops seeing it here.
 */
export async function getUpcomingGroupsForPlayer(
  playerId: string,
): Promise<GroupWithRelations[]> {
  const supabase = await createClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from("group_members")
    .select("group:groups(*, field:fields(*), slot:field_slots(*))")
    .eq("player_id", playerId)
    .eq("status", "active");

  return ((data as { group: GroupWithRelations | null }[] | null) ?? [])
    .map((row) => row.group)
    .filter(
      (g): g is GroupWithRelations =>
        !!g && (g.status === "open" || g.status === "full"),
    );
}

/** Groups this player was removed from, with the reason. For their dashboard. */
export async function getRemovalsForPlayer(playerId: string): Promise<
  {
    group: GroupWithRelations | null;
    removal_reason: string | null;
    removed_at: string | null;
  }[]
> {
  const supabase = await createClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from("group_members")
    .select(
      "removal_reason, removed_at, group:groups(*, field:fields(*), slot:field_slots(*))",
    )
    .eq("player_id", playerId)
    .eq("status", "removed")
    .order("removed_at", { ascending: false });

  return (
    (data as
      | {
          group: GroupWithRelations | null;
          removal_reason: string | null;
          removed_at: string | null;
        }[]
      | null) ?? []
  );
}

export interface PlayerDue extends GroupDue {
  group?: Group | null;
  field?: Field | null;
}

/**
 * A player's own monthly dues across every group they're in, for the last few
 * months. This is what stops "I thought the group had paid", each player can
 * see exactly which months the operator has marked them down for.
 */
export async function getDuesForPlayer(playerId: string): Promise<PlayerDue[]> {
  const supabase = await createClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from("group_dues")
    .select("*, group:groups(*), field:fields(*)")
    .eq("player_id", playerId)
    .in("period_month", recentMonthKeys(6))
    .order("period_month", { ascending: false });

  return (data as PlayerDue[] | null) ?? [];
}

/** Every teammate review written in a group (used to show who rated whom). */
export async function getRatingsForGroup(groupId: string): Promise<Rating[]> {
  const supabase = await createClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from("ratings")
    .select("*")
    .eq("group_id", groupId);

  return (data as Rating[] | null) ?? [];
}

/**
 * Reviews written ABOUT a set of players, so an organizer can see an
 * applicant's reputation before accepting them. RLS limits what comes back to
 * rows the viewer is entitled to (their own, about them, or their squad's).
 */
export async function getRatingsAboutPlayers(
  playerIds: string[],
): Promise<Rating[]> {
  if (playerIds.length === 0) return [];

  const supabase = await createClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from("ratings")
    .select("*")
    .in("rated_player_id", playerIds)
    .order("created_at", { ascending: false });

  return (data as Rating[] | null) ?? [];
}

/** Which of these players are already in a group, by player id. */
export async function getActiveGroupOf(playerIds: string[]): Promise<Record<string, string>> {
  const supabase = await createClient();
  if (!supabase || playerIds.length === 0) return {};
  const { data } = await supabase
    .from("group_members")
    .select("player_id, group_id")
    .in("player_id", playerIds)
    .eq("status", "active");
  return Object.fromEntries(((data as { player_id: string; group_id: string }[] | null) ?? []).map((r) => [r.player_id, r.group_id]));
}
