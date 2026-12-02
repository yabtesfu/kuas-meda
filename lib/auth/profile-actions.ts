"use server";

import { after } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { savePhone } from "@/lib/data/contacts";
import { sendWelcomeEmail } from "@/lib/email/welcome";
import type { UserRole } from "@/types/database";

export async function ensureProfileForCurrentUser(): Promise<{ ok: boolean }> {
  const supabase = await createClient();
  if (!supabase) return { ok: false };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false };

  const meta = user.user_metadata ?? {};
  const baseRow = {
    id: user.id,
    full_name: (meta.full_name as string)?.trim() || "New Player",
    role: (meta.role as UserRole) ?? "player",
    skill_level: (meta.skill_level as string) ?? "intermediate",
  };
  const username = (meta.username as string | undefined)?.trim().toLowerCase();
  type ProfileRow = typeof baseRow & { username?: string };
  const firstRow: ProfileRow = username ? { ...baseRow, username } : baseRow;

  let { data: created, error } = await supabase
    .from("profiles")
    .upsert(firstRow, { onConflict: "id", ignoreDuplicates: true })
    .select("id");

  // Mirrors /auth/callback: lose the username race -> suffix; pre-migration
  // database (no username column) -> create the profile without it.
  if (error && username) {
    const retryRow: ProfileRow =
      error.code === "23505"
        ? { ...baseRow, username: `${username.slice(0, 15)}_${String(Date.now()).slice(-4)}` }
        : baseRow;
    ({ data: created, error } = await supabase
      .from("profiles")
      .upsert(retryRow, { onConflict: "id", ignoreDuplicates: true })
      .select("id"));
  }

  if (error) return { ok: false };

  // The signup phone goes to profile_contacts, never onto the public profile.
  const signupPhone = (meta.phone_number as string | null)?.trim();
  if (created && created.length > 0 && signupPhone) {
    await savePhone(supabase, user.id, signupPhone);
  }

  if (created && created.length > 0 && user.email) {
    const to = user.email;
    after(() => sendWelcomeEmail({ to }));
  }
  return { ok: true };
}
