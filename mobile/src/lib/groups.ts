import { useCallback } from "react";

import { supabase } from "@/lib/supabase";
import { useLoad } from "@/lib/use-load";

type Person = { id: string; full_name: string; username: string | null; avatar_url: string | null };

export type Group = {
  id: string;
  title: string;
  description: string | null;
  skill_level: string;
  max_players: number;
  current_players: number;
  price_per_player: number;
  status: string;
  created_by: string;
  positions_needed: Record<string, number> | null;
  field: { id: string; name: string; sub_city: string | null; image_url: string | null } | null;
  organizer: Person | null;
  members: { id: string; status: string; role_in_group: string; player: Person | null }[];
};

export type NextMatch = { date: string; start_time: string; end_time: string; field_name: string | null };

export type Application = {
  id: string;
  status: string;
  message: string | null;
  created_at: string;
  group?: { id: string; title: string } | null;
  player?: (Person & { reliability_score: number | null; rating: number | null; rating_count: number | null }) | null;
};

const GROUP_SELECT =
  "id, title, description, skill_level, max_players, current_players, price_per_player, status, created_by, positions_needed, field:fields(id, name, sub_city, image_url), organizer:profiles!groups_created_by_fkey(id, full_name, username, avatar_url), members:group_members(id, status, role_in_group, player:profiles!group_members_player_id_fkey(id, full_name, username, avatar_url))";

// Older rows say open; a lasting group says recruiting.
const normalize = (g: Group): Group => (g.status === "open" ? { ...g, status: "recruiting" } : g);

export const activeMembers = (g: Group) => g.members.filter((m) => m.status === "active");

export function spotsLeft(g: Group) {
  return Math.max(0, g.max_players - g.current_players);
}

const POSITION_ORDER = ["goalkeeper", "defender", "midfielder", "forward"];

/** "1 goalkeeper, 2 defenders", or null when the group asks for no position. */
export function positionsLine(g: Group) {
  const needed = g.positions_needed ?? {};
  const parts = POSITION_ORDER.filter((p) => (needed[p] ?? 0) > 0).map((p) =>
    needed[p] === 1 ? `1 ${p}` : `${needed[p]} ${p}s`,
  );
  return parts.length ? parts.join(", ") : null;
}

/** The database's refusals, worded as the website words them. */
function reason(message: string, code?: string) {
  if (code === "23505") return "You've already asked to join this group.";
  const copy: [string, string][] = [
    ["group full", "This group is full."],
    ["already in a group", "You're already in a group. Leave it to join another."],
    ["group deleted", "This group has been closed down."],
    ["not accepting applications", "This group isn't taking new players right now."],
    ["application already answered", "This request was already answered."],
    ["row-level security", "You're already in a group, so you can't ask to join another."],
    ["not allowed", "Only the owner or an admin can do that."],
  ];
  for (const [key, text] of copy) if (message.includes(key)) return text;
  return "That didn't go through. Check your connection and try again.";
}

/** Open groups, the player's own group and their requests, for the Groups tab. */
export function useGroupsHome(playerId: string) {
  const load = useCallback(async () => {
    const [openRes, mineRes, appsRes] = await Promise.all([
      supabase.from("groups").select(GROUP_SELECT).in("status", ["recruiting", "open"]).order("created_at", { ascending: false }),
      supabase.from("group_members").select(`group:groups(${GROUP_SELECT})`).eq("player_id", playerId).eq("status", "active").limit(1).maybeSingle(),
      supabase
        .from("group_applications")
        .select("id, status, message, created_at, group:groups(id, title)")
        .eq("player_id", playerId)
        .order("created_at", { ascending: false }),
    ]);
    if (openRes.error) throw openRes.error;
    const mine = (mineRes.data as unknown as { group: Group | null } | null)?.group;
    const myGroup = mine && mine.status !== "deleted" ? normalize(mine) : null;
    return {
      open: ((openRes.data ?? []) as unknown as Group[]).map(normalize).filter((g) => g.id !== myGroup?.id),
      myGroup,
      requests: ((appsRes.data ?? []) as unknown as Application[]).filter((a) => a.status === "pending"),
    };
  }, [playerId]);
  return useLoad(load);
}

/** One group as the player sees it: the group, its next match, their request, and for managers the requests waiting. */
export function useGroup(groupId: string, playerId: string) {
  const load = useCallback(async () => {
    const { data, error } = await supabase.from("groups").select(GROUP_SELECT).eq("id", groupId).maybeSingle();
    if (error) throw error;
    if (!data) return null;
    const group = normalize(data as unknown as Group);
    const me = activeMembers(group).find((m) => m.player?.id === playerId);
    const manager = me?.role_in_group === "captain" || me?.role_in_group === "admin";

    const [matchRes, mineRes, waitingRes] = await Promise.all([
      // Readable only where the database lets this player see the group's matches.
      supabase
        .from("group_matches")
        .select("slot:field_slots(date, start_time, end_time, field:fields(name))")
        .eq("group_id", groupId)
        .eq("status", "scheduled"),
      supabase.from("group_applications").select("id, status, message, created_at").eq("group_id", groupId).eq("player_id", playerId).maybeSingle(),
      manager
        ? supabase
            .from("group_applications")
            .select(
              "id, status, message, created_at, player:profiles!group_applications_player_id_fkey(id, full_name, username, avatar_url, reliability_score, rating, rating_count)",
            )
            .eq("group_id", groupId)
            .eq("status", "pending")
            .order("created_at")
        : Promise.resolve({ data: [] as Application[] }),
    ]);

    type MatchRow = { slot: { date: string; start_time: string; end_time: string; field: { name: string } | null } | null };
    const next =
      ((matchRes.data ?? []) as unknown as MatchRow[])
        .filter((m) => m.slot)
        .map((m) => ({ date: m.slot!.date, start_time: m.slot!.start_time, end_time: m.slot!.end_time, field_name: m.slot!.field?.name ?? null }))
        .sort((a, b) => `${a.date}${a.start_time}`.localeCompare(`${b.date}${b.start_time}`))[0] ?? null;

    return {
      group,
      next,
      role: (me?.role_in_group ?? null) as string | null,
      application: (mineRes.data as Application | null) ?? null,
      waiting: ((waitingRes.data ?? []) as unknown as Application[]),
    };
  }, [groupId, playerId]);
  return useLoad(load);
}

/** Asks to join a group. Returns an error sentence, or null. */
export async function applyToGroup(groupId: string, playerId: string, message: string) {
  const { error } = await supabase
    .from("group_applications")
    .insert({ group_id: groupId, player_id: playerId, message: message.trim(), status: "pending" });
  return error ? reason(error.message, error.code) : null;
}

/** Takes back the player's own pending request. Returns an error sentence, or null. */
export async function withdrawApplication(applicationId: string) {
  const { error } = await supabase.from("group_applications").delete().eq("id", applicationId).eq("status", "pending");
  return error ? reason(error.message, error.code) : null;
}

/** The owner or an admin accepts or declines a request. Returns an error sentence, or null. */
export async function respondToApplication(applicationId: string, accept: boolean) {
  const { error } = await supabase.rpc("respond_to_application", { application: applicationId, accept });
  return error ? reason(error.message, error.code) : null;
}
