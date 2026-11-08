"use server";

import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";
import type { PlayerSearchHit } from "@/lib/data/messages";

export interface GroupHit {
  id: string;
  title: string;
  current_players: number;
  max_players: number;
  status: string;
  field: { name: string; sub_city: string | null } | null;
}

/** A player whose exact phone number or email the caller already has. */
export async function lookupContact(q: string): Promise<{ hit: PlayerSearchHit | null; error?: string }> {
  await requireRole("player");
  const supabase = await createClient();
  if (!supabase) return { hit: null };
  const { data, error } = await supabase.rpc("find_player_by_contact", { q });
  if (error) {
    return {
      hit: null,
      error: /too many lookups/i.test(error.message)
        ? "That's a lot of lookups. Try again in an hour."
        : undefined,
    };
  }
  return { hit: ((data as PlayerSearchHit[] | null) ?? [])[0] ?? null };
}

/** Groups whose name matches, open or closed, for the network search. */
export async function searchGroups(q: string): Promise<GroupHit[]> {
  await requireRole("player");
  const supabase = await createClient();
  const term = q.trim().replace(/[%_,()]/g, " ").trim();
  if (!supabase || term.length < 2) return [];
  const { data } = await supabase
    .from("groups")
    .select("id, title, current_players, max_players, status, field:fields(name, sub_city)")
    .in("status", ["recruiting", "closed"])
    .ilike("title", `%${term}%`)
    .order("title")
    .limit(8);
  return ((data as unknown as (GroupHit & { field: GroupHit["field"] | GroupHit["field"][] })[] | null) ?? []).map(
    (g) => ({ ...g, field: Array.isArray(g.field) ? (g.field[0] ?? null) : g.field }),
  );
}
