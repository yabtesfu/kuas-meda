import { requireRole } from "@/lib/auth/require-role";
import { getConsoleCounts } from "@/lib/data/player";
import { getConversations } from "@/lib/data/messages";
import { MessagesClient } from "./messages-client";

export const metadata = { title: "Messages" };

/** A player's conversations. Players only (server gate + RLS). */
export default async function MessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ blocked?: string }>;
}) {
  const { user, profile } = await requireRole("player");
  const [conversations, counts, params] = await Promise.all([
    getConversations(user.id),
    getConsoleCounts(user.id),
    searchParams,
  ]);
  return (
    <MessagesClient
      profile={profile}
      duesOwed={counts.duesOwed}
      notifCount={counts.notifCount}
      friendRequests={counts.friendRequests}
      unreadMessages={counts.unreadMessages}
      conversations={conversations}
      blocked={params.blocked === "1"}
    />
  );
}
