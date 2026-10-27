import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/require-role";
import { getOwnStories, getStoryArchive } from "@/lib/data/stories";
import { getPlayerStats } from "@/lib/data/player";
import { getFriendships } from "@/lib/data/messages";
import { ProfileForm } from "./profile-form";
import { PlayerProfile } from "./player-profile";

/**
 * My profile. Any signed-in role may view their own profile; the read is the
 * real Supabase profile row (via requireUser), and edits go through the
 * updateProfile server action.
 */
export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string; tab?: string }>;
}) {
  const { user, profile } = await requireUser();
  // The console's settings gear links here with ?edit=1, so the dialog is
  // already up by the time the page paints.
  const { edit, tab } = await searchParams;
  const openEditor = edit === "1";

  // Admins have their own profile inside the console. Sending them there
  // keeps the console chrome on screen instead of dropping them back to the
  // public site header mid-session, and that page drops the player-only
  // rating, reliability score and stories.
  if (profile.role === "admin") redirect("/dashboard/admin/profile");

  const [stories, archive] = await Promise.all([
    getOwnStories(user.id),
    getStoryArchive(user.id),
  ]);

  // Players get the console profile (banner, stats, stories, history);
  // operators keep the plain form.
  if (profile.role === "player") {
    const [stats, friends] = await Promise.all([
      getPlayerStats(user.id, profile.created_at),
      getFriendships(user.id),
    ]);
    return (
      <PlayerProfile
        profile={profile}
        stories={stories}
        archive={archive}
        stats={stats}
        friends={friends}
        openEditor={openEditor}
        initialTab={tab === "friends" ? "friends" : undefined}
      />
    );
  }
  return <ProfileForm profile={profile} stories={stories} />;
}
