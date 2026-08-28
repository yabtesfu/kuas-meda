import type { Metadata } from "next";
import { getUserWithProfile } from "@/lib/auth/get-user";
import { getConsoleCounts } from "@/lib/data/player";
import { PlayerShell, PlayerFootNote } from "@/components/player/player-shell";
import { AboutContent } from "@/components/about-content";

export const metadata: Metadata = {
  title: "About",
  description:
    "How Kuas Meda helps players, organizers, and field operators in Addis Ababa manage football fields fairly.",
};

/**
 * About. Guests get the public page; a player stays inside their console so
 * the rail never disappears on the way here and back.
 */
export default async function AboutPage() {
  const { user, profile } = await getUserWithProfile();

  if (profile?.role === "player" && user) {
    const { duesOwed, notifCount } = await getConsoleCounts(user.id);
    return (
      <PlayerShell
        profile={profile}
        duesOwed={duesOwed}
        notifCount={notifCount}
        title="About us"
        titleAm="ስለ እኛ"
      >
        <AboutContent embedded />
        <PlayerFootNote />
      </PlayerShell>
    );
  }

  return <AboutContent />;
}
