import type { SupabaseClient } from "@supabase/supabase-js";
import type { AccountStatus } from "@/types/database";

// Account status, ban details and the username clock live in profile_private
// (supabase/migration-private-profile.sql), which only the person and
// platform admins can read. Until that migration has run the table is
// missing and the values are still on profiles, so these helpers then leave
// the rows as they are.

export interface PrivateDetails {
  account_status: AccountStatus;
  ban_reason: string | null;
  banned_at: string | null;
  banned_by: string | null;
  username_changed_at: string | null;
}

export const PRIVATE_SELECT = "account_status, ban_reason, banned_at, banned_by, username_changed_at";

/** Fills the private details on each profile the caller may read them for. */
export async function attachPrivate<T extends { id: string }>(
  supabase: SupabaseClient,
  profiles: T[],
): Promise<T[]> {
  const ids = [...new Set(profiles.map((p) => p.id))];
  if (ids.length === 0) return profiles;
  const { data, error } = await supabase
    .from("profile_private")
    .select(`id, ${PRIVATE_SELECT}`)
    .in("id", ids);
  if (error || !data) return profiles;
  const byId = new Map((data as (PrivateDetails & { id: string })[]).map((r) => [r.id, r]));
  return profiles.map((p) => {
    const row = byId.get(p.id);
    if (!row) return p;
    const { id: _id, ...details } = row;
    return { ...p, ...details };
  });
}
