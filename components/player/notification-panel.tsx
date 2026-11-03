"use client";

// ---------------------------------------------------------------------------
// The player's bell. The chip shows how much is waiting; opening it lists the
// rows the database wrote (friend requests, with Accept and Decline right in
// the row, and acceptances) above the standing reminders (dues, applications,
// unread messages). The list is fetched when the panel opens and again when
// the shell hears a new row, so pages pass nothing but the count.
// ---------------------------------------------------------------------------

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Bell, ClipboardList, MessageCircle, Wallet, X } from "lucide-react";
import { FriendButton, MessageButton } from "@/components/player/chat-buttons";
import { FriendsSetupNotice } from "@/components/player/friends";
import { getBellContents, markNotificationsRead, type BellContents } from "@/app/messages/actions";
import { respondToInvite } from "@/app/groups/actions";
import { groupErrorCopy } from "@/lib/groups/errors";
import { useLanguage } from "@/lib/i18n";
import { cn, formatBirr, formatDateTime, initials } from "@/lib/utils";
import type { Notification } from "@/types/database";

export function NotificationPanel({
  count,
  open,
  onOpenChange,
  refreshKey = 0,
}: {
  /** Everything waiting on the player, for the chip. */
  count: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Bumped by the shell when a new row arrives, so an open panel refetches. */
  refreshKey?: number;
}) {
  const { t } = useLanguage();
  const router = useRouter();
  const [contents, setContents] = useState<BellContents | null>(null);
  const [, start] = useTransition();
  const wrapRef = useRef<HTMLDivElement>(null);
  const [panelTop, setPanelTop] = useState(0);

  useEffect(() => {
    if (!open) return;
    start(async () => {
      const next = await getBellContents();
      setContents(next);
      if (next.notifications.some((n) => !n.read_at)) {
        await markNotificationsRead();
        router.refresh();
      }
    });
  }, [open, refreshKey, router]);

  // A page can draw the bell twice (the page head keeps a hidden copy for the
  // other layout), and both copies share `open`, so a tap inside any bell
  // wrapper is never "outside": the hidden copy would otherwise close the
  // panel under the finger before the button's click fires.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!(e.target as Element).closest(".pk-notif")) onOpenChange(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onOpenChange(false);
    };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onOpenChange]);

  const reminders = contents
    ? [
        contents.duesOwed > 0 && {
          href: "/dashboard/player/payments",
          icon: Wallet,
          tone: "warn",
          text: t(`Dues owed: ${formatBirr(contents.duesOwed)}`, `የሚከፈል ክፍያ፦ ${formatBirr(contents.duesOwed)}`),
        },
        contents.pendingApplications > 0 && {
          href: "/applications",
          icon: ClipboardList,
          tone: "info",
          text: t(
            contents.pendingApplications === 1 ? "1 application waiting" : `${contents.pendingApplications} applications waiting`,
            `${contents.pendingApplications} ማመልከቻ በመጠበቅ ላይ`,
          ),
        },
        contents.unreadMessages > 0 && {
          href: "/messages",
          icon: MessageCircle,
          tone: "ok",
          text: t(
            contents.unreadMessages === 1 ? "1 unread message" : `${contents.unreadMessages} unread messages`,
            `${contents.unreadMessages} ያልተነበበ መልዕክት`,
          ),
        },
      ].filter((r): r is Exclude<typeof r, false> => !!r)
    : [];
  const rows = contents?.notifications ?? [];
  const empty = contents !== null && rows.length === 0 && reminders.length === 0;

  return (
    <div ref={wrapRef} className="pk-notif">
      <button
        type="button"
        className="pk-bell"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={
          count > 0
            ? t(`Notifications, ${count} waiting`, `ማሳወቂያዎች፣ ${count} በመጠበቅ ላይ`)
            : t("Notifications", "ማሳወቂያዎች")
        }
        onClick={(e) => {
          setPanelTop(e.currentTarget.getBoundingClientRect().bottom + 8);
          onOpenChange(!open);
        }}
      >
        <Bell className="h-[18px] w-[18px]" />
        {count > 0 && (
          <span aria-hidden className="pk-bell__badge">
            {count > 9 ? "9+" : count}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={t("Notifications", "ማሳወቂያዎች")}
          className="pk-notif__panel"
          style={{ "--bell-top": `${panelTop}px` } as React.CSSProperties}
        >
          <div className="pk-notif__head">
            <span>{t("Notifications", "ማሳወቂያዎች")}</span>
            <button type="button" className="pk-notif__close" aria-label={t("Close", "ዝጋ")} onClick={() => onOpenChange(false)}>
              <X className="h-4 w-4" />
            </button>
          </div>

          {contents?.needsMigration && <FriendsSetupNotice />}
          {empty ? (
            <div className="pk-notif__empty">
              <Bell className="h-6 w-6" />
              <b>{t("Nothing new", "አዲስ ነገር የለም")}</b>
              <span>{t("Friend requests and reminders land here.", "የጓደኝነት ጥያቄዎች እና ማስታወሻዎች እዚህ ይደርሳሉ።")}</span>
            </div>
          ) : (
            <ul className="pk-notif__list">
              {rows.map((n) => (
                <NotificationRow key={n.id} n={n} />
              ))}
              {reminders.map((r) => {
                const Icon = r.icon;
                return (
                  <li key={r.href}>
                    <Link href={r.href} className="pk-notif__row pk-notif__row--link" onClick={() => onOpenChange(false)}>
                      <span className={cn("pk-notif__chip", `is-${r.tone}`)}>
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="pk-notif__text">{r.text}</span>
                      <span aria-hidden className="pk-notif__arrow">→</span>
                    </Link>
                  </li>
                );
              })}
              {contents === null && <li className="pk-notif__loading">{t("Loading", "በመጫን ላይ")}</li>}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function NotificationRow({ n }: { n: Notification }) {
  const { t } = useLanguage();
  const actor = n.actor;
  const name = actor?.full_name ?? t("A player", "አንድ ተጫዋች");
  return (
    <li className={cn("pk-notif__row", !n.read_at && "is-unread")}>
      <Link href={actor ? `/players/${actor.username ?? actor.id}` : "/profile?tab=friends"} className="pk-friend__avatar">
        {actor?.avatar_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={actor.avatar_url} alt="" />
        ) : (
          initials(name)
        )}
      </Link>
      <span className="pk-notif__text">
        {actor ? (
          <Link href={`/players/${actor.username ?? actor.id}`} className="pk-playerlink">
            <b>{name}</b>
          </Link>
        ) : (
          <b>{name}</b>
        )}{" "}
        {notificationText(n, t)}
        {n.group && (
          <>
            {" "}
            <Link href={`/groups/${n.group.id}${n.kind === "match_booked" || n.kind === "callup_reminder" ? "?tab=chat" : ""}`} className="pk-playerlink">
              <b>{n.group.title}</b>
            </Link>
          </>
        )}
        <small>{formatDateTime(n.created_at)}</small>
      </span>
      <span className="pk-notif__actions">
        {n.kind === "friend_request" && actor && n.ref_id && (
          <FriendButton otherId={actor.id} state="incoming" friendshipId={n.ref_id} />
        )}
        {n.kind === "friend_accepted" && actor && (
          <MessageButton otherId={actor.id} className="pk-btn pk-btn--secondary pk-btn--sm" />
        )}
        {n.kind === "group_invite" && n.group && n.ref_id && <InviteAnswer groupId={n.group.id} inviteId={n.ref_id} />}
      </span>
    </li>
  );
}

/** What happened, before the group's name. Shared with the shell's toast. */
export function notificationText(n: Notification, t: (en: string, am: string) => string): string {
  switch (n.kind) {
    case "friend_request":
      return t("sent you a friend request", "የጓደኝነት ጥያቄ ልከውልዎታል");
    case "friend_accepted":
      return t("accepted your request", "ጥያቄዎን ተቀብለዋል");
    case "group_invite":
      return t("invited you to", "ጋብዘውዎታል፦");
    case "application_accepted":
      return t("accepted you into", "ተቀብለውዎታል፦");
    case "application_declined":
      return t("declined your application to", "ማመልከቻዎን አልተቀበሉም፦");
    case "application_withdrawn":
      return t("joined another group, so their application was withdrawn from", "ሌላ ቡድን ተቀላቅለዋል፣ ስለዚህ ማመልከቻቸው ተመልሷል፦");
    case "member_removed":
      return t("removed you from", "አስወግደውዎታል፦");
    case "match_booked":
      return t("booked a match for", "ጨዋታ አስይዘዋል፦");
    case "callup_reminder":
      return t("asks if you're in for the next match of", "ለቀጣዩ ጨዋታ ይመጡ እንደሆነ ይጠይቃሉ፦");
  }
}

function InviteAnswer({ groupId, inviteId }: { groupId: string; inviteId: string }) {
  const { lang, t } = useLanguage();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [done, setDone] = useState<"joined" | "declined" | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (done) {
    return <span className="pk-badge pk-badge--muted">{done === "joined" ? t("Joined", "ተቀላቅለዋል") : t("Declined", "አልተቀበሉም")}</span>;
  }
  const answer = (accept: boolean) =>
    start(async () => {
      const res = await respondToInvite(groupId, inviteId, accept);
      if (res.ok) {
        setDone(accept ? "joined" : "declined");
        router.refresh();
      } else setError(groupErrorCopy(res.error, t, lang));
    });
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <span className="inline-flex gap-1.5">
        <button type="button" className="pk-btn pk-btn--primary pk-btn--sm" disabled={pending} onClick={() => answer(true)}>
          {t("Join", "ይቀላቀሉ")}
        </button>
        <button type="button" className="pk-btn pk-btn--secondary pk-btn--sm" disabled={pending} onClick={() => answer(false)} aria-label={t("Decline", "አይቀበሉ")}>
          <X className="h-3.5 w-3.5" />
        </button>
      </span>
      {error && <small className="pk-fd__error">{error}</small>}
    </span>
  );
}
