import { requireRole } from "@/lib/auth/require-role";
import {
  getUpcomingGroupsForPlayer,
  getApplicationsForPlayer,
} from "@/lib/data/groups";
import PlayerDashboard from "./player-client";

/**
 * Player dashboard. Server-side gate: only players get in. Loads the player's
 * real profile, upcoming matches (groups they're in), and applications.
 */
export default async function PlayerDashboardPage() {
  const { user, profile } = await requireRole("player");
  const [upcoming, applications] = await Promise.all([
    getUpcomingGroupsForPlayer(user.id),
    getApplicationsForPlayer(user.id),
  ]);

  return (
    <PlayerDashboard
      profile={profile}
      upcoming={upcoming}
      applications={applications}
    />
  );
}
