"use server";

import { requireRole } from "@/lib/auth/require-role";
import { getActivityFeed, type ActivityFeed } from "@/lib/data/activity";
import { getBookingsForPlayer } from "@/lib/data/bookings";
import { getMyGroup } from "@/lib/data/groups";
import { markNotificationsRead } from "@/app/messages/actions";

export interface RailSummary {
  group: { id: string; title: string; count: number; max: number; nextDate: string | null } | null;
  field: { id: string; name: string; subCity: string } | null;
}

/** The sidebar's Groups and Fields rows: the player's group and the field they booked last. */
export async function getRailSummary(): Promise<RailSummary> {
  const { user } = await requireRole("player");
  const [group, bookings] = await Promise.all([getMyGroup(user.id), getBookingsForPlayer(user.id)]);
  const booked = bookings.find((b) => b.field && b.status !== "cancelled");
  return {
    group: group
      ? {
          id: group.id,
          title: group.title,
          count: group.current_players,
          max: group.max_players,
          nextDate: group.next_match?.slot?.date ?? null,
        }
      : null,
    field: booked?.field ? { id: booked.field.id, name: booked.field.name, subCity: booked.field.sub_city } : null,
  };
}

/** The notifications panel's list. Opening it counts as reading the rows. */
export async function getActivity(markRead = false): Promise<ActivityFeed> {
  const { user, profile } = await requireRole("player");
  const feed = await getActivityFeed(user.id, profile);
  if (markRead && feed.items.some((i) => i.notification && !i.notification.read_at)) await markNotificationsRead();
  return feed;
}
