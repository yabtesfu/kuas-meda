import { createClient } from "@/lib/supabase/server";
import { AdminShell } from "@/components/admin/admin-shell";

/**
 * Every admin screen renders inside the console shell: sticky sidebar on the
 * left, mist canvas on the right. The unassigned-field count feeds the warning
 * pill next to "Fields" in the sidebar. Role enforcement stays in each page
 * (requireRole), and RLS means this query returns nothing for non-admins.
 */
export default async function AdminSectionLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let unassigned = 0;
  const supabase = await createClient();
  if (supabase) {
    const { data } = await supabase.from("fields").select("id, operator_id");
    const rows = (data as { id: string; operator_id: string | null }[] | null) ?? [];
    unassigned = rows.filter((f) => !f.operator_id).length;
  }

  return <AdminShell fieldsBadge={unassigned}>{children}</AdminShell>;
}
