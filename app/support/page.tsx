import type { Metadata } from "next";
import { Mail } from "lucide-react";
import { getUserWithProfile } from "@/lib/auth/get-user";
import { getConsoleCounts } from "@/lib/data/player";
import { getServerT } from "@/lib/i18n-server";
import {
  PlayerShell,
  PlayerPageHead,
} from "@/components/player/player-shell";
import { SupportTemplate } from "@/components/support-template";

export const metadata: Metadata = {
  title: "Support",
  description:
    "Get help with Kuas Meda bookings, groups, payments, accounts, and field listings.",
};

const SUPPORT_EMAIL = "ethiookuasmeda@gmail.com";

/**
 * Support. Guests get the standalone dark canvas; a player stays inside their
 * console, the same way the operator console hosts this page, so the rail
 * never disappears on the way here and back.
 */
export default async function SupportPage() {
  const { user, profile } = await getUserWithProfile();

  if (profile?.role === "player" && user) {
    const [{ duesOwed, notifCount, friendRequests }, { t }] = await Promise.all([
      getConsoleCounts(user.id),
      getServerT(),
    ]);
    return (
      <PlayerShell
        profile={profile}
        duesOwed={duesOwed}
        notifCount={notifCount}
        friendRequests={friendRequests}
        title="Support"
        titleAm="ድጋፍ"
      >
        <PlayerPageHead
          title={t("Support", "ድጋፍ")}
          actions={
            <a href={`mailto:${SUPPORT_EMAIL}`} className="pk-ghostbtn">
              <Mail className="h-3.5 w-3.5" />
              {t("Email us", "ኢሜይል ይላኩልን")}
            </a>
          }
        />
        <SupportTemplate embedded />
      </PlayerShell>
    );
  }

  return <SupportTemplate />;
}
