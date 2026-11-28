"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";
import {
  FIELD_TYPES,
  PLAY_TIMES,
  POSITIONS,
  SUB_CITIES,
  type FieldType,
  type PlayTime,
  type Position,
  type SkillLevel,
} from "@/types/database";

export interface FootballPreferencesInput {
  preferred_position: Position | null;
  secondary_position: Position | null;
  skill_level: SkillLevel;
  field_size: FieldType | null;
  sub_cities: string[];
  play_times: PlayTime[];
  max_distance_km: number;
}

const MIGRATION_NOTE = "Football preferences aren't set up yet: supabase/migration-football-preferences.sql has to run in the Supabase SQL editor.";

/** Saves the positions and skill on the profile and the rest in player_preferences. */
export async function saveFootballPreferences(input: FootballPreferencesInput): Promise<{ ok: boolean; error?: string }> {
  const { user } = await requireRole("player");
  const supabase = await createClient();
  if (!supabase) return { ok: false, error: "Authentication isn't configured." };

  const position = (p: Position | null) => (p && POSITIONS.includes(p) ? p : null);
  const preferred = position(input.preferred_position);
  const secondary = position(input.secondary_position);
  if (preferred && secondary === preferred) return { ok: false, error: "Pick a different secondary position." };
  if (!["beginner", "intermediate", "advanced"].includes(input.skill_level)) return { ok: false, error: "Pick a skill level." };
  const fieldSize = input.field_size && FIELD_TYPES.includes(input.field_size) ? input.field_size : null;
  const subCities = [...new Set(input.sub_cities)].filter((c) => (SUB_CITIES as readonly string[]).includes(c));
  const playTimes = [...new Set(input.play_times)].filter((p) => PLAY_TIMES.includes(p));
  const distance = Math.round(Number(input.max_distance_km));
  if (!Number.isFinite(distance) || distance < 1 || distance > 30) return { ok: false, error: "Travel distance runs from 1 to 30 km." };

  const profile = await supabase
    .from("profiles")
    .update({ preferred_position: preferred, secondary_position: secondary, skill_level: input.skill_level })
    .eq("id", user.id);
  if (profile.error) {
    return { ok: false, error: profile.error.code === "42703" || profile.error.code === "PGRST204" ? MIGRATION_NOTE : profile.error.message };
  }

  const prefs = await supabase.from("player_preferences").upsert({
    player_id: user.id,
    field_size: fieldSize,
    sub_cities: subCities,
    play_times: playTimes,
    max_distance_km: distance,
    updated_at: new Date().toISOString(),
  });
  if (prefs.error) {
    return { ok: false, error: prefs.error.code === "42P01" || prefs.error.code === "PGRST205" ? MIGRATION_NOTE : prefs.error.message };
  }

  revalidatePath("/settings");
  revalidatePath("/dashboard/player");
  revalidatePath("/groups");
  revalidatePath("/profile");
  return { ok: true };
}
