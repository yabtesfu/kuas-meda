import { requireRole } from "@/lib/auth/require-role";
import {
  getUpcomingGroupsForPlayer,
  getApplicationsForPlayer,
  getDuesForPlayer,
  getRemovalsForPlayer,
} from "@/lib/data/groups";
import PlayerDashboard from "./player-client";

export const metadata = { title: "Player dashboard" };

/**
 * Player dashboard. Server-side gate: only players get in. Loads their profile,
 * upcoming matches, applications, monthly dues, and any squad they were
 * removed from (with the reason, so it's never a mystery).
 */
export default async function PlayerDashboardPage() {
  const { user, profile } = await requireRole("player");

  const [upcoming, applications, dues, removals] = await Promise.all([
    getUpcomingGroupsForPlayer(user.id),
    getApplicationsForPlayer(user.id),
    getDuesForPlayer(user.id),
    getRemovalsForPlayer(user.id),
  ]);

  return (
    <PlayerDashboard
      profile={profile}
      upcoming={upcoming}
      applications={applications}
      dues={dues}
      removals={removals}
    />
  );
}
