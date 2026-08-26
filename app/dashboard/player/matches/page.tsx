import { requireRole } from "@/lib/auth/require-role";
import { getPlayerStats } from "@/lib/data/player";
import MatchesClient from "./matches-client";

export const metadata = { title: "Matches" };

/** Every match the player has: upcoming first, then the full history. */
export default async function PlayerMatchesPage() {
  const { user, profile } = await requireRole("player");
  const stats = await getPlayerStats(user.id, profile.created_at);
  return <MatchesClient profile={profile} stats={stats} />;
}
