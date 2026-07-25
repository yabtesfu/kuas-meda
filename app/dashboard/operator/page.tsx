import { requireRole } from "@/lib/auth/require-role";
import OperatorDashboard from "./operator-client";

/**
 * Field operator dashboard. Server-side gate: only field operators get in.
 * Players and admins are bounced to their own dashboard; signed-out to /login.
 */
export default async function OperatorDashboardPage() {
  await requireRole("field_operator");
  return <OperatorDashboard />;
}
