import { requireUser } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Story } from "@/types/database";
import { ProfileForm } from "./profile-form";

/**
 * My profile. Any signed-in role may view their own profile; the read is the
 * real Supabase profile row (via requireUser), and edits go through the
 * updateProfile server action. The owner's live (non-expired) stories load
 * here too — and expired ones are purged on the way, photos included.
 */
export default async function ProfilePage() {
  const { user, profile } = await requireUser();

  let stories: Story[] = [];
  const supabase = await createClient();
  if (supabase) {
    const now = new Date().toISOString();

    // Sweep out anything past its 24 hours — highlights are permanent and
    // never swept (best-effort; missing table = no stories yet).
    const { data: expired } = await supabase
      .from("stories")
      .select("id, image_url")
      .eq("user_id", user.id)
      .eq("is_highlight", false)
      .lte("expires_at", now);
    if (expired?.length) {
      const admin = createAdminClient();
      if (admin) {
        const paths = expired
          .map((s) => {
            const at = s.image_url.indexOf("/object/public/stories/");
            return at < 0
              ? null
              : decodeURIComponent(s.image_url.slice(at + "/object/public/stories/".length));
          })
          .filter((p): p is string => !!p);
        if (paths.length) await admin.storage.from("stories").remove(paths);
      }
      await supabase
        .from("stories")
        .delete()
        .in("id", expired.map((s) => s.id));
    }

    const { data } = await supabase
      .from("stories")
      .select("*")
      .eq("user_id", user.id)
      .or(`is_highlight.eq.true,expires_at.gt.${now}`)
      .order("created_at", { ascending: true });
    stories = (data as Story[] | null) ?? [];
  }

  return <ProfileForm profile={profile} stories={stories} />;
}
