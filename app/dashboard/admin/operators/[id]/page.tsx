import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/require-role";
import { getOperatorDetail } from "@/lib/data/admin";
import OperatorProfileClient from "./operator-profile-client";

export const metadata = { title: "Field operator" };

/**
 * A field operator's public profile, as the admin sees it: who they are, the
 * fields they run, the photos they have posted, and every review players have
 * left — plus the approve / suspend / demote controls in one place.
 *
 * 404s for any id that is not an approved-or-pending field operator, so a
 * player's id can't be dressed up as an operator page.
 */
export default async function AdminOperatorProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireRole("admin");

  const { id } = await params;
  const detail = await getOperatorDetail(id);
  if (!detail) notFound();

  return <OperatorProfileClient detail={detail} />;
}
