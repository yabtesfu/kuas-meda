"use client";

// ---------------------------------------------------------------------------
// A conversation's messages and composer, shared by the Messages thread and a
// group's Chat tab. In a group chat the database also posts events (joined,
// left, match cancelled) and call up cards; both arrive through the same
// realtime channel and are drawn here. Their body holds "English|አማርኛ".
// ---------------------------------------------------------------------------

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, Check, Loader2, Pin, PinOff, SendHorizontal, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { markConversationRead, sendMessage } from "@/app/messages/actions";
import { pinMessage, respondToMatch, unpinMessage } from "@/app/groups/actions";
import { groupErrorCopy } from "@/lib/groups/errors";
import { useLanguage } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { Message } from "@/types/database";

/** What a call up card needs to know about its match. */
export interface CallupInfo {
  date: string;
  start: string;
  end: string;
  fieldName: string;
  status: "scheduled" | "played" | "cancelled";
  started: boolean;
  inCount: number;
  outCount: number;
  memberCount: number;
  mine: "in" | "out" | null;
}

export interface GroupChatContext {
  groupId: string;
  canManage: boolean;
  isMember: boolean;
  pinnedId: string | null;
  callups: Record<string, CallupInfo>;
}

const half = (body: string, lang: string) => {
  const i = body.indexOf("|");
  if (i < 0) return body;
  return lang === "am" ? body.slice(i + 1) : body.slice(0, i);
};

export function ChatStream({
  viewerId,
  conversationId,
  initial,
  names,
  group,
  readOnly = false,
}: {
  viewerId: string;
  conversationId: string;
  initial: Message[];
  /** Sender id to display name, for group chats. */
  names: Record<string, string>;
  group?: GroupChatContext;
  /** A deleted group's chat: history only. */
  readOnly?: boolean;
}) {
  const { lang, t } = useLanguage();
  const router = useRouter();
  const [messages, setMessages] = useState(initial);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, startSend] = useTransition();
  const [busy, startBusy] = useTransition();
  const [pinnedId, setPinnedId] = useState(group?.pinnedId ?? null);
  const [answers, setAnswers] = useState<Record<string, "in" | "out">>({});
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => setPinnedId(group?.pinnedId ?? null), [group?.pinnedId]);

  useEffect(() => {
    void markConversationRead(conversationId);
    const supabase = createClient();
    if (!supabase) return;
    const channel = supabase
      .channel(`conversation-${conversationId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${conversationId}` },
        (payload) => {
          const m = payload.new as Message;
          setMessages((list) => (list.some((x) => x.id === m.id) ? list : [...list, m]));
          if (m.sender_id !== viewerId) void markConversationRead(conversationId);
          // A new call up or event changes the group page around the chat too.
          if (m.kind !== "text") router.refresh();
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [conversationId, viewerId, router]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  const send = () => {
    const body = draft.trim();
    if (!body || sending) return;
    const temp: Message = {
      id: `temp-${Date.now()}`,
      conversation_id: conversationId,
      sender_id: viewerId,
      body,
      kind: "text",
      ref_id: null,
      created_at: new Date().toISOString(),
    };
    setMessages((list) => [...list, temp]);
    setDraft("");
    setError(null);
    startSend(async () => {
      const res = await sendMessage(conversationId, body);
      if (!res.ok) {
        setMessages((list) => list.filter((m) => m.id !== temp.id));
        setDraft(body);
        setError(res.error ?? t("Could not send.", "መላክ አልተቻለም።"));
      }
    });
  };

  const pin = (id: string | null) =>
    group &&
    startBusy(async () => {
      const res = id ? await pinMessage(group.groupId, id) : await unpinMessage(group.groupId);
      if (res.ok) setPinnedId(id);
      else setError(groupErrorCopy(res.error, t, lang));
    });

  const answer = (matchId: string, response: "in" | "out") =>
    group &&
    startBusy(async () => {
      setAnswers((a) => ({ ...a, [matchId]: response }));
      const res = await respondToMatch(group.groupId, matchId, response);
      if (!res.ok) {
        setAnswers((a) => {
          const next = { ...a };
          delete next[matchId];
          return next;
        });
        setError(groupErrorCopy(res.error, t, lang));
      } else router.refresh();
    });

  const when = (iso: string) =>
    new Date(iso).toLocaleString(lang === "am" ? "am-ET" : "en-US", {
      timeZone: "Africa/Addis_Ababa",
      hour: "numeric",
      minute: "2-digit",
      month: "short",
      day: "numeric",
    });
  const day = (iso: string) =>
    new Date(`${iso}T12:00:00Z`).toLocaleDateString(lang === "am" ? "am-ET" : "en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
  const pinned = pinnedId ? messages.find((m) => m.id === pinnedId) : null;

  return (
    <>
      {pinned && (
        <div className="pk-chat__pinned">
          <Pin className="h-4 w-4 flex-shrink-0" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="pk-chat__pinned-label">{t("Pinned", "የተሰካ")}</span>
            <span className="pk-chat__pinned-body">{pinned.body}</span>
          </span>
          {group?.canManage && !readOnly && (
            <button type="button" className="pk-chat__iconbtn" onClick={() => pin(null)} disabled={busy} aria-label={t("Unpin", "ንቀል")}>
              <PinOff className="h-4 w-4" />
            </button>
          )}
        </div>
      )}

      <div className="pk-msg__scroll">
        {messages.length === 0 && (
          <p className="pk-msg__hint">{t("No messages yet. Say hello.", "ገና መልዕክት የለም። ሰላም ይበሉ።")}</p>
        )}
        {messages.map((m, i) => {
          if (m.kind === "event") {
            return (
              <p key={m.id} className="pk-chat__event">
                {half(m.body, lang)}
                <time dateTime={m.created_at}>{when(m.created_at)}</time>
              </p>
            );
          }
          if (m.kind === "callup") {
            const c = m.ref_id ? group?.callups[m.ref_id] : undefined;
            if (!c) {
              return (
                <p key={m.id} className="pk-chat__event">
                  {t("A match was booked. Answer In or Out on the group's page.", "ጨዋታ ተይዟል። በቡድኑ ገጽ ላይ ይመጡ እንደሆነ ይመልሱ።")}
                  <time dateTime={m.created_at}>{when(m.created_at)}</time>
                </p>
              );
            }
            const mine = (m.ref_id && answers[m.ref_id]) || c.mine;
            const open = c.status === "scheduled" && !c.started && group?.isMember && !readOnly;
            const waiting = Math.max(0, c.memberCount - c.inCount - c.outCount);
            return (
              <div key={m.id} className={cn("pk-chat__callup", c.status === "cancelled" && "is-cancelled")}>
                <span className="pk-chat__callup-icon">
                  <CalendarClock className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="pk-chat__callup-kicker">
                    {c.status === "cancelled"
                      ? t("Match cancelled", "ጨዋታው ተሰርዟል")
                      : c.status === "played"
                        ? t("Match played", "ጨዋታው ተደርጓል")
                        : t("Match booked", "ጨዋታ ተይዟል")}
                  </span>
                  <span className="pk-chat__callup-title">
                    {day(c.date)} · {c.start.slice(0, 5)} {t("to", "እስከ")} {c.end.slice(0, 5)}
                  </span>
                  <span className="pk-chat__callup-meta">
                    {c.fieldName} ·{" "}
                    {t(`${c.inCount} in, ${c.outCount} out, ${waiting} not answered`, `${c.inCount} ይመጣሉ፣ ${c.outCount} አይመጡም፣ ${waiting} አልመለሱም`)}
                  </span>
                </span>
                {open && m.ref_id && (
                  <span className="pk-chat__callup-actions" role="group" aria-label={t("Are you coming?", "ይመጣሉ?")}>
                    <button
                      type="button"
                      className={cn("pk-btn pk-btn--sm", mine === "in" ? "pk-btn--primary" : "pk-btn--secondary")}
                      aria-pressed={mine === "in"}
                      disabled={busy}
                      onClick={() => answer(m.ref_id!, "in")}
                    >
                      <Check className="h-3.5 w-3.5" />
                      {t("In", "እመጣለሁ")}
                    </button>
                    <button
                      type="button"
                      className={cn("pk-btn pk-btn--sm", mine === "out" ? "pk-btn--danger" : "pk-btn--secondary")}
                      aria-pressed={mine === "out"}
                      disabled={busy}
                      onClick={() => answer(m.ref_id!, "out")}
                    >
                      <X className="h-3.5 w-3.5" />
                      {t("Out", "አልመጣም")}
                    </button>
                  </span>
                )}
              </div>
            );
          }
          const mineMsg = m.sender_id === viewerId;
          const prev = messages[i - 1];
          const first = i === 0 || prev.kind !== "text" || prev.sender_id !== m.sender_id;
          return (
            <div key={m.id} className={cn("pk-msg__bubble", mineMsg && "is-mine", first && "is-first")}>
              {first && !mineMsg && group && m.sender_id && (
                <span className="pk-msg__sender">{names[m.sender_id] ?? t("Player", "ተጫዋች")}</span>
              )}
              <p>{m.body}</p>
              <span className="pk-chat__foot">
                <time dateTime={m.created_at}>{when(m.created_at)}</time>
                {group?.canManage && !readOnly && !m.id.startsWith("temp-") && pinnedId !== m.id && (
                  <button type="button" className="pk-chat__pin" onClick={() => pin(m.id)} disabled={busy} aria-label={t("Pin this message", "ይህን መልዕክት ይሰኩ")}>
                    <Pin className="h-3 w-3" />
                  </button>
                )}
              </span>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      {readOnly ? (
        <p className="pk-chat__closed">{t("This group was closed. The chat is read only.", "ይህ ቡድን ተዘግቷል። ውይይቱ ለንባብ ብቻ ነው።")}</p>
      ) : (
        <form
          className="pk-msg__compose"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            maxLength={2000}
            rows={1}
            placeholder={t("Write a message", "መልዕክት ይጻፉ")}
            aria-label={t("Message", "መልዕክት")}
          />
          <button type="submit" className="pk-msg__send" disabled={!draft.trim() || sending} aria-label={t("Send", "ላክ")}>
            {sending ? <Loader2 className="h-[18px] w-[18px] animate-spin" /> : <SendHorizontal className="h-[18px] w-[18px]" />}
          </button>
        </form>
      )}
      {error && <p className="pk-fd__error pk-msg__error">{error}</p>}
    </>
  );
}
