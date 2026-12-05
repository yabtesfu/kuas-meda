import { requireRole } from "@/lib/auth/require-role";
import { todayKey } from "@/lib/utils";
import { getAuditLog } from "@/lib/data/admin";
import AdminActivityClient from "./activity-client";

export const metadata = { title: "Activity log" };

/**
 * Admin → Activity log. Every change the audit_log triggers recorded, newest
 * first, filtered by record type or by the person who made it.
 */
export default async function AdminActivityPage({
  searchParams,
}: {
  searchParams: Promise<{ table?: string; actor?: string; before?: string }>;
}) {
  await requireRole("admin");
  const { table, actor, before } = await searchParams;
  const page = await getAuditLog({ table, actor, before: Number(before) || undefined });
  return <AdminActivityClient page={page} table={table ?? ""} actor={actor ?? ""} today={todayKey()} />;
}
