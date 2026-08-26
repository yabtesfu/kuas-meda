import { requireRole } from "@/lib/auth/require-role";
import { getPlayerStats } from "@/lib/data/player";
import PlayerDashboard from "./player-client";

export const metadata = { title: "Overview" };

/**
 * Player overview. Server-side gate: only players get in. Every number on the
 * page comes from getPlayerStats, computed from the player's own rows.
 */
export default async function PlayerDashboardPage() {
  const { user, profile } = await requireRole("player");
  const stats = await getPlayerStats(user.id, profile.created_at);
  return <PlayerDashboard profile={profile} stats={stats} />;
}
