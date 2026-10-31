import type { Metadata } from "next";
import { getUserWithProfile } from "@/lib/auth/get-user";
import { getConsoleCounts } from "@/lib/data/player";
import { getServerT } from "@/lib/i18n-server";
import { PlayerShell, ChromeBell } from "@/components/player/player-shell";
import { AboutContent } from "@/components/about-content";

export const metadata: Metadata = {
  title: "About",
  description:
    "How Kuas Meda helps players, organizers, and field operators in Addis Ababa manage football fields fairly.",
};

/**
 * About. Guests get the public page; a player gets the same page inside their
 * console, with the bell over the hero in place of a page head, and the
 * player's doors instead of the guest's invitation to sign up.
 */
export default async function AboutPage() {
  const { user, profile } = await getUserWithProfile();

  if (profile?.role === "player" && user) {
    const [{ duesOwed, notifCount, friendRequests }, { t }] = await Promise.all([
      getConsoleCounts(user.id),
      getServerT(),
    ]);
    const browse = { href: "/fields", label: t("Browse fields", "ሜዳዎችን ይመልከቱ") };
    return (
      <PlayerShell
        profile={profile}
        duesOwed={duesOwed}
        notifCount={notifCount}
        friendRequests={friendRequests}
        title="About us"
        titleAm="ስለ እኛ"
      >
        <AboutContent
          embedded
          heroChrome={<ChromeBell />}
          doors={{
            primary: browse,
            secondary: { href: "/groups", label: t("Find a group", "ቡድን ያግኙ") },
            closing: browse,
          }}
        />
      </PlayerShell>
    );
  }

  return <AboutContent />;
}
