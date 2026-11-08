import { requireRole } from "@/lib/auth/require-role";
import { getPlayerStats } from "@/lib/data/player";
import { getApplicationsForPlayer } from "@/lib/data/groups";
import MatchesClient from "./matches-client";

export const metadata = { title: "Matches" };

/** Every match the player has, and the applications they sent, in one place. */
export default async function PlayerMatchesPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { user, profile } = await requireRole("player");
  const { tab } = await searchParams;
  const [stats, applications] = await Promise.all([
    getPlayerStats(user.id, profile.created_at),
    getApplicationsForPlayer(user.id),
  ]);
  return (
    <MatchesClient
      profile={profile}
      stats={stats}
      applications={applications}
      initialTab={tab === "applications" ? "applications" : "matches"}
    />
  );
}
