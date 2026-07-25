import { requireRole } from "@/lib/auth/require-role";
import { getOperatorFieldsWithSlots } from "@/lib/data/fields";
import OperatorDashboard from "./operator-client";

/**
 * Field operator dashboard. Server-side gate: only field operators get in.
 * Loads this operator's own fields + slots from Supabase.
 */
export default async function OperatorDashboardPage() {
  const { user } = await requireRole("field_operator");
  const fields = await getOperatorFieldsWithSlots(user.id);
  return <OperatorDashboard fields={fields} />;
}
