import { requireRole } from "@/lib/auth/require-role";
import { getBookingsForPlayer } from "@/lib/data/bookings";
import { getFieldsForBrowse } from "@/lib/data/fields";
import { getApplicationsForPlayer, getExploreGroups, getMyGroup } from "@/lib/data/groups";
import { getPlayerStats } from "@/lib/data/player";
import { getPreferences } from "@/lib/data/preferences";
import PlayerDashboard from "./player-client";

export const metadata = { title: "Home" };

/**
 * Player overview. The server gate lets only players in. Every number on the
 * page comes from the player's own rows; the open groups and the browse
 * directory feed the picks and the nearby fields.
 */
export default async function PlayerDashboardPage() {
  const { user, profile } = await requireRole("player");
  const [stats, { prefs }, applications, bookings, fields, openGroups, myGroup] = await Promise.all([
    getPlayerStats(user.id, profile.created_at),
    getPreferences(user.id),
    getApplicationsForPlayer(user.id),
    getBookingsForPlayer(user.id),
    getFieldsForBrowse(),
    getExploreGroups(),
    getMyGroup(user.id),
  ]);
  return (
    <PlayerDashboard
      profile={profile}
      stats={stats}
      prefs={prefs}
      applications={applications}
      bookings={bookings}
      fields={fields}
      openGroups={openGroups}
      myGroup={myGroup}
    />
  );
}
