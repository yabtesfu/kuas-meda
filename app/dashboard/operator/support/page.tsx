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
  // Cancel the console canvas padding so the page runs edge to edge between
  // the controls row and the footer band, like the public route does.
  return (
    <div className="-mx-3 -mb-10 -mt-2 sm:-mx-6 lg:-mb-12 lg:-mt-6">
      <SupportTemplate embedded />
    </div>
  );
}
