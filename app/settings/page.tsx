import { requireRole } from "@/lib/auth/require-role";
import { getConsoleCounts } from "@/lib/data/player";
import { getPreferences } from "@/lib/data/preferences";
import { SettingsClient, type SettingsTab } from "./settings-client";

export const metadata = { title: "Settings" };

/** The player's settings: the account, football preferences, help and log out. */
export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { user, profile } = await requireRole("player");
  const { tab } = await searchParams;
  const [counts, { prefs, needsMigration }] = await Promise.all([getConsoleCounts(user.id), getPreferences(user.id)]);
  return (
    <SettingsClient
      profile={profile}
      prefs={prefs}
      needsMigration={needsMigration}
      initialTab={tab === "football" ? "football" : "account"}
      duesOwed={counts.duesOwed}
      notifCount={counts.notifCount}
      unreadMessages={counts.unreadMessages}
      friendRequests={counts.friendRequests}
    />
  );
}
