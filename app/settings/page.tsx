import { requireRole } from "@/lib/auth/require-role";
import { getConsoleCounts } from "@/lib/data/player";
import { getPreferences } from "@/lib/data/preferences";
import { SettingsClient, type SettingsSection } from "./settings-client";

export const metadata = { title: "Settings" };

const SECTIONS: SettingsSection[] = ["profile", "notifications", "football", "privacy", "blocked", "payments", "appearance"];

/** The player's settings: a grouped list beside the chosen section. */
export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ tab?: string; section?: string }> }) {
  const { user, profile } = await requireRole("player");
  const { tab, section } = await searchParams;
  const [counts, { prefs, needsMigration }] = await Promise.all([getConsoleCounts(user.id), getPreferences(user.id)]);
  // Older links used ?tab=football.
  const picked = tab === "football" ? "football" : SECTIONS.find((s) => s === section) ?? null;
  return (
    <SettingsClient
      profile={profile}
      prefs={prefs}
      needsMigration={needsMigration}
      initialSection={picked}
      duesOwed={counts.duesOwed}
      notifCount={counts.notifCount}
      unreadMessages={counts.unreadMessages}
      friendRequests={counts.friendRequests}
    />
  );
}
