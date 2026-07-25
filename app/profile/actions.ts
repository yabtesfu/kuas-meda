"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { SkillLevel } from "@/types/database";

export type UpdateProfileState = { ok: boolean; error?: string };

const SKILL_LEVELS: SkillLevel[] = [
  "beginner",
  "intermediate",
  "advanced",
  "mixed",
];

/**
 * Update the signed-in user's own profile. RLS ("profiles: update own")
 * guarantees a user can only ever touch their own row, but we still scope the
 * query to auth.uid() so the intent is explicit.
 */
export async function updateProfile(
  _prev: UpdateProfileState,
  formData: FormData,
): Promise<UpdateProfileState> {
  const supabase = await createClient();
  if (!supabase) return { ok: false, error: "Authentication isn't configured." };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "You are not signed in." };

  const fullName = String(formData.get("full_name") ?? "").trim();
  const phoneRaw = String(formData.get("phone_number") ?? "").trim();
  const skillRaw = String(formData.get("skill_level") ?? "").trim();

  if (!fullName) return { ok: false, error: "Full name is required." };

  const update: Record<string, unknown> = {
    full_name: fullName,
    phone_number: phoneRaw || null,
  };
  // Skill level only comes through for players; ignore anything unexpected.
  if (skillRaw && SKILL_LEVELS.includes(skillRaw as SkillLevel)) {
    update.skill_level = skillRaw as SkillLevel;
  }

  const { error } = await supabase
    .from("profiles")
    .update(update)
    .eq("id", user.id);

  if (error) return { ok: false, error: error.message };

  revalidatePath("/profile");
  return { ok: true };
}
