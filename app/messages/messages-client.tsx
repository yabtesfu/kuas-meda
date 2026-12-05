"use client";

import { FriendsLink } from "@/components/player/friends-panel";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Info, MessageCircle, Search, SquarePen, Users, X } from "lucide-react";
import { PlayerShell } from "@/components/player/player-shell";
import { AddStoryBadge } from "@/components/player/player-stories";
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
  const { t } = useLanguage();
  const router = useRouter();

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
  const q = query.trim().toLowerCase();
  const shown = conversations.filter((c) => !q || `${title(c)} ${c.last?.body.split("|")[0] ?? ""}`.toLowerCase().includes(q));
  // The circles over the list: the people the player talks to directly.
  const people = conversations.filter((c) => c.kind === "direct" && c.other).slice(0, 8);
  const preview = (c: ConversationRow) =>
    c.last
      ? c.last.sender_id === null
        ? // A system line ("X joined", a call up) is stored as "English|Amharic".
          c.last.kind === "callup"
          ? t("Match call up")
          : c.last.body.split("|")[0]
        : `${c.last.sender_id === profile.id ? t("You") + ": " : ""}${c.last.body}`
      : t("Say hello");
  const shortWhen = (iso: string) => new Date(iso).toLocaleDateString("en-US", { timeZone: "Africa/Addis_Ababa", month: "short", day: "numeric" });

  return (
    <PlayerShell profile={profile} duesOwed={duesOwed} notifCount={notifCount} unreadMessages={unreadMessages} friendRequests={friendRequests} title="Messages" bare>
      <h1 className="sr-only">{t("Messages")}</h1>
      {blocked && <p className="pk-msg__blocked">{t("You can message friends, group mates and organizers you applied to.")}</p>}
      <div className={cn("pk-ms", active ? "is-open" : "is-none")}>
        <div className="pk-ms__list">
          <div className="pk-ms__top">
            <span className="pk-ms__handle">{profile.username ?? profile.full_name.split(" ")[0]}</span>
            <FriendsLink className="pk-ms__compose" aria-label={t("New message")} title={t("New message")}>
              <SquarePen className="h-[21px] w-[21px]" strokeWidth={1.8} aria-hidden />
            </FriendsLink>
          </div>
          <label className="pk-ms__search">
            <Search className="h-4 w-4 flex-shrink-0" aria-hidden />
            <span className="sr-only">{t("Search conversations")}</span>
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("Search")} autoComplete="off" />
            {query && (
              <button type="button" aria-label={t("Clear the search")} onClick={() => setQuery("")}>
                <X className="h-4 w-4" aria-hidden />
              </button>
            )}
          </label>
          <div className="pk-ms__stories">
            <span className="pk-ms__story">
              <span className="pk-ms__storyface is-me">
                {profile.avatar_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={profile.avatar_url} alt="" />
                ) : (
                  initials(profile.full_name)
                )}
                <AddStoryBadge className="pk-storyplus pk-ms__storyplus" />
              </span>
              <small>{t("Your story")}</small>
            </span>
            {people.map((c) => (
              <Link key={c.id} href={`/messages/${c.id}`} className="pk-ms__story">
                <span className="pk-ms__storyface">
                  {c.other?.avatar_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={c.other.avatar_url} alt="" />
                  ) : (
                    initials(c.other?.full_name ?? "?")
                  )}
                </span>
                <small>{c.other?.full_name.split(" ")[0]}</small>
              </Link>
            ))}
          </div>
          <div className="pk-ms__label">
            <h2>{t("Messages")}</h2>
            <FriendsLink>{t("Requests")}</FriendsLink>
          </div>
          {conversations.length === 0 ? (
            <p className="pk-ms__none">{t("No conversations yet. Message a friend, or your group once you join one.")}</p>
          ) : (
            <div className="pk-ms__rows">
              {shown.map((c) => (
                <Link
                  key={c.id}
                  href={`/messages/${c.id}`}
                  aria-current={active?.conversation.id === c.id ? "page" : undefined}
                  className={cn("pk-ms__row", active?.conversation.id === c.id && "is-on", c.unread > 0 && "is-unread")}
                >
                  <Avatar conversation={c} />
                  <span className="pk-ms__rowtext">
                    <b>{title(c)}</b>
                    <span>
                      <span className="pk-ms__preview">{preview(c)}</span>
                      {c.last && <small>{shortWhen(c.last.created_at)}</small>}
                    </span>
                  </span>
                  {c.unread > 0 && (
                    <span className="pk-ms__unread" aria-label={t(`${c.unread} unread`)}>
                      {c.unread}
                    </span>
                  )}
                </Link>
              ))}
              {shown.length === 0 && <p className="pk-ms__none">{t("No conversation matches that")}</p>}
            </div>
          )}
        </div>

        {active ? (
          <Thread key={active.conversation.id} viewerId={profile.id} conversation={active.conversation} initial={active.messages} title={title(active.conversation)} when={when} />
        ) : (
          <div className="pk-ms__empty">
            <span className="pk-ms__emptyicon" aria-hidden>
              <MessageCircle className="h-10 w-10" strokeWidth={1.5} />
            </span>
            <h2>{t("Your messages")}</h2>
            <p>{t("Message a friend or your group to plan the next game.")}</p>
            <FriendsLink className="pk-kb pk-kb--primary pk-kb--sm pk-kb--noic pk-kb--nogo">
              <span className="pk-kb__t">{t("Send message")}</span>
            </FriendsLink>
          </div>
        )}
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
