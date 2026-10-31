import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/require-role";
import { getConsoleCounts } from "@/lib/data/player";
import { getConversation, getConversations } from "@/lib/data/messages";
import { MessagesClient } from "../messages-client";

export const metadata = { title: "Messages" };

/** One conversation open beside the list. RLS returns nothing for a chat the player is not in. */
export default async function ConversationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { user, profile } = await requireRole("player");
  const [active, conversations, counts] = await Promise.all([
    getConversation(id, user.id),
    getConversations(user.id),
    getConsoleCounts(user.id),
  ]);
  if (!active) notFound();
  return (
    <MessagesClient
      profile={profile}
      duesOwed={counts.duesOwed}
      notifCount={counts.notifCount}
      friendRequests={counts.friendRequests}
      unreadMessages={counts.unreadMessages}
      conversations={conversations}
      active={active}
    />
  );
}
