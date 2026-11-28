import { notFound } from "next/navigation";
import { PlayerShell } from "@/components/player/player-shell";
import {
  getActiveGroupOf,
  getGroupPage,
  getMyGroup,
  getRatingsAboutPlayers,
  getRatingsForGroup,
} from "@/lib/data/groups";
import { getConversation, getFriendships, getFriendStates } from "@/lib/data/messages";
import { getBookableFieldsWithAvailableSlots } from "@/lib/data/fields";
import { getConsoleCounts } from "@/lib/data/player";
import { getPreferences } from "@/lib/data/preferences";
import { computeMatchBreakdown, computeMatchScore } from "@/lib/match-score";
import type { CallupInfo } from "@/components/player/group-chat";
import type { GroupMatch, Profile } from "@/types/database";
import { GroupTabs, type GroupTab } from "./group-tabs";

/** Now in Addis Ababa as "yyyy-mm-ddTHH:mm", the shape slot keys compare to. */
function nowInAddis(): string {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Africa/Addis_Ababa",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  })
    .format(new Date())
    .replace(" ", "T");
}

/**
 * A group's page for a player: the data the four tabs need, cut to the
 * viewer's role. Owners and admins also get their friends to invite, the
 * fields to book on, and the applicants' reputations.
 */
export async function PlayerGroupPage({ id, profile, tab }: { id: string; profile: Profile; tab: GroupTab }) {
  const page = await getGroupPage(id, profile.id);
  if (!page) notFound();
  const { group, role } = page;
  const manager = role === "captain" || role === "admin";
  const now = nowInAddis();

  const [counts, myGroup, groupRatings, friendships, bookFields, applicantRatings, chat] = await Promise.all([
    getConsoleCounts(profile.id),
    role ? Promise.resolve(null) : getMyGroup(profile.id),
    getRatingsForGroup(group.id),
    manager ? getFriendships(profile.id) : Promise.resolve(null),
    manager ? getBookableFieldsWithAvailableSlots() : Promise.resolve([]),
    manager ? getRatingsAboutPlayers(page.applications.map((a) => a.player_id)) : Promise.resolve([]),
    role && page.conversationId ? getConversation(page.conversationId, profile.id) : Promise.resolve(null),
  ]);

  const activeMembers = page.members.filter((m) => m.status === "active");
  const friends = friendships?.friends.map((f) => f.player) ?? [];
  const [groupOf, friendStates] = await Promise.all([
    getActiveGroupOf(friends.map((f) => f.id)),
    getFriendStates(profile.id, activeMembers.map((m) => m.player_id).filter((p) => p !== profile.id)),
  ]);
  const invited = new Set(page.invites.map((i) => i.player_id));
  const inviteFriends = friends.map((player) => ({
    player,
    inGroup: groupOf[player.id] === group.id ? "this" : groupOf[player.id] ? "other" : null,
    invited: invited.has(player.id),
  })) as { player: Profile; inGroup: "this" | "other" | null; invited: boolean }[];

  const callup = (m: GroupMatch): CallupInfo => {
    const responses = m.responses ?? [];
    return {
      date: m.slot?.date ?? "",
      start: m.slot?.start_time ?? "",
      end: m.slot?.end_time ?? "",
      fieldName: m.field?.name ?? group.field?.name ?? "",
      status: m.status,
      started: `${m.slot?.date}T${m.slot?.start_time?.slice(0, 5)}` <= now,
      inCount: responses.filter((r) => r.response === "in").length,
      outCount: responses.filter((r) => r.response === "out").length,
      memberCount: activeMembers.length,
      mine: responses.find((r) => r.player_id === profile.id)?.response ?? null,
    };
  };
  const callups = Object.fromEntries([...page.upcoming, ...page.played, ...page.cancelled].map((m) => [m.id, callup(m)]));

  const next = page.upcoming[0] ?? null;
  const { prefs } = await getPreferences(profile.id);
  const matchContext = { prefs, startTime: next?.slot?.start_time ?? null, field: group.field };
  const score = computeMatchScore(profile, group, matchContext);
  const breakdown = computeMatchBreakdown(profile, group, matchContext);
  const names = Object.fromEntries(page.members.map((m) => [m.player_id, m.player?.full_name ?? ""]));

  return (
    <PlayerShell
      profile={profile}
      duesOwed={counts.duesOwed}
      notifCount={counts.notifCount}
      unreadMessages={counts.unreadMessages}
      friendRequests={counts.friendRequests}
      title={group.title}
    >
      <GroupTabs
        initialTab={tab}
        viewer={profile}
        page={page}
        callups={callups}
        friendStates={friendStates}
        inviteFriends={inviteFriends}
        bookFields={bookFields}
        applicantRatings={applicantRatings}
        myRatings={groupRatings.filter((r) => r.rated_by === profile.id)}
        myApplication={page.applications.find((a) => a.player_id === profile.id) ?? null}
        inAnotherGroup={!!myGroup && myGroup.id !== group.id}
        score={score}
        breakdown={breakdown}
        chat={chat ? { conversationId: chat.conversation.id, messages: chat.messages, names } : null}
      />
    </PlayerShell>
  );
}
