import { notFound, redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/require-role";
import { getPlayerPage } from "@/lib/data/players";
import { getConsoleCounts } from "@/lib/data/player";
import { PlayerPageClient } from "./player-page";

/**
 * Another player's profile. The handle is a username or an account id; the
 * database decides how much of the page this viewer gets.
 */
export default async function PlayerPage({ params }: { params: Promise<{ handle: string }> }) {
  const { user, profile } = await requireRole("player");
  const { handle } = await params;
  const [page, counts] = await Promise.all([getPlayerPage(handle), getConsoleCounts(user.id)]);
  if (!page) notFound();
  if (page.card.id === user.id) redirect("/profile");
  return <PlayerPageClient viewer={profile} page={page} counts={counts} />;
}
