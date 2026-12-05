import { requireRole } from "@/lib/auth/require-role";
import { getActivityFeed } from "@/lib/data/activity";
import { getFieldsForBrowse } from "@/lib/data/fields";
import { getMyGroup } from "@/lib/data/groups";
import { getConversations, getFriendships } from "@/lib/data/messages";
import { getPlayerStats } from "@/lib/data/player";
import { getPreferences } from "@/lib/data/preferences";
import PlayerDashboard from "./player-client";

export const metadata = { title: "Home" };

/**
 * Player home. The server gate lets only players in. Every number on the page
 * comes from the player's own rows and the live fields.
 */
export default async function PlayerDashboardPage() {
  const { user, profile } = await requireRole("player");
  const [stats, { prefs }, fields, myGroup, friends, conversations] = await Promise.all([
    getPlayerStats(user.id, profile.created_at),
    getPreferences(user.id),
    getFieldsForBrowse(),
    getMyGroup(user.id),
    getFriendships(user.id),
    getConversations(user.id),
  ]);
  const activity = await getActivityFeed(user.id, profile, { stats, group: myGroup, friends });
  // When each friend last wrote in a direct chat with the player.
  const lastWord: Record<string, string> = {};
  for (const c of conversations) if (c.other && c.last) lastWord[c.other.id] = c.last.created_at;
  return (
    <PlayerDashboard
      profile={profile}
      stats={stats}
      prefs={prefs}
      fields={fields}
      myGroup={myGroup}
      friends={friends}
      lastWord={lastWord}
      activity={activity}
    />
  );
}
