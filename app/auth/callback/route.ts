import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { dashboardPathForRole } from "@/lib/auth/roles";
import type { UserRole } from "@/types/database";

/**
 * Auth callback: the link in the confirmation email lands here with a `code`.
 *
 * 1. Exchange the code for a session (sets the auth cookies).
 * 2. Create the user's profile row explicitly (upsert, ignore-if-exists) from
 *    the metadata captured at signup — the DB trigger was removed on purpose.
 * 3. Redirect to the role's dashboard (or a safe `next` path).
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");

  // Only allow same-origin relative redirects.
  const nextParam = searchParams.get("next");
  const safeNext =
    nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//")
      ? nextParam
      : null;

  const loginWithError = (reason: string) =>
    NextResponse.redirect(`${origin}/login?error=${reason}`);

  if (!code) return loginWithError("missing_code");

  const supabase = await createClient();
  if (!supabase) return loginWithError("auth_unconfigured");

  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  if (exchangeError) return loginWithError("exchange_failed");

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return loginWithError("no_user");

  // --- Explicit profile creation ------------------------------------------
  const meta = user.user_metadata ?? {};
  const role = (meta.role as UserRole) ?? "player";

  const { error: upsertError } = await supabase.from("profiles").upsert(
    {
      id: user.id,
      full_name: (meta.full_name as string)?.trim() || "New Player",
      phone_number: (meta.phone_number as string | null) ?? null,
      role,
      skill_level: (meta.skill_level as string) ?? "intermediate",
    },
    { onConflict: "id", ignoreDuplicates: true },
  );

  if (upsertError) {
    // Profile creation failed (e.g. RLS/constraint). Surface it rather than
    // dropping the user on a dashboard with no profile.
    return loginWithError("profile_failed");
  }

  // Prefer the role's real dashboard; fall back to a provided safe path.
  const destination = safeNext ?? dashboardPathForRole(role);
  return NextResponse.redirect(`${origin}${destination}`);
}
