import { requireApprovedOperator } from "@/lib/auth/require-role";
import {
  getOperatorReports,
  getPlayersOnOperatorFields,
} from "@/lib/data/operator";
import OperatorReportsClient from "./reports-client";

export const metadata = { title: "Escalations" };

/**
 * Field operator → Escalations.
 *
 * When a conflict on the pitch is beyond the operator (a fight, an insult, a
 * player who keeps causing trouble), they don't judge it themselves — they
 * report it here and an admin decides.
 */
export default async function OperatorReportsPage() {
  const { user } = await requireApprovedOperator();

  const [reports, players] = await Promise.all([
    getOperatorReports(user.id),
    getPlayersOnOperatorFields(user.id),
  ]);

  return <OperatorReportsClient reports={reports} players={players} />;
}
