import type { Metadata } from "next";
import { getUserWithProfile } from "@/lib/auth/get-user";
import { getConsoleCounts } from "@/lib/data/player";
import { PlayerShell } from "@/components/player/player-shell";
import { SupportTemplate } from "@/components/support-template";

export const metadata: Metadata = {
  title: "Support",
  description:
    "Get help with Kuas Meda bookings, groups, payments, accounts, and field listings.",
};

/**
 * Support. Guests get the standalone dark canvas; a player stays inside their
 * console, the same way the operator console hosts this page, so the rail
 * never disappears on the way here and back.
 */
export default async function SupportPage() {
  const { user, profile } = await getUserWithProfile();

  if (profile?.role === "player" && user) {
    const { duesOwed, notifCount } = await getConsoleCounts(user.id);
    return (
      <PlayerShell
        profile={profile}
        duesOwed={duesOwed}
        notifCount={notifCount}
        title="Support"
        titleAm="ድጋፍ"
      >
        <SupportTemplate embedded />
      </PlayerShell>
    );
  }

  return <SupportTemplate />;
}
