"use server";

import { after } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { sendWelcomeEmail } from "@/lib/email/welcome";
import type { UserRole } from "@/types/database";

/**
 * Cross-device fallback for account setup.
 *
 * When the confirmation link is opened in a different browser than signup, the
 * PKCE verifier isn't present, so /auth/callback can't run and the profile row
 * isn't created there. The email is still confirmed, so the user's next sign-in
 * lands here to create the profile from their signup metadata.
 *
 * This mirrors the callback exactly, including the welcome email: because the
 * upsert ignores duplicates, a row comes back only on the FIRST insert, so the
 * welcome fires exactly once per account no matter which path creates the row.
 * It runs entirely server-side and only ever emails the *signed-in* user's own
 * address, so it can't be used to send mail to anyone else.
 */
export async function ensureProfileForCurrentUser(): Promise<{ ok: boolean }> {
  const supabase = await createClient();
  if (!supabase) return { ok: false };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false };

  const meta = user.user_metadata ?? {};
  const { data: created, error } = await supabase
    .from("profiles")
    .upsert(
      {
        id: user.id,
        full_name: (meta.full_name as string)?.trim() || "New Player",
        phone_number: (meta.phone_number as string | null) ?? null,
        role: (meta.role as UserRole) ?? "player",
        skill_level: (meta.skill_level as string) ?? "intermediate",
      },
      { onConflict: "id", ignoreDuplicates: true },
    )
    .select("id");

  if (error) return { ok: false };

  if (created && created.length > 0 && user.email) {
    const to = user.email;
    after(() => sendWelcomeEmail({ to }));
  }
  return { ok: true };
}
