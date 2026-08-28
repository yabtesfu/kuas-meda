import { requireRole } from "@/lib/auth/require-role";
import { getApplicationsForPlayer } from "@/lib/data/groups";
import { getPlayerStats } from "@/lib/data/player";
import { ApplicationsList } from "./applications-client";

export const metadata = { title: "My applications" };

/** A player's own applications. Players only (server gate + RLS). */
export default async function ApplicationsPage() {
  const { user, profile } = await requireRole("player");
  const [applications, stats] = await Promise.all([
    getApplicationsForPlayer(user.id),
    getPlayerStats(user.id, profile.created_at),
  ]);
  return <ApplicationsList profile={profile} stats={stats} applications={applications} />;
}
