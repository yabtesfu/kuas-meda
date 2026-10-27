"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth/require-role";
import { getPlayerNotifications } from "@/lib/data/notifications";
import { getConsoleCounts } from "@/lib/data/player";
import type { PlayerSearchHit } from "@/lib/data/messages";
import type { Notification } from "@/types/database";

export type MessageState = { ok: boolean; error?: string };

/**
 * Chat and friend actions. Every one runs under the player's own session, so
 * the database decides what is allowed: the open_* functions check who may
 * talk to whom, and RLS gates every read and write after that.
 */

/** Opens, or finds, the direct chat with another player and goes there. */
export async function openDirectChat(otherId: string): Promise<void> {
  await requireRole("player");
  const supabase = await createClient();
  if (!supabase) redirect("/messages");
  const { data, error } = await supabase.rpc("open_direct_conversation", { other: otherId });
  if (error || !data) redirect(`/messages?blocked=1`);
  redirect(`/messages/${data as string}`);
}

/** Opens, or finds, a group's squad chat and goes there. */
export async function openGroupChat(groupId: string): Promise<void> {
  await requireRole("player");
  const supabase = await createClient();
  if (!supabase) redirect("/messages");
  const { data, error } = await supabase.rpc("open_group_conversation", { gid: groupId });
  if (error || !data) redirect(`/messages?blocked=1`);
  redirect(`/messages/${data as string}`);
}

export async function sendMessage(conversationId: string, body: string): Promise<MessageState> {
  const { user } = await requireRole("player");
  const supabase = await createClient();
  if (!supabase) return { ok: false, error: "Messaging is not configured." };
  const text = body.trim();
  if (!text) return { ok: false, error: "Write something first." };
  if (text.length > 2000) return { ok: false, error: "Keep it under 2,000 characters." };
  const { error } = await supabase
    .from("messages")
    .insert({ conversation_id: conversationId, sender_id: user.id, body: text });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

/** Marks everything in a conversation as read, for the badge. */
export async function markConversationRead(conversationId: string): Promise<void> {
  const { user } = await requireRole("player");
  const supabase = await createClient();
  if (!supabase) return;
  await supabase
    .from("conversation_members")
    .update({ last_read_at: new Date().toISOString() })
    .eq("conversation_id", conversationId)
    .eq("player_id", user.id);
}

export async function sendFriendRequest(otherId: string): Promise<MessageState & { id?: string }> {
  const { user } = await requireRole("player");
  const supabase = await createClient();
  if (!supabase) return { ok: false, error: "Friends are not configured." };
  const { data, error } = await supabase
    .from("friendships")
    .insert({ requester_id: user.id, addressee_id: otherId })
    .select("id")
    .single();
  if (error) {
    return { ok: false, error: error.code === "23505" ? "A request already exists." : error.message };
  }
  revalidatePath("/profile");
  return { ok: true, id: (data as { id: string }).id };
}

export async function acceptFriendRequest(friendshipId: string): Promise<MessageState> {
  await requireRole("player");
  const supabase = await createClient();
  if (!supabase) return { ok: false, error: "Friends are not configured." };
  const { error } = await supabase
    .from("friendships")
    .update({ status: "accepted", responded_at: new Date().toISOString() })
    .eq("id", friendshipId);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/profile");
  return { ok: true };
}

/** Declines a request, withdraws one, or ends a friendship: all the same row. */
export async function removeFriendship(friendshipId: string): Promise<MessageState> {
  await requireRole("player");
  const supabase = await createClient();
  if (!supabase) return { ok: false, error: "Friends are not configured." };
  const { error } = await supabase.from("friendships").delete().eq("id", friendshipId);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/profile");
  return { ok: true };
}

/** Players matching a name or @username, spelling mistakes included; the database ranks them. */
export async function searchPlayers(q: string): Promise<PlayerSearchHit[]> {
  await requireRole("player");
  const supabase = await createClient();
  if (!supabase || q.trim().length < 2) return [];
  const { data } = await supabase.rpc("search_players", { q });
  return (data as PlayerSearchHit[] | null) ?? [];
}

export interface BellContents {
  notifications: Notification[];
  duesOwed: number;
  pendingApplications: number;
  unreadMessages: number;
}

/** Everything the bell lists, fetched when it opens. */
export async function getBellContents(): Promise<BellContents> {
  const { user } = await requireRole("player");
  const [notifications, counts] = await Promise.all([getPlayerNotifications(), getConsoleCounts(user.id)]);
  return {
    notifications,
    duesOwed: counts.duesOwed,
    pendingApplications: counts.pendingApplications,
    unreadMessages: counts.unreadMessages,
  };
}

/** Opening the bell is what counts as reading them. */
export async function markNotificationsRead(): Promise<void> {
  const { user } = await requireRole("player");
  const supabase = await createClient();
  if (!supabase) return;
  await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", user.id)
    .is("read_at", null);
}
