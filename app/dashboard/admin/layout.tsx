import localFont from "next/font/local";
import { createClient } from "@/lib/supabase/server";
import { AdminShell } from "@/components/admin/admin-shell";
import { AdminSessionGuard } from "@/components/admin/admin-session-guard";
import { getAdminNotifications } from "@/lib/data/notifications";

// The landing's display face, for the console's section titles.
const walpay = localFont({
  src: "../../fonts/walpay-tight.woff2",
  variable: "--font-walpay",
  weight: "100 900",
  display: "swap",
});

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
    <AdminShell fieldsBadge={unassigned} notifications={notifications} fontClassName={walpay.variable}>
      <AdminSessionGuard />
      {children}
    </AdminShell>
  );
}
