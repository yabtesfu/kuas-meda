import { requireRole } from "@/lib/auth/require-role";
import { getConsoleCounts, getPlayerStats } from "@/lib/data/player";
import { MoreClient } from "./more-client";

export const metadata = { title: "More" };

/** The last door in the player rail: the account, the community, help and log out. */
export default async function MorePage() {
  const { user, profile } = await requireRole("player");
  const [stats, counts] = await Promise.all([getPlayerStats(user.id, profile.created_at), getConsoleCounts(user.id)]);
  return (
    <MoreClient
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
