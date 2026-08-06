import { requireRole } from "@/lib/auth/require-role";
import { getAllProfiles } from "@/lib/data/admin";
import AdminUsersClient from "./users-client";

export const metadata = { title: "Users" };

/** Admin → Users. Every registered account, with ban / unban controls. */
export default async function AdminUsersPage() {
  const { user } = await requireRole("admin");
  const profiles = await getAllProfiles();
  return <AdminUsersClient profiles={profiles} currentAdminId={user.id} />;
}
