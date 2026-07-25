import { requireRole } from "@/lib/auth/require-role";
import { getApplicationsForPlayer } from "@/lib/data/groups";
import { ApplicationsList } from "./applications-client";

/** A player's own applications. Players only (server gate + RLS). */
export default async function ApplicationsPage() {
  const { user } = await requireRole("player");
  const applications = await getApplicationsForPlayer(user.id);
  return <ApplicationsList applications={applications} />;
}
