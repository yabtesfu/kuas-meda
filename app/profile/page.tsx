import { requireUser } from "@/lib/auth/require-role";
import { ProfileForm } from "./profile-form";

/**
 * My profile. Any signed-in role may view their own profile; the read is the
 * real Supabase profile row (via requireUser), and edits go through the
 * updateProfile server action.
 */
export default async function ProfilePage() {
  const { profile } = await requireUser();
  return <ProfileForm profile={profile} />;
}
