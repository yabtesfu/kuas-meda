import { requireRole } from "@/lib/auth/require-role";
import { getConsoleCounts } from "@/lib/data/player";
import { getStoryArchive } from "@/lib/data/stories";
import { ArchiveClient } from "./archive-client";

export const metadata = { title: "Archive" };

/** Every story the player ever posted, live or long gone. Players only. */
export default async function ArchivePage() {
  const { user, profile } = await requireRole("player");
  const [archive, { duesOwed, notifCount, friendRequests }] = await Promise.all([
    getStoryArchive(user.id),
    getConsoleCounts(user.id),
  ]);
  return (
    <ArchiveClient profile={profile} archive={archive} duesOwed={duesOwed} notifCount={notifCount} friendRequests={friendRequests} />
  );
}
