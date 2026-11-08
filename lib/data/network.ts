import { createClient } from "@/lib/supabase/server";
import type { FriendState } from "@/lib/data/messages";

// Reads for the network page. Suggestions, groups and open matches come from
// security definer functions in supabase/migration-network.sql, which return
// public columns only; until that file has run, `needsMigration` says so.

export interface Suggestion {
  id: string;
  full_name: string;
  username: string | null;
  avatar_url: string | null;
  skill_level: string;
  reliability_score: number;
  mutual_friends: number;
  played_together: number;
  same_area: boolean;
}

export interface NetworkGroup {
  id: string;
  title: string;
  current_players: number;
  max_players: number;
  field_name: string | null;
  sub_city: string | null;
  reason: "friends" | "area" | "previous";
  friends_in: number;
}

export interface NetworkEvent {
  match_id: string;
  group_id: string;
  group_title: string;
  date: string;
  start_time: string;
  end_time: string;
  field_name: string;
  sub_city: string | null;
  spots_left: number;
  friends_in: number;
}

export interface PendingInvite {
  id: string;
  group: { id: string; title: string } | null;
  inviter: { full_name: string } | null;
}

export interface PendingApplication {
  id: string;
  group: { id: string; title: string } | null;
  created_at: string;
}

export interface Network {
  suggestions: Suggestion[];
  groups: NetworkGroup[];
  events: NetworkEvent[];
  invites: PendingInvite[];
  applications: PendingApplication[];
  needsMigration: boolean;
}

const missing = (code?: string) => code === "PGRST202" || code === "42883" || code === "42P01";

export async function getNetwork(userId: string): Promise<Network> {
  const empty: Network = { suggestions: [], groups: [], events: [], invites: [], applications: [], needsMigration: false };
  const supabase = await createClient();
  if (!supabase) return empty;

  const [sRes, gRes, eRes, iRes, aRes] = await Promise.all([
    supabase.rpc("suggest_players", { lim: 12 }),
    supabase.rpc("network_groups"),
    supabase.rpc("network_events"),
    supabase
      .from("group_invites")
      .select("id, group:groups(id, title), inviter:profiles!group_invites_invited_by_fkey(full_name)")
      .eq("player_id", userId)
      .eq("status", "pending"),
    supabase
      .from("group_applications")
      .select("id, created_at, group:groups(id, title)")
      .eq("player_id", userId)
      .eq("status", "pending")
      .order("created_at", { ascending: false }),
  ]);

  const one = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? (v[0] ?? null) : v);
  return {
    suggestions: (sRes.data as Suggestion[] | null) ?? [],
    groups: (gRes.data as NetworkGroup[] | null) ?? [],
    events: (eRes.data as NetworkEvent[] | null) ?? [],
    invites: ((iRes.data as unknown as PendingInvite[] | null) ?? []).map((r) => ({
      ...r,
      group: one(r.group),
      inviter: one(r.inviter),
    })),
    applications: ((aRes.data as unknown as PendingApplication[] | null) ?? []).map((r) => ({
      ...r,
      group: one(r.group),
    })),
    needsMigration: missing(sRes.error?.code),
  };
}

export type { FriendState };
