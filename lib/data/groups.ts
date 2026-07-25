import "server-only";

import { createClient } from "@/lib/supabase/server";
import type {
  ApplicationWithRelations,
  GroupWithRelations,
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

/** All open groups for the browse page, field + slot embedded for the cards. */
export async function getOpenGroups(): Promise<GroupWithRelations[]> {
  const supabase = await createClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from("groups")
    .select("*, field:fields(*), slot:field_slots(*)")
    .eq("status", "open")
    .order("created_at", { ascending: false });

  return (data as GroupWithRelations[] | null) ?? [];
}

/**
 * Full group detail: field, slot, organizer, members (+player), and
 * applications (+player). Applications only come back for the organizer/admin
 * per RLS; other viewers just see their own application, if any.
 */
export async function getGroupDetail(
  id: string,
): Promise<GroupWithRelations | null> {
  const supabase = await createClient();
  if (!supabase) return null;

  const { data } = await supabase
    .from("groups")
    .select(
      `*,
       field:fields(*),
       slot:field_slots(*),
       organizer:profiles!groups_created_by_fkey(*),
       members:group_members(*, player:profiles(*)),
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

  const { data } = await supabase
    .from("group_applications")
    .select("*, group:groups(*, field:fields(*), slot:field_slots(*))")
    .eq("player_id", playerId)
    .order("created_at", { ascending: false });

  return (data as ApplicationWithRelations[] | null) ?? [];
}

/** Open/full groups the player is a member of — their upcoming matches. */
export async function getUpcomingGroupsForPlayer(
  playerId: string,
): Promise<GroupWithRelations[]> {
  const supabase = await createClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from("group_members")
    .select("group:groups(*, field:fields(*), slot:field_slots(*))")
    .eq("player_id", playerId);

  const groups = ((data as { group: GroupWithRelations | null }[] | null) ?? [])
    .map((row) => row.group)
    .filter(
      (g): g is GroupWithRelations =>
        !!g && (g.status === "open" || g.status === "full"),
    );

  return groups;
}
