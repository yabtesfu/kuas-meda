import { requireRole } from "@/lib/auth/require-role";
import { getFeaturedGroup, getPlayerStats } from "@/lib/data/player";
import { getOwnStories } from "@/lib/data/stories";
import PlayerDashboard from "./player-client";

export const metadata = { title: "Overview" };

/**
 * Player overview. Server-side gate: only players get in. Every number on the
 * page comes from getPlayerStats, computed from the player's own rows; the
 * featured card is the one open group worth pointing them at right now.
 */
export default async function PlayerDashboardPage() {
  const { user, profile } = await requireRole("player");
  const [stats, featured, stories] = await Promise.all([
    getPlayerStats(user.id, profile.created_at),
    getFeaturedGroup(user.id),
    getOwnStories(user.id),
  ]);
  return <PlayerDashboard profile={profile} stats={stats} featured={featured} stories={stories} />;
}
