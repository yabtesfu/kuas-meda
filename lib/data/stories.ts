import "server-only";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Story } from "@/types/database";

const PUBLIC_PREFIX = "/object/public/stories/";

/**
 * The owner's live stories, with the dead ones cleared out on the way.
 *
 * A story lasts 24 hours unless its owner stars it, and a starred one is
 * permanent. Rather than run a scheduled job, the sweep happens whenever the
 * owner opens a page that shows their stories: anything past its window is
 * deleted, photo first so the bucket never keeps an image no row points at.
 *
 * The sweep is best effort. A project whose stories table has not been created
 * yet simply returns nothing rather than failing the page around it.
 */
export async function getOwnStories(userId: string): Promise<Story[]> {
  const supabase = await createClient();
  if (!supabase) return [];

  const now = new Date().toISOString();

  const { data: expired } = await supabase
    .from("stories")
    .select("id, image_url")
    .eq("user_id", userId)
    .eq("is_highlight", false)
    .lte("expires_at", now);

  if (expired?.length) {
    const admin = createAdminClient();
    if (admin) {
      const paths = expired
        .map((s) => {
          const at = s.image_url.indexOf(PUBLIC_PREFIX);
          return at < 0 ? null : decodeURIComponent(s.image_url.slice(at + PUBLIC_PREFIX.length));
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
    .eq("user_id", userId)
    .or(`is_highlight.eq.true,expires_at.gt.${now}`)
    .order("created_at", { ascending: true });

  return (data as Story[] | null) ?? [];
}
