"use client";

// ---------------------------------------------------------------------------
// Messages: one two pane card after Messages.dc.html (2026-11-28), the
// conversation list (a search over names and last messages, and All, Groups
// and Direct chips) beside the open thread on desktop, one or the other on a
// phone. New messages arrive over Supabase Realtime, which
// hands each browser only the rows its session may read, and the list
// refreshes on any insert so unread counts and previews stay current.
// ---------------------------------------------------------------------------

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Info, MessageCircle, Search, Users, X } from "lucide-react";
import { PlayerShell, PlayerPageHead } from "@/components/player/player-shell";
import { ChatStream } from "@/components/player/group-chat";
import { createClient } from "@/lib/supabase/client";
import { useLanguage } from "@/lib/i18n";
import { cn, initials } from "@/lib/utils";
import type { ConversationRow } from "@/lib/data/messages";
import type { Message, Profile } from "@/types/database";

export function MessagesClient({
  profile,
  duesOwed,
  notifCount,
  unreadMessages,
  friendRequests = 0,
  conversations,
  active,
  blocked = false,
}: {
  profile: Profile;
  duesOwed: number;
  notifCount: number;
  unreadMessages: number;
  friendRequests?: number;
  conversations: ConversationRow[];
  active?: { conversation: ConversationRow; messages: Message[] };
  /** The player tried to open a chat the database refused. */
  blocked?: boolean;
}) {
  const { lang, t } = useLanguage();
  const router = useRouter();
  const unread = conversations.reduce((n, c) => n + c.unread, 0);

  // Any message the session may see bumps the list.
  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;
    const channel = supabase
      .channel("messages-list")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, () => router.refresh())
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [router]);

  const when = (iso: string) =>
    new Date(iso).toLocaleString("en-US", {
      timeZone: "Africa/Addis_Ababa",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  const title = (c: ConversationRow) => (c.kind === "group" ? c.group?.title ?? t("Squad chat") : c.other?.full_name ?? t("Player"));

  const [query, setQuery] = useState("");
  const [show, setShow] = useState<"all" | "group" | "direct">("all");
  const q = query.trim().toLowerCase();
  const shown = conversations.filter(
    (c) =>
      (show === "all" || c.kind === show) &&
      (!q || `${title(c)} ${c.last?.body.split("|")[0] ?? ""}`.toLowerCase().includes(q)),
  );
  const chips: ["all" | "group" | "direct", string, number][] = [
    ["all", t("All"), conversations.length],
    ["group", t("Groups"), conversations.filter((c) => c.kind === "group").length],
    ["direct", t("Direct"), conversations.filter((c) => c.kind === "direct").length],
  ];

  return (
    <PlayerShell profile={profile} duesOwed={duesOwed} notifCount={notifCount} unreadMessages={unreadMessages} friendRequests={friendRequests} title="Messages">
      <div className={cn("pk-msgpage", active && "has-thread")}>
        <PlayerPageHead
          eyebrow={unread > 0 ? t(`${unread} unread`) : t("Friends and groups")}
          title={t("Messages")}
          phoneAccount
        />
        {blocked && (
          <p className="pk-msg__blocked">
            {t(
              "You can message friends, group mates and organizers you applied to.",
            )}
          </p>
        )}
        <div className={cn("pk-msg", active && "has-thread")}>
          <div className="pk-msg__list">
            {conversations.length === 0 ? (
              <div className="pk-empty pk-empty--roomy">
                <span className="pk-empty__icon">
                  <MessageCircle className="h-5 w-5" />
                </span>
                <p className="pk-empty__title">{t("No conversations yet")}</p>
                <p className="pk-empty__sub">
                  {t(
                    "Message an organizer from a group page, or a friend from your profile.",
                  )}
                </p>
                <Link href="/groups" className="pk-btn pk-btn--primary pk-btn--sm">
                  {t("Find groups")}
                </Link>
              </div>
            ) : (
              <>
                <label className="pk-msg__search">
                  <Search className="h-[18px] w-[18px] flex-shrink-0" aria-hidden />
                  <span className="sr-only">{t("Search conversations")}</span>
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={t("Search conversations")}
                    autoComplete="off"
                  />
                  {query && (
                    <button type="button" className="pk-msg__clear" aria-label={t("Clear")} onClick={() => setQuery("")}>
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </label>
                <div className="pk-msg__chips" role="group" aria-label={t("Show")}>
                  {chips.map(([key, label, n]) => (
                    <button key={key} type="button" aria-pressed={show === key} onClick={() => setShow(key)}>
                      {label} <span>{n}</span>
                    </button>
                  ))}
                </div>
                <div className="pk-msg__rows">
                  {shown.map((c) => (
                    <Link
                      key={c.id}
                      href={`/messages/${c.id}`}
                      aria-current={active?.conversation.id === c.id ? "page" : undefined}
                      className={cn("pk-msg__row", active?.conversation.id === c.id && "is-on", c.unread > 0 && "is-unread")}
                    >
                      <Avatar conversation={c} />
                      <span className="min-w-0 flex-1">
                        <span className="pk-msg__rowtop">
                          <span className="pk-msg__name">{title(c)}</span>
                          {c.last && <small>{when(c.last.created_at)}</small>}
                        </span>
                        <span className="pk-msg__rowbottom">
                          <span className="pk-msg__preview">
                            {c.last
                              ? c.last.sender_id === null
                                ? // A system line ("X joined", a call up) is stored as "English|Amharic".
                                  c.last.kind === "callup"
                                  ? t("Match call up")
                                  : c.last.body.split("|")[0]
                                : `${c.last.sender_id === profile.id ? t("You") + ": " : ""}${c.last.body}`
                              : t("Say hello")}
                          </span>
                          {c.unread > 0 && <b>{c.unread}</b>}
                        </span>
                      </span>
                    </Link>
                  ))}
                  {shown.length === 0 && <p className="pk-msg__none">{t("No conversation matches that")}</p>}
                </div>
              </>
            )}
          </div>

          {active ? (
            <Thread key={active.conversation.id} viewerId={profile.id} conversation={active.conversation} initial={active.messages} title={title(active.conversation)} when={when} />
          ) : (
            <div className="pk-msg__thread pk-msg__thread--empty">
              <span className="pk-msg__emptyicon">
                <MessageCircle className="h-6 w-6" aria-hidden />
              </span>
              <p>{t("Pick a conversation")}</p>
            </div>
          )}
        </div>
      </div>
    </PlayerShell>
  );
}

function Avatar({ conversation: c }: { conversation: ConversationRow }) {
  if (c.kind === "group") {
    return (
      <span className="pk-msg__avatar pk-msg__avatar--group">
        <Users className="h-[18px] w-[18px]" />
      </span>
    );
  }
  return (
    <span className="pk-msg__avatar">
      {c.other?.avatar_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={c.other.avatar_url} alt="" />
      ) : (
        initials(c.other?.full_name ?? "?")
      )}
    </span>
  );
}

function Thread({
  viewerId,
  conversation,
  initial,
  title,
  when,
}: {
  viewerId: string;
  conversation: ConversationRow;
  initial: Message[];
  title: string;
  when: (iso: string) => string;
}) {
  const { t } = useLanguage();
  const names = Object.fromEntries(conversation.members.map((m) => [m.player_id, m.player?.full_name ?? t("Player")]));

  return (
    <section className="pk-msg__thread" aria-label={title}>
      <header className="pk-msg__head">
        <Link href="/messages" className="pk-roundbtn pk-roundbtn--sm pk-msg__back" aria-label={t("All messages")}>
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <Avatar conversation={conversation} />
        <span className="min-w-0 flex-1">
          {conversation.kind === "direct" && conversation.other ? (
            <Link href={`/players/${conversation.other.username ?? conversation.other.id}`} className="pk-msg__name pk-playerlink">
              {title}
            </Link>
          ) : (
            <span className="pk-msg__name">{title}</span>
          )}
          <span className="pk-msg__preview">
            {conversation.kind === "group"
              ? t(`Group, ${conversation.members.length} in the chat`)
              : conversation.other?.username
                ? `@${conversation.other.username}`
                : t("Direct message")}
          </span>
        </span>
        {conversation.kind === "group" && conversation.group_id ? (
          <Link href={`/groups/${conversation.group_id}`} className="pk-msg__details" aria-label={t("Open the group")} title={t("Open the group")}>
            <Info className="h-[18px] w-[18px]" aria-hidden />
          </Link>
        ) : conversation.other ? (
          <Link href={`/players/${conversation.other.username ?? conversation.other.id}`} className="pk-msg__details" aria-label={t("Open their profile")} title={t("Open their profile")}>
            <Info className="h-[18px] w-[18px]" aria-hidden />
          </Link>
        ) : null}
      </header>

      <ChatStream
        viewerId={viewerId}
        conversationId={conversation.id}
        initial={initial}
        names={names}
        group={
          conversation.kind === "group" && conversation.group_id
            ? { groupId: conversation.group_id, canManage: false, isMember: true, pinnedId: conversation.pinned_message_id ?? null, callups: {} }
            : undefined
        }
      />
    </section>
  );
}
