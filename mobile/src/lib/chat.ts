import { useCallback, useEffect, useState } from "react";

import { supabase } from "@/lib/supabase";
import { useLoad } from "@/lib/use-load";

type Person = { id: string; full_name: string; avatar_url: string | null };

export type Message = {
  id: string;
  conversation_id: string;
  /** Null for the events and call ups the database posts. */
  sender_id: string | null;
  body: string;
  kind: "text" | "event" | "callup";
  created_at: string;
};

export type Conversation = {
  id: string;
  kind: "direct" | "group";
  groupId: string | null;
  title: string;
  photo: string | null;
  members: Person[];
  last: Message | null;
  lastAt: string;
  unread: number;
};

type Row = {
  id: string;
  kind: "direct" | "group";
  group_id: string | null;
  last_message_at: string;
  group: { id: string; title: string; field: { image_url: string | null } | null } | null;
  members: { player_id: string; last_read_at: string; player: Person | null }[];
};

const SELECT =
  "id, kind, group_id, last_message_at, group:groups(id, title, field:fields(image_url)), members:conversation_members(player_id, last_read_at, player:profiles!conversation_members_player_id_fkey(id, full_name, avatar_url))";

/** Events and call ups are written "English|Amharic"; the app shows the English half. */
export const messageText = (m: Message) => (m.kind === "text" ? m.body : m.body.split("|")[0]);

function shape(row: Row, me: string, messages: Message[]): Conversation {
  const other = row.members.find((m) => m.player_id !== me)?.player ?? null;
  const mark = row.members.find((m) => m.player_id === me)?.last_read_at ?? row.last_message_at;
  return {
    id: row.id,
    kind: row.kind,
    groupId: row.group_id,
    title: row.kind === "group" ? (row.group?.title ?? "Group chat") : (other?.full_name ?? "Player"),
    photo: row.kind === "group" ? (row.group?.field?.image_url ?? null) : (other?.avatar_url ?? null),
    members: row.members.map((m) => m.player).filter((p): p is Person => !!p),
    last: messages[0] ?? null,
    lastAt: row.last_message_at,
    unread: messages.filter((m) => m.created_at > mark && m.sender_id !== me).length,
  };
}

/** Every conversation the player sits in, newest first, as the website's getConversations reads them. */
export function useConversations(me: string) {
  const load = useCallback(async () => {
    const { data, error } = await supabase.from("conversations").select(SELECT).order("last_message_at", { ascending: false });
    if (error) throw error;
    const rows = (data ?? []) as unknown as Row[];
    if (!rows.length) return [];
    const { data: latest } = await supabase
      .from("messages")
      .select("id, conversation_id, sender_id, body, kind, created_at")
      .in("conversation_id", rows.map((r) => r.id))
      .order("created_at", { ascending: false })
      .limit(rows.length * 20);
    const messages = (latest ?? []) as Message[];
    return rows.map((r) => shape(r, me, messages.filter((m) => m.conversation_id === r.id)));
  }, [me]);
  return useLoad(load);
}

/** One conversation and its messages, oldest first, with new ones arriving live. */
export function useChat(id: string, me: string) {
  const [chat, setChat] = useState<Conversation | null | undefined>(undefined);
  const [messages, setMessages] = useState<Message[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    Promise.all([
      supabase.from("conversations").select(SELECT).eq("id", id).maybeSingle(),
      supabase.from("messages").select("id, conversation_id, sender_id, body, kind, created_at").eq("conversation_id", id).order("created_at").limit(500),
    ]).then(([c, m]) => {
      if (!live) return;
      if (c.error || m.error) return setError("Could not load this chat. Check your connection and try again.");
      const rows = (m.data ?? []) as Message[];
      setMessages(rows);
      setChat(c.data ? shape(c.data as unknown as Row, me, [...rows].reverse()) : null);
    });

    // RLS filters the stream to conversations the player sits in.
    const channel = supabase
      .channel(`chat:${id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${id}` }, (payload) => {
        const row = payload.new as Message;
        setMessages((list) => (list.some((x) => x.id === row.id) ? list : [...list, row]));
      })
      .subscribe();
    return () => {
      live = false;
      supabase.removeChannel(channel);
    };
  }, [id, me]);

  // Everything on screen counts as read.
  useEffect(() => {
    if (chat) markRead(id, me);
  }, [id, me, chat, messages.length]);

  const add = useCallback((m: Message) => setMessages((list) => (list.some((x) => x.id === m.id) ? list : [...list, m])), []);
  return { chat, messages, error, add };
}

export async function markRead(conversationId: string, me: string) {
  await supabase.from("conversation_members").update({ last_read_at: new Date().toISOString() }).eq("conversation_id", conversationId).eq("player_id", me);
}

/** Sends a text message. Returns the stored row, or an error sentence. */
export async function sendMessage(conversationId: string, me: string, body: string): Promise<Message | string> {
  const { data, error } = await supabase
    .from("messages")
    .insert({ conversation_id: conversationId, sender_id: me, body })
    .select("id, conversation_id, sender_id, body, kind, created_at")
    .single();
  if (!error) return data as Message;
  if (/slow down/i.test(error.message)) return "Slow down: 30 messages a minute.";
  if (/banned/i.test(error.message)) return "Your account can't send messages.";
  if (/row-level security/i.test(error.message)) return "You're no longer in this chat.";
  return "That didn't send. Check your connection and try again.";
}
