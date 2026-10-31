import { requireRole } from "@/lib/auth/require-role";
import { getFriendships } from "@/lib/data/messages";
import { getConsoleCounts } from "@/lib/data/player";
import { FriendsClient } from "./friends-client";

export const metadata = { title: "Friends" };

/** Friends: find players, answer requests, see who is waiting on you. */
export default async function FriendsPage() {
  const { user, profile } = await requireRole("player");
  const [friends, counts] = await Promise.all([getFriendships(user.id), getConsoleCounts(user.id)]);
  return <FriendsClient profile={profile} friends={friends} counts={counts} />;
}
