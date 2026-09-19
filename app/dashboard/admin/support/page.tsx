import { requireRole } from "@/lib/auth/require-role";
import { SupportTemplate } from "@/components/support-template";

export const metadata = { title: "Support" };

/**
 * Admin console: Support.
 *
 * The public support form, rendered inside the admin console so the rail and
 * the controls stay where they were on the way there and back.
 */
export default async function AdminSupportPage() {
  await requireRole("admin");
  return <SupportTemplate embedded />;
}
