import { requireRole } from "@/lib/auth/require-role";
import { SupportTemplate } from "@/components/support-template";

export const metadata = { title: "Support" };

/**
 * Field operator → Support.
 *
 * The public support form, rendered inside the operator console so the
 * chrome never changes on the way there and back. Everyday app issues go
 * here; disputes and appeals go through "Reach the admin" instead. Open to
 * every operator, approved or still waiting.
 */
export default async function OperatorSupportPage() {
  await requireRole("field_operator");
  return <SupportTemplate embedded />;
}
