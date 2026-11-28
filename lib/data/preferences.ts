import { createClient } from "@/lib/supabase/server";
import type { PlayerPreferences } from "@/types/database";

export const DEFAULT_PREFERENCES: PlayerPreferences = {
  field_size: null,
  sub_cities: [],
  play_times: [],
  max_distance_km: 5,
};

/**
 * The player's own football preferences. `needsMigration` is true while the
 * live database has not run supabase/migration-football-preferences.sql.
 */
export async function getPreferences(userId: string): Promise<{ prefs: PlayerPreferences; needsMigration: boolean }> {
  const supabase = await createClient();
  if (!supabase) return { prefs: DEFAULT_PREFERENCES, needsMigration: false };
  const { data, error } = await supabase
    .from("player_preferences")
    .select("field_size, sub_cities, play_times, max_distance_km")
    .eq("player_id", userId)
    .maybeSingle();
  if (error) return { prefs: DEFAULT_PREFERENCES, needsMigration: error.code === "42P01" || error.code === "PGRST205" };
  return { prefs: (data as PlayerPreferences | null) ?? DEFAULT_PREFERENCES, needsMigration: false };
}
