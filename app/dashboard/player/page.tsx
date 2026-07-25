import { requireRole } from "@/lib/auth/require-role";
import PlayerDashboard from "./player-client";

/**
 * Player dashboard. Server-side gate: only players get in. Field operators and
 * admins are bounced to their own dashboard; signed-out users to /login.
 */
export default async function PlayerDashboardPage() {
  await requireRole("player");
  return <PlayerDashboard />;
}
