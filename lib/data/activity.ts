import { getDuesForPlayer, getMyGroup, type ExploreGroup } from "@/lib/data/groups";
import { getFriendships, type FriendRows } from "@/lib/data/messages";
import { getPlayerNotifications } from "@/lib/data/notifications";
import { getPlayerStats, type PlayerStats } from "@/lib/data/player";
import { achievementsFor, isDone } from "@/components/player/achievements";
import { todayInAddis } from "@/lib/fields/availability";
import type { Notification, Profile } from "@/types/database";

export interface FriendEntry {
  /** The player's id; `name` and the rest describe them. */
  id: string;
  friendshipId: string;
  name: string;
  username: string | null;
  avatar: string | null;
}

export type ActivityKind = "people" | "group" | "money" | "award";

export interface ActivityItem {
  id: string;
  kind: ActivityKind;
  icon: "calendar" | "award" | "money" | "people" | "check" | "group";
  /** The bold subject, then the rest of the line. */
  who: string;
  text: string;
  /** ISO time, or null when the record keeps no date (awards). */
  at: string | null;
  href?: string;
  action?: string;
  primary?: boolean;
  /** Birr, for dues. */
  amount?: number;
  /** The notification row behind it, so the panel can answer requests and invites in place. */
  notification?: Notification;
}

export interface ActivityFeed {
  items: ActivityItem[];
  /** Friend requests the player sent that wait for an answer. */
  sent: FriendEntry[];
  /** Friend requests waiting on the player. */
  incoming: FriendEntry[];
  /** Accepted friends. */
  friends: FriendEntry[];
  needsMigration: boolean;
}

const NOTE_KIND: Record<Notification["kind"], ActivityKind> = {
  friend_request: "people",
  friend_accepted: "people",
  group_invite: "group",
  application_accepted: "group",
  application_declined: "group",
  application_withdrawn: "group",
  member_removed: "group",
  match_booked: "group",
  callup_reminder: "group",
};

/** Monday of the Addis week holding `ymd`, as yyyy-mm-dd. */
function weekStart(ymd: string): string {
  const d = new Date(`${ymd}T00:00:00Z`);
  const back = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - back);
  return d.toISOString().slice(0, 10);
}

/**
 * Everything the bell and Home's Activity column list, newest first. Each item
 * comes from a row the player has: notifications, dues marked paid, badges the
 * record has earned, the player's group and the day they joined.
 */
export async function getActivityFeed(
  userId: string,
  profile: Profile,
  /** Rows the caller already loaded, so the page does not read them twice. */
  pre: { stats?: PlayerStats; group?: ExploreGroup | null; friends?: FriendRows } = {},
): Promise<ActivityFeed> {
  const [notes, dues, friends, stats, group] = await Promise.all([
    getPlayerNotifications(30),
    getDuesForPlayer(userId),
    pre.friends ?? getFriendships(userId),
    pre.stats ?? getPlayerStats(userId, profile.created_at),
    pre.group !== undefined ? pre.group : getMyGroup(userId),
  ]);

  const items: ActivityItem[] = [];

  const noMatch = groupWithoutMatch(group);
  if (noMatch) items.push(noMatch);

  for (const n of notes.rows) {
    const name = n.actor?.full_name ?? "A player";
    const people = NOTE_KIND[n.kind] === "people";
    items.push({
      id: `n${n.id}`,
      kind: NOTE_KIND[n.kind],
      icon: people ? "people" : n.kind === "match_booked" || n.kind === "callup_reminder" ? "calendar" : "group",
      who: name,
      text: "",
      at: n.created_at,
      href:
        people && n.actor
          ? `/players/${n.actor.username ?? n.actor.id}`
          : n.group
            ? `/groups/${n.group.id}`
            : "/dashboard/player?panel=friends",
      action: n.kind === "friend_accepted" ? "Message" : n.group && n.kind !== "group_invite" ? "View" : undefined,
      notification: n,
    });
  }

  for (const d of dues) {
    if (d.status !== "paid") continue;
    items.push({
      id: `d${d.id}`,
      kind: "money",
      icon: "money",
      who: d.group?.title ?? "Group",
      text: `monthly dues paid, ${Number(d.amount).toLocaleString("en-US")} Br.`,
      at: d.marked_at ?? d.created_at,
      amount: Number(d.amount),
      href: "/dashboard/player/payments",
      action: "Receipt",
    });
  }

  for (const a of achievementsFor(profile, stats).filter(isDone)) {
    items.push({
      id: `a${a.key}`,
      kind: "award",
      icon: "award",
      who: a.title[0],
      text: `unlocked. ${a.desc[0]}.`,
      at: null,
      href: "/profile?tab=awards",
      action: "View",
    });
  }

  items.push({
    id: "joined",
    kind: "group",
    icon: "check",
    who: "Welcome to Kuas Meda.",
    text: "Book a field or join a group to get playing.",
    at: profile.created_at,
  });

  // Dated rows newest first; undated awards sit just above the welcome line.
  items.sort((a, b) => {
    if (a.id === "joined") return 1;
    if (b.id === "joined") return -1;
    if (!a.at) return b.at ? 1 : 0;
    if (!b.at) return -1;
    return b.at.localeCompare(a.at);
  });

  return {
    items,
    sent: friends.outgoing.map(entry),
    incoming: friends.incoming.map(entry),
    friends: friends.friends.map(entry),
    needsMigration: notes.needsMigration,
  };
}

const entry = (f: FriendRows["friends"][number]): FriendEntry => ({
  id: f.player.id,
  friendshipId: f.friendship.id,
  name: f.player.full_name,
  username: f.player.username ?? null,
  avatar: f.player.avatar_url ?? null,
});

/** The player's group, when nothing is booked for it this week. */
function groupWithoutMatch(group: ExploreGroup | null): ActivityItem | null {
  if (!group || group.status === "deleted") return null;
  const today = todayInAddis();
  const monday = weekStart(today);
  const date = group.next_match?.slot?.date;
  if (date && weekStart(date) === monday) return null;
  return {
    id: `g${group.id}`,
    kind: "group",
    icon: "calendar",
    who: group.title,
    text: "has no match booked this week.",
    at: `${today}T00:00:00+03:00`,
    href: "/fields",
    action: "Book",
    primary: true,
  };
}
