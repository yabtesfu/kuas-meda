import { createClient } from "@/lib/supabase/server";
import type {
  Conversation,
  ConversationMember,
  Friendship,
  Group,
  Message,
  Profile,
} from "@/types/database";

/**
 * Friends and messages, read through the player's own session so RLS keeps
 * every row to conversations they sit in and friendships they are part of.
 */

export interface ConversationRow extends Conversation {
  members: ConversationMember[];
  group?: Pick<Group, "id" | "title"> | null;
  /** The other player in a direct chat; null for a squad chat. */
  other: Profile | null;
  /** The newest message, for the list. */
  last: Message | null;
  unread: number;
}

export interface FriendRows {
  friends: { friendship: Friendship; player: Profile }[];
  /** Requests waiting on this player. */
  incoming: { friendship: Friendship; player: Profile }[];
  /** Requests this player sent that are still open. */
  outgoing: { friendship: Friendship; player: Profile }[];
}

const CONVERSATION_SELECT =
  "*, group:groups(id, title), members:conversation_members(*, player:profiles!conversation_members_player_id_fkey(*))";

/** Every conversation the player sits in, newest activity first. */
export async function getConversations(userId: string): Promise<ConversationRow[]> {
  const supabase = await createClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from("conversations")
    .select(CONVERSATION_SELECT)
    .order("last_message_at", { ascending: false });
  const rows = (data as (Conversation & { members: ConversationMember[]; group?: Pick<Group, "id" | "title"> | null })[] | null) ?? [];
  if (rows.length === 0) return [];

  // Two reads for the whole list: the newest message of each conversation and
  // how many arrived after the player last read it.
  const ids = rows.map((c) => c.id);
  const { data: latest } = await supabase
    .from("messages")
    .select("*")
    .in("conversation_id", ids)
    .order("created_at", { ascending: false })
    .limit(ids.length * 20);
  const messages = (latest as Message[] | null) ?? [];

  return rows.map((c) => {
    const me = c.members.find((m) => m.player_id === userId);
    const mine = messages.filter((m) => m.conversation_id === c.id);
    const unread = me ? mine.filter((m) => m.created_at > me.last_read_at && m.sender_id !== userId).length : 0;
    return {
      ...c,
      other: c.kind === "direct" ? (c.members.find((m) => m.player_id !== userId)?.player ?? null) : null,
      last: mine[0] ?? null,
      unread,
    };
  });
}

/** One conversation with its messages, oldest first; null when the player is not in it. */
export async function getConversation(
  id: string,
  userId: string,
): Promise<{ conversation: ConversationRow; messages: Message[] } | null> {
  const supabase = await createClient();
  if (!supabase) return null;

  const [{ data: row }, { data: msgs }] = await Promise.all([
    supabase.from("conversations").select(CONVERSATION_SELECT).eq("id", id).maybeSingle(),
    supabase.from("messages").select("*").eq("conversation_id", id).order("created_at", { ascending: true }).limit(500),
  ]);
  if (!row) return null;
  const c = row as Conversation & { members: ConversationMember[]; group?: Pick<Group, "id" | "title"> | null };
  const messages = (msgs as Message[] | null) ?? [];
  return {
    conversation: {
      ...c,
      other: c.kind === "direct" ? (c.members.find((m) => m.player_id !== userId)?.player ?? null) : null,
      last: messages[messages.length - 1] ?? null,
      unread: 0,
    },
    messages,
  };
}

/** Messages the player has not read yet, across every conversation. */
export async function getUnreadMessageCount(userId: string): Promise<number> {
  const supabase = await createClient();
  if (!supabase) return 0;
  const { data } = await supabase
    .from("conversation_members")
    .select("conversation_id, last_read_at")
    .eq("player_id", userId);
  const marks = (data as { conversation_id: string; last_read_at: string }[] | null) ?? [];
  if (marks.length === 0) return 0;
  const counts = await Promise.all(
    marks.map((m) =>
      supabase
        .from("messages")
        .select("id", { count: "exact", head: true })
        .eq("conversation_id", m.conversation_id)
        .neq("sender_id", userId)
        .gt("created_at", m.last_read_at)
        .then((r) => r.count ?? 0),
    ),
  );
  return counts.reduce((a, b) => a + b, 0);
}

/** Friends and open requests, both directions, each with the other player's profile. */
export async function getFriendships(userId: string): Promise<FriendRows> {
  const supabase = await createClient();
  const empty: FriendRows = { friends: [], incoming: [], outgoing: [] };
  if (!supabase) return empty;

  const { data } = await supabase
    .from("friendships")
    .select(
      "*, requester:profiles!friendships_requester_id_fkey(*), addressee:profiles!friendships_addressee_id_fkey(*)",
    )
    .order("created_at", { ascending: false });
  const rows = (data as Friendship[] | null) ?? [];

  const out = { ...empty, friends: [] as FriendRows["friends"], incoming: [] as FriendRows["incoming"], outgoing: [] as FriendRows["outgoing"] };
  for (const f of rows) {
    const player = f.requester_id === userId ? f.addressee : f.requester;
    if (!player) continue;
    if (f.status === "accepted") out.friends.push({ friendship: f, player });
    else if (f.addressee_id === userId) out.incoming.push({ friendship: f, player });
    else out.outgoing.push({ friendship: f, player });
  }
  return out;
}

export type FriendState = "none" | "friends" | "pending" | "incoming";

/** One row from search_players(): public columns and where the caller stands. */
export interface PlayerSearchHit {
  id: string;
  full_name: string;
  username: string | null;
  avatar_url: string | null;
  reliability_score: number;
  rating: number;
  skill_level: Profile["skill_level"];
  friendship_id: string | null;
  friend_state: FriendState;
}

/** Where this player stands with each of the given players. */
export async function getFriendStates(
  userId: string,
  others: string[],
): Promise<Record<string, { state: FriendState; id: string | null }>> {
  const states: Record<string, { state: FriendState; id: string | null }> = {};
  for (const o of others) states[o] = { state: "none", id: null };
  const supabase = await createClient();
  if (!supabase || others.length === 0) return states;

  const { data } = await supabase
    .from("friendships")
    .select("id, requester_id, addressee_id, status")
    .or(`requester_id.in.(${others.join(",")}),addressee_id.in.(${others.join(",")})`);
  for (const f of (data as Friendship[] | null) ?? []) {
    const other = f.requester_id === userId ? f.addressee_id : f.addressee_id === userId ? f.requester_id : null;
    if (!other || !(other in states)) continue;
    states[other] = {
      id: f.id,
      state: f.status === "accepted" ? "friends" : f.requester_id === userId ? "pending" : "incoming",
    };
  }
  return states;
}
