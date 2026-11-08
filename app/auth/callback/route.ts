import { NextResponse, after, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { savePhone } from "@/lib/data/contacts";
import { dashboardPathForRole } from "@/lib/auth/roles";
import { usernameFromName } from "@/lib/auth/username-shared";
import { sendWelcomeEmail } from "@/lib/email/welcome";
import type { UserRole } from "@/types/database";

/**
 * Auth callback: the link in a confirmation email lands here with a
 * `token_hash`, and the way back from Google lands here with a `code`.
 *
 * 1. Turn whichever one arrived into a session (sets the auth cookies). The
 *    email links carry a token hash rather than a PKCE code on purpose: a
 *    code can only be exchanged by the browser that started the signup, and
 *    people open their email on a phone or in another window all the time.
 * 2. Create the user's profile row explicitly (upsert, ignore-if-exists) from
 *    the metadata captured at signup, the DB trigger was removed on purpose.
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

  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  // Supabase reports a failure on its side (Google refused, a database error
  // on the new user) as query params instead of a code.
  const providerError = searchParams.get("error_description");
  if (providerError) {
    console.error("[auth/callback]", providerError);
    return NextResponse.redirect(
      `${origin}/login?error=provider&detail=${encodeURIComponent(providerError)}`,
    );
  }
  if (!code && !(tokenHash && type)) return loginWithError("missing_code");

  const supabase = await createClient();
  if (!supabase) return loginWithError("auth_unconfigured");

  const { error: sessionError } = code
    ? await supabase.auth.exchangeCodeForSession(code)
    : await supabase.auth.verifyOtp({ type: type!, token_hash: tokenHash! });
  if (sessionError) {
    console.error("[auth/callback]", sessionError.message);
    return loginWithError(code ? "exchange_failed" : "link_expired");
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return loginWithError("no_user");

  // Google sign in is for players. Supabase links a Google identity to any
  // account with the same verified email, so an operator or admin could land
  // here without their password: that session is ended and they are sent to
  // log in the usual way. The claim comes from the verified token, not from
  // anything the browser can set.
  const { data: claimsData } = await supabase.auth.getClaims();
  const viaOAuth = (claimsData?.claims.amr ?? []).some(
    (entry) => (typeof entry === "string" ? entry : entry.method) === "oauth",
  );
  if (viaOAuth) {
    const { data: existing } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();
    if (existing && existing.role !== "player") {
      await supabase.auth.signOut({ scope: "local" });
      return NextResponse.redirect(`${origin}/login?reason=staff_google`);
    }
  }

  // --- Explicit profile creation ------------------------------------------
  const meta = user.user_metadata ?? {};
  const role = (meta.role as UserRole) ?? "player";

  const baseRow = {
    id: user.id,
    full_name: (meta.full_name as string)?.trim() || "New Player",
    role,
    skill_level: (meta.skill_level as string) ?? "intermediate",
  };
  // Google brings no handle, so one is made from the name; the finish step
  // lets the person change it.
  const username =
    (meta.username as string | undefined)?.trim().toLowerCase() ||
    (viaOAuth ? usernameFromName(baseRow.full_name) || "player" : undefined);
  type ProfileRow = typeof baseRow & { username?: string };
  const firstRow: ProfileRow = username ? { ...baseRow, username } : baseRow;

  let { data: created, error: upsertError } = await supabase
    .from("profiles")
    .upsert(firstRow, { onConflict: "id", ignoreDuplicates: true })
    .select("id");

  // Two recoveries keep signup working at the edges: a username race lost
  // between availability check and confirm (unique violation -> suffix), and
  // a database that predates the username migration (unknown column -> drop).
  if (upsertError && username) {
    const retryRow: ProfileRow =
      upsertError.code === "23505"
        ? { ...baseRow, username: `${username.slice(0, 15)}_${String(Date.now()).slice(-4)}` }
        : baseRow;
    ({ data: created, error: upsertError } = await supabase
      .from("profiles")
      .upsert(retryRow, { onConflict: "id", ignoreDuplicates: true })
      .select("id"));
  }

  if (upsertError) {
    // Profile creation failed (e.g. RLS/constraint). Surface it rather than
    // dropping the user on a dashboard with no profile.
    return loginWithError("profile_failed");
  }

  // With ignoreDuplicates a row is returned only on the FIRST insert, so this
  // fires exactly once per account: send the welcome email. Best-effort, it
  // swallows its own errors and is capped by its own SMTP timeout, so it never
  // breaks or noticeably stalls the confirmation redirect.
  // The signup phone goes to profile_contacts, never onto the public profile.
  const signupPhone = (meta.phone_number as string | null)?.trim();
  if (created && created.length > 0 && signupPhone) {
    await savePhone(supabase, user.id, signupPhone);
  }

  if (created && created.length > 0 && user.email) {
    // Send after the response is flushed so the confirmation redirect never
    // waits on the SMTP round-trip; the serverless invocation stays alive for it.
    const email = user.email;
    after(() => sendWelcomeEmail({ to: email }));
  }

  // Google hands over a name and an email only. A brand new account checks
  // its name and picks its handle before anything else.
  if (viaOAuth && created && created.length > 0) {
    return NextResponse.redirect(`${origin}/signup/finish`);
  }

  // Prefer the role's real dashboard; fall back to a provided safe path.
  const destination = safeNext ?? dashboardPathForRole(role);
  return NextResponse.redirect(`${origin}${destination}`);
}
