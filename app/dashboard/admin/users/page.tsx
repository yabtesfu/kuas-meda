import { requireRole } from "@/lib/auth/require-role";
import { getAllProfiles } from "@/lib/data/admin";
import type { UserRole } from "@/types/database";
import AdminUsersClient from "./users-client";

export const metadata = { title: "Users" };

const ROLES: UserRole[] = ["player", "field_operator", "admin"];

/**
 * Admin → Users. Every registered account, with ban / unban controls.
 * Deep-linkable filters: /dashboard/admin/users?status=banned opens straight
 * onto the banned accounts (the overview's "Banned accounts" tile points here).
 */
export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; role?: string; q?: string }>;
}) {
  const { user } = await requireRole("admin");
  const params = await searchParams;
  const profiles = await getAllProfiles();

  const initialStatus =
    params.status === "banned" || params.status === "active"
      ? params.status
      : "all";
  const initialRole = ROLES.includes(params.role as UserRole)
    ? (params.role as UserRole)
    : "all";
  const initialQuery =
    typeof params.q === "string" ? params.q.slice(0, 80) : "";

  return (
    <AdminUsersClient
      profiles={profiles}
      currentAdminId={user.id}
      initialStatus={initialStatus}
      initialRole={initialRole}
      initialQuery={initialQuery}
    />
  );
}
