import { requireRole } from "@/lib/auth/require-role";
import { getConsoleCounts, getPlayerStats } from "@/lib/data/player";
import { SettingsClient } from "./settings-client";

export const metadata = { title: "Settings" };

/** The player's settings: the account, the community, help and log out. */
export default async function SettingsPage() {
  const { user, profile } = await requireRole("player");
  const [stats, counts] = await Promise.all([getPlayerStats(user.id, profile.created_at), getConsoleCounts(user.id)]);
  return (
    <SettingsClient
      profile={profile}
      attendancePct={stats.attendancePct}
      matchesPlayed={stats.matchesPlayed}
      duesOwed={counts.duesOwed}
      notifCount={counts.notifCount}
      unreadMessages={counts.unreadMessages}
      friendRequests={counts.friendRequests}
    />
  );
}
