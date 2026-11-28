import { requireRole } from "@/lib/auth/require-role";
import { getFriendships } from "@/lib/data/messages";
import { getConsoleCounts } from "@/lib/data/player";
import { getMyGroup } from "@/lib/data/groups";
import { getNetwork } from "@/lib/data/network";
import { NetworkClient, type NetworkView } from "./network-client";

export const metadata = { title: "My network" };

const VIEWS: NetworkView[] = ["home", "friends", "groups", "events"];

/** Friends and groups in one place: find people, answer requests, discover. */
export default async function NetworkPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const { user, profile } = await requireRole("player");
  const { view } = await searchParams;
  const [friends, counts, network, myGroup] = await Promise.all([
    getFriendships(user.id),
    getConsoleCounts(user.id),
    getNetwork(user.id),
    getMyGroup(user.id),
  ]);
  return (
    <NetworkClient
      profile={profile}
      friends={friends}
      counts={counts}
      network={network}
      myGroup={myGroup ? { id: myGroup.id, title: myGroup.title, current_players: myGroup.current_players, max_players: myGroup.max_players } : null}
      initialView={VIEWS.includes(view as NetworkView) ? (view as NetworkView) : "home"}
    />
  );
}
