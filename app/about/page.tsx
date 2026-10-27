import type { Metadata } from "next";
import Link from "next/link";
import { LifeBuoy } from "lucide-react";
import { getUserWithProfile } from "@/lib/auth/get-user";
import { getConsoleCounts } from "@/lib/data/player";
import { getServerT } from "@/lib/i18n-server";
import {
  PlayerShell,
  PlayerPageHead,
} from "@/components/player/player-shell";
import { AboutContent } from "@/components/about-content";
import { AboutStory } from "@/components/about-story";
import { AboutDoors } from "@/components/about-doors";

export const metadata: Metadata = {
  title: "About",
  description:
    "How Kuas Meda helps players, organizers, and field operators in Addis Ababa manage football fields fairly.",
};

/**
 * About. Guests get the public page; a player stays inside their console so
 * the rail never disappears on the way here and back, and the page closes on
 * the player's own doors instead of the guest's invitation to sign up.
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
        <div className="about-shopify-type overflow-hidden rounded-[1.25rem]">
          <AboutStory />
        </div>
        <AboutDoors
          title={t("Your next game is a few taps away.", "የሚቀጥለው ጨዋታዎ በጥቂት ጠቅታዎች ርቀት ላይ ነው።")}
          text={t(
            "Browse the fields near you, or find a group that needs one more player.",
            "በአቅራቢያዎ ያሉ ሜዳዎችን ይመልከቱ፣ ወይም አንድ ተጫዋች የሚፈልግ ቡድን ያግኙ።",
          )}
          primary={{ href: "/fields", label: t("Browse fields", "ሜዳዎችን ይመልከቱ") }}
          secondary={{ href: "/groups", label: t("Find a group", "ቡድን ያግኙ") }}
        />
      </PlayerShell>
    );
  }

  return <AboutContent />;
}
