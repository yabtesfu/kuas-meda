"use client";

import Link from "next/link";
import { useState } from "react";
import { Award, Banknote, CalendarDays, Check, ChevronRight, UserPlus, Users, UsersRound, type LucideIcon } from "lucide-react";
import { FriendButton, MessageButton } from "@/components/player/chat-buttons";
import { InviteAnswer, notificationText } from "@/components/player/notification-panel";
import type { ActivityFeed, ActivityItem, ActivityKind } from "@/lib/data/activity";
import { useT } from "@/lib/i18n";
import { cn, initials } from "@/lib/utils";

const ICONS: Record<ActivityItem["icon"], LucideIcon> = {
  calendar: CalendarDays,
  award: Award,
  money: Banknote,
  people: Users,
  group: UsersRound,
  check: Check,
};

const FILTERS: { key: "all" | ActivityKind; label: string }[] = [
  { key: "all", label: "All" },
  { key: "people", label: "Friends" },
  { key: "group", label: "Groups" },
  { key: "money", label: "Payments" },
  { key: "award", label: "Awards" },
];

const monthKey = (iso: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Addis_Ababa", year: "numeric", month: "2-digit" }).format(new Date(iso));

/** "Dec 2" this year, "Aug 2026" otherwise. */
export function activityDate(iso: string, now = new Date()): string {
  const d = new Date(iso);
  const sameYear =
    new Intl.DateTimeFormat("en", { timeZone: "Africa/Addis_Ababa", year: "numeric" }).format(d) ===
    new Intl.DateTimeFormat("en", { timeZone: "Africa/Addis_Ababa", year: "numeric" }).format(now);
  const recent = now.getTime() - d.getTime() < 1000 * 60 * 60 * 24 * 150;
  return new Intl.DateTimeFormat("en", {
    timeZone: "Africa/Addis_Ababa",
    month: "short",
    ...(sameYear && recent ? { day: "numeric" } : { year: "numeric" }),
  }).format(d);
}

/** The line after the bold subject: a notification's own wording, else the item's text. */
export function activityText(item: ActivityItem, t: (s: string) => string): string {
  const n = item.notification;
  if (!n) return t(item.text);
  return `${notificationText(n, t)}${n.group ? ` ${n.group.title}` : ""}.`;
}

function ItemAction({ item }: { item: ActivityItem }) {
  const t = useT();
  const n = item.notification;
  if (n?.kind === "friend_request" && n.actor && n.ref_id) {
    return <FriendButton otherId={n.actor.id} state="incoming" friendshipId={n.ref_id} className="pk-act pk-act--primary" />;
  }
  if (n?.kind === "friend_accepted" && n.actor) {
    return <MessageButton otherId={n.actor.id} className="pk-act" label={t("Message")} />;
  }
  if (n?.kind === "group_invite" && n.group && n.ref_id) return <InviteAnswer groupId={n.group.id} inviteId={n.ref_id} />;
  if (!item.action || !item.href) return null;
  return (
    <Link href={item.href} className={cn("pk-act", item.primary && "pk-act--primary")}>
      {t(item.action)}
    </Link>
  );
}

/** The notifications panel's body: filter chips, sent requests, then this month and earlier. */
export function ActivityList({ feed, onFriends }: { feed: ActivityFeed | null; onFriends: () => void }) {
  const t = useT();
  const [filter, setFilter] = useState<"all" | ActivityKind>("all");
  const items = (feed?.items ?? []).filter((i) => filter === "all" || i.kind === filter);
  const thisMonth = monthKey(new Date().toISOString());
  const groups = [
    { title: "This month", items: items.filter((i) => i.at && monthKey(i.at) === thisMonth) },
    { title: "Earlier", items: items.filter((i) => !i.at || monthKey(i.at) !== thisMonth) },
  ].filter((g) => g.items.length);
  const sent = feed?.sent ?? [];
  const incoming = feed?.incoming ?? [];
  const lead = incoming.length ? incoming : sent;
  const showSent = feed !== null && (filter === "all" || filter === "people");

  return (
    <>
      <div role="group" aria-label={t("Show")} className="pk-nchips">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            aria-pressed={filter === f.key}
            className={cn("pk-nchip", filter === f.key && "is-on")}
            onClick={() => setFilter(f.key)}
          >
            {t(f.label)}
          </button>
        ))}
      </div>
      <div className="pk-nlist">
        {feed === null && <p className="pk-nlist__empty">{t("Loading")}</p>}
        {showSent && (
          <button type="button" className="pk-nsent" onClick={onFriends}>
            <span className="pk-nsent__faces" aria-hidden>
              {lead.slice(0, 2).map((p, i) => (
                <span key={p.id} className={cn("pk-nsent__face", i === 1 && "is-back")}>
                  {p.avatar ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.avatar} alt="" />
                  ) : (
                    initials(p.name)
                  )}
                </span>
              ))}
              {lead.length === 0 && (
                <span className="pk-nsent__face">
                  <UserPlus className="h-4 w-4" />
                </span>
              )}
            </span>
            <span className="pk-nsent__text">
              <b>{incoming.length ? t("Friend requests") : sent.length ? t("Friend requests sent") : t("Find friends")}</b>
              <small>
                {incoming.length
                  ? incoming.length === 1
                    ? t(`${incoming[0].name} wants to be friends`)
                    : t(`${incoming[0].name} and ${incoming.length - 1} more want to be friends`)
                  : sent.length
                    ? sent.length === 1
                      ? sent[0].name
                      : `${sent[0].name} ${t("and")} ${sent.length - 1} ${t(sent.length === 2 ? "other" : "others")}`
                    : t("Search players and see your friends")}
              </small>
            </span>
            {incoming.length > 0 && <span className="pk-nsent__dot" aria-hidden />}
            <ChevronRight className="h-4 w-4 pk-nsent__go" aria-hidden />
          </button>
        )}
        {groups.map((g) => (
          <section key={g.title} className="pk-ngroup">
            <h3>{t(g.title)}</h3>
            {g.items.map((item) => {
              const Icon = ICONS[item.icon];
              return (
                <div key={item.id} className="pk-nitem">
                  <span className={cn("pk-nitem__chip", `is-${item.kind}`, item.icon === "check" && "is-check")}>
                    <Icon className="h-5 w-5" strokeWidth={1.8} aria-hidden />
                  </span>
                  <p className="pk-nitem__text">
                    <b>{item.who}</b> {activityText(item, t)}
                    {item.at && <span className="pk-nitem__when"> {activityDate(item.at)}</span>}
                  </p>
                  <span className="pk-nitem__act">
                    <ItemAction item={item} />
                  </span>
                </div>
              );
            })}
          </section>
        ))}
        {feed !== null && groups.length === 0 && filter !== "all" && filter !== "people" && <p className="pk-nlist__empty">{t("Nothing here yet.")}</p>}
      </div>
    </>
  );
}
