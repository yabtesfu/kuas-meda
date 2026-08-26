import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/require-role";
import { getAdminUserDetail } from "@/lib/data/admin";
import AdminUserProfileClient from "./user-profile-client";

export const metadata = { title: "User profile" };

/**
 * Admin → Users → one user, in full: their avatar (viewable full-frame and
 * saveable), stories, the comments they've written and received, disputes
 * involving them, and the moderation controls — ban / lift ban, promote a
 * player to field operator, demote an operator back to player.
 */
export default async function AdminUserProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { user } = await requireRole("admin");
  const { id } = await params;

  const detail = await getAdminUserDetail(id);
  if (!detail) notFound();

  return <AdminUserProfileClient detail={detail} currentAdminId={user.id} />;
}
