import type { Metadata } from "next";
import Link from "next/link";
import { LifeBuoy } from "lucide-react";
import { getUserWithProfile } from "@/lib/auth/get-user";
import { getConsoleCounts } from "@/lib/data/player";
import { getServerT } from "@/lib/i18n-server";
import {
  PlayerShell,
  PlayerPageHead,
  PlayerFootNote,
} from "@/components/player/player-shell";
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
    const [{ duesOwed, notifCount }, { t }] = await Promise.all([
      getConsoleCounts(user.id),
      getServerT(),
    ]);
    return (
      <PlayerShell
        profile={profile}
        duesOwed={duesOwed}
        notifCount={notifCount}
        title="About us"
        titleAm="ስለ እኛ"
      >
        <PlayerPageHead
          title={t("About us", "ስለ እኛ")}
          actions={
            <Link href="/support" className="pk-ghostbtn">
              <LifeBuoy className="h-3.5 w-3.5" />
              {t("Contact support", "ድጋፍ ያግኙ")}
            </Link>
          }
        />
        <AboutContent inConsole />
        <PlayerFootNote />
      </PlayerShell>
    );
  }

  return <AboutContent />;
}
