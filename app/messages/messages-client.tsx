"use client";

// ---------------------------------------------------------------------------
// Messages: the conversation list beside the open thread on desktop, one or
// the other on a phone. New messages arrive over Supabase Realtime, which
// hands each browser only the rows its session may read, and the list
// refreshes on any insert so unread counts and previews stay current.
// ---------------------------------------------------------------------------

import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, MessageCircle, Users } from "lucide-react";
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
    new Date(iso).toLocaleString(lang === "am" ? "am-ET" : "en-US", {
      timeZone: "Africa/Addis_Ababa",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  const title = (c: ConversationRow) => (c.kind === "group" ? c.group?.title ?? t("Squad chat", "የቡድን ውይይት") : c.other?.full_name ?? t("Player", "ተጫዋች"));

  return (
    <PlayerShell profile={profile} duesOwed={duesOwed} notifCount={notifCount} unreadMessages={unreadMessages} friendRequests={friendRequests} title="Messages" titleAm="መልዕክቶች">
      <div className={cn("pk-msg", active && "has-thread")}>
        <div className="pk-msg__list">
          <PlayerPageHead
            eyebrow={unread > 0 ? t(`${unread} unread`, `${unread} ያልተነበበ`) : t("Friends and squads", "ጓደኞች እና ቡድኖች")}
            title={t("Messages", "መልዕክቶች")}
            phoneAccount
          />
          {blocked && (
            <p className="pk-msg__blocked">
              {t(
                "You can message friends, squad mates and organizers you applied to.",
                "ጓደኞችን፣ የቡድን አጋሮችን እና ያመለከቱላቸውን አዘጋጆች መልዕክት መላክ ይችላሉ።",
              )}
            </p>
          )}
          {conversations.length === 0 ? (
            <div className="pk-empty pk-empty--roomy">
              <span className="pk-empty__icon">
                <MessageCircle className="h-5 w-5" />
              </span>
              <p className="pk-empty__title">{t("No conversations yet", "ገና ውይይት የለም")}</p>
              <p className="pk-empty__sub">
                {t(
                  "Message an organizer from a group page, or a friend from your profile.",
                  "ከቡድን ገጽ አዘጋጅን፣ ወይም ከመገለጫዎ ጓደኛን መልዕክት ይላኩ።",
                )}
              </p>
              <Link href="/groups" className="pk-btn pk-btn--primary pk-btn--sm">
                {t("Find groups", "ቡድኖች ያግኙ")}
              </Link>
            </div>
          ) : (
            <div className="pk-msg__rows">
              {conversations.map((c) => (
                <Link
                  key={c.id}
                  href={`/messages/${c.id}`}
                  className={cn("pk-msg__row", active?.conversation.id === c.id && "is-on", c.unread > 0 && "is-unread")}
                >
                  <Avatar conversation={c} />
                  <span className="min-w-0 flex-1">
                    <span className="pk-msg__name">{title(c)}</span>
                    <span className="pk-msg__preview">
                      {c.last
                        ? `${c.last.sender_id === profile.id ? t("You", "እርስዎ") + ": " : ""}${c.last.body}`
                        : t("Say hello", "ሰላም ይበሉ")}
                    </span>
                  </span>
                  <span className="pk-msg__end">
                    {c.last && <small>{when(c.last.created_at)}</small>}
                    {c.unread > 0 && <b>{c.unread}</b>}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>

        {active ? (
          <Thread key={active.conversation.id} viewerId={profile.id} conversation={active.conversation} initial={active.messages} title={title(active.conversation)} when={when} />
        ) : (
          <div className="pk-msg__thread pk-msg__thread--empty">
            <MessageCircle className="h-6 w-6" />
            <p>{t("Pick a conversation", "ውይይት ይምረጡ")}</p>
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
  const names = Object.fromEntries(conversation.members.map((m) => [m.player_id, m.player?.full_name ?? t("Player", "ተጫዋች")]));

  return (
    <section className="pk-msg__thread" aria-label={title}>
      <header className="pk-msg__head">
        <Link href="/messages" className="pk-roundbtn pk-roundbtn--sm pk-msg__back" aria-label={t("All messages", "ሁሉም መልዕክቶች")}>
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
              ? t(`${conversation.members.length} in the squad chat`, `${conversation.members.length} በቡድን ውይይት`)
              : conversation.other?.username
                ? `@${conversation.other.username}`
                : t("Direct message", "ቀጥታ መልዕክት")}
          </span>
        </span>
        {conversation.kind === "group" && conversation.group_id && (
          <Link href={`/groups/${conversation.group_id}`} className="pk-ghostbtn">
            {t("Group", "ቡድን")}
          </Link>
        )}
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
