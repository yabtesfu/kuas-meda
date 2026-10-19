import "server-only";

import { createClient } from "@/lib/supabase/server";
import { recentMonthKeys } from "@/lib/utils";
import type {
  ApplicationWithRelations,
  Field,
  Group,
  GroupDue,
  GroupWithRelations,
  Rating,
} from "@/types/database";

/**
 * Open groups playing on a given field, with field + slot embedded (enough for
 * GroupCard).
 */
export async function getOpenGroupsForField(
  fieldId: string,
): Promise<GroupWithRelations[]> {
  const supabase = await createClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from("groups")
    .select("*, field:fields(*), slot:field_slots(*)")
    .eq("field_id", fieldId)
    .eq("status", "open")
    .order("created_at", { ascending: false });

  return (data as GroupWithRelations[] | null) ?? [];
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
    .select("*, group:groups(*, field:fields(*), slot:field_slots(*))")
    .eq("player_id", playerId)
    .order("created_at", { ascending: false });

  return (data as ApplicationWithRelations[] | null) ?? [];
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
