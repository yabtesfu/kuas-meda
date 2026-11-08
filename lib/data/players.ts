import "server-only";

import { getPhones } from "@/lib/data/contacts";
import { createClient } from "@/lib/supabase/server";
import type { FriendState } from "@/lib/data/messages";
import type { MatchRow } from "@/lib/data/player";
import type { Story } from "@/types/database";

/**
 * Another player's page, read through get_player_page() so the database
 * decides what the viewer may see: the card always, the rest only when the
 * profile is public, the two are friends, or it is the viewer's own.
 */

export interface PlayerCard {
  id: string;
  full_name: string;
  username: string | null;
  avatar_url: string | null;
  cover_url: string | null;
  bio: string;
  skill_level: string;
  rating: number;
  rating_count: number;
  reliability_score: number;
  created_at: string;
  is_private: boolean;
  friend_state: FriendState;
  friendship_id: string | null;
  matches_played: number;
  fields_visited: number;
  groups_joined: number;
  groups_created: number;
}

export interface PlayerRatings {
  count: number;
  attendance: number | null;
  behavior: number | null;
  teamwork: number | null;
  positive: number;
}

export interface PlayerPage {
  card: PlayerCard;
  visible: boolean;
  stories: Story[];
  /** Newest first, as MatchRow so the profile's cards can draw them. */
  matches: MatchRow[];
  ratings: PlayerRatings | null;
  /** Only when the database lets the viewer read it (friends, their group's owner and admins). */
  phone: string | null;
}

type RpcMatch = {
  match_id: string;
  group_id: string;
  title: string;
  field_id: string;
  field_name: string;
  sub_city: string;
  date: string;
  start: string;
  end: string;
  status: MatchRow["status"];
  captain: boolean;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The page for a username or an account id; null when there is no such active player. */
export async function getPlayerPage(handle: string): Promise<PlayerPage | null> {
  const supabase = await createClient();
  if (!supabase) return null;

  let id = handle;
  if (!UUID.test(handle)) {
    const { data } = await supabase.from("profiles").select("id").ilike("username", handle).maybeSingle();
    if (!data) return null;
    id = (data as { id: string }).id;
  }

  const [{ data }, phones] = await Promise.all([
    supabase.rpc("get_player_page", { target: id }),
    getPhones(supabase, [id]),
  ]);
  if (!data) return null;
  const raw = data as {
    card: PlayerCard;
    visible: boolean;
    stories: Story[] | null;
    matches: RpcMatch[] | null;
    ratings: PlayerRatings | null;
  };
  return {
    card: raw.card,
    visible: raw.visible,
    stories: raw.stories ?? [],
    matches: (raw.matches ?? []).map((m) => ({
      id: m.match_id,
      groupId: m.group_id,
      title: m.title,
      fieldId: m.field_id,
      fieldName: m.field_name,
      subCity: m.sub_city,
      date: m.date,
      start: m.start,
      end: m.end,
      price: 0,
      status: m.status,
    })),
    ratings: raw.ratings,
    phone: phones[id] ?? null,
  };
}
