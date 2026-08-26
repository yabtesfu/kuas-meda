import { createClient } from "@/lib/supabase/server";
import { AdminShell } from "@/components/admin/admin-shell";
import { AdminSessionGuard } from "@/components/admin/admin-session-guard";
import { getAdminNotifications } from "@/lib/data/notifications";

/**
 * Every admin screen renders inside the console shell: sticky sidebar on the
 * left (app bar + bottom tabs on mobile), mist canvas on the right. The
 * unassigned-field count feeds the warning pill next to "Fields", and the
 * open support/operator/dispute queue feeds the notification bell. The session
 * guard is the UX half of the console's session policy (idle countdown +
 * polite sign-out); the enforced half (MFA step-up, max session age) lives
 * server-side in requireRole("admin"). Role enforcement stays in each page
 * (requireRole), and RLS means this query returns nothing for non-admins.
 */
export default async function AdminSectionLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const [fieldsRes, notifications] = await Promise.all([
    supabase?.from("fields").select("id, operator_id") ?? Promise.resolve(null),
    getAdminNotifications(),
  ]);
  const rows =
    (fieldsRes?.data as { id: string; operator_id: string | null }[] | null) ?? [];
  const unassigned = rows.filter((f) => !f.operator_id).length;

  return (
    <AdminShell fieldsBadge={unassigned} notifications={notifications}>
      <AdminSessionGuard />
      {children}
    </AdminShell>
  );
}
