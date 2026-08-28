import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { Story } from "@/types/database";

/**
 * A story stops showing after 24 hours but is never thrown away: expired rows
 * become the owner's archive, exactly the way the big story apps keep one.
 * The archive is what the highlight picker offers, so a reel can be built
 * from anything ever posted, not just what happens to be live today.
 */

/** The owner's visible stories: named highlights plus anything still live. */
export async function getOwnStories(userId: string): Promise<Story[]> {
  const supabase = await createClient();
  if (!supabase) return [];

  const now = new Date().toISOString();
  const { data } = await supabase
    .from("stories")
    .select("*")
    .eq("user_id", userId)
    .or(`is_highlight.eq.true,expires_at.gt.${now}`)
    .order("created_at", { ascending: true });

  return (data as Story[] | null) ?? [];
}

/** Everything the owner ever posted, newest first: the highlight picker's well. */
export async function getStoryArchive(userId: string): Promise<Story[]> {
  const supabase = await createClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from("stories")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  return (data as Story[] | null) ?? [];
}
