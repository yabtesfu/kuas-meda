import "server-only";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { UserRole } from "@/types/database";
import { getUserWithProfile } from "./get-user";
import { dashboardPathForRole } from "./roles";

export { dashboardPathForRole };

/** Admin sessions are refused server-side once they're this old. */
const ADMIN_MAX_SESSION_MS = 8 * 60 * 60 * 1000;

/**
 * The admin console's session policy, enforced where it counts: on the
 * server, for every admin page AND every admin server action (adminContext()
 * funnels through requireRole("admin") too).
 *
 *  - MFA step-up: if the account has verified TOTP factors but this session
 *    is still AAL1 (password only), redirect to the verify screen. Admins
 *    with no factors enrolled are unaffected.
 *  - Max session age: sessions older than 8 hours (from last_sign_in_at) are
 *    sent back to /login. The refresh token may technically still exist, but
 *    nothing admin-shaped renders or executes for it anymore.
 *
 * The client-side AdminSessionGuard (idle countdown, auto sign-out) is the
 * polite UX layer on top of this; it is NOT the control.
 */
async function enforceAdminSessionPolicy(user: {
  last_sign_in_at?: string | null;
}) {
  const supabase = await createClient();
  if (!supabase) return;

  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal && aal.nextLevel === "aal2" && aal.currentLevel !== "aal2") {
    redirect("/dashboard/admin/verify");
  }

  const signedInAt = user.last_sign_in_at
    ? Date.parse(user.last_sign_in_at)
    : NaN;
  if (Number.isFinite(signedInAt) && Date.now() - signedInAt > ADMIN_MAX_SESSION_MS) {
    redirect("/login?reason=admin_expired");
  }
}

/**
 * Gate a page on being signed in. Redirects to /login when there's no user, and
 * to /banned when the account has been banned by an admin.
 *
 * Use this for pages any authenticated role may see (e.g. /profile).
 */
export async function requireUser() {
  const { user, profile } = await getUserWithProfile();

  if (!user) redirect("/login");
  // A signed-in user with no profile row is a broken/mid-signup state — send
  // them back to login rather than rendering a half-built page.
  if (!profile) redirect("/login");
  if (profile.account_status === "banned") redirect("/banned");

  return { user, profile };
}

/**
 * Gate a page on holding one of the allowed roles.
 *
 * - Not signed in            -> /login
 * - Banned                   -> /banned
 * - Signed in, wrong role    -> that user's OWN dashboard (never a dead end)
 * - Signed in, allowed role  -> returns { user, profile }
 *
 * This is the server-side enforcement point. Never rely on hidden buttons.
 */
export async function requireRole(...allowed: UserRole[]) {
  const { user, profile } = await requireUser();

  if (!allowed.includes(profile.role)) {
    redirect(dashboardPathForRole(profile.role));
  }

  // Admins carry a stricter session policy (MFA step-up + max session age).
  if (profile.role === "admin") {
    await enforceAdminSessionPolicy(user);
  }

  return { user, profile };
}

/**
 * Gate a page on being a field operator an admin has approved.
 *
 * An operator whose account is still pending (or was rejected/suspended) keeps
 * their login but gets the holding page at /dashboard/operator instead of the
 * field controls — so `page.tsx` for that route uses requireRole() and checks
 * `operator_status` itself. Every OTHER operator route uses this.
 */
export async function requireApprovedOperator() {
  const { user, profile } = await requireRole("field_operator");

  if (profile.operator_status !== "approved") {
    redirect("/dashboard/operator");
  }

  return { user, profile };
}
