import "server-only";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { UserRole } from "@/types/database";
import { getUserWithProfile } from "./get-user";
import { dashboardPathForRole } from "./roles";
import { sessionExpired } from "./session-limits";

export { dashboardPathForRole };

/**
 * The admin console's MFA step-up, enforced where it counts: on the server,
 * for every admin page AND every admin server action (adminContext() funnels
 * through requireRole("admin") too). If the account has verified TOTP
 * factors but this session is still AAL1 (password only), redirect to the
 * verify screen. Admins with no factors enrolled are unaffected.
 *
 * The client-side AdminSessionGuard (idle countdown, auto sign-out) is the
 * polite UX layer on top of this; it is NOT the control. The session age
 * limit itself sits in requireUser(), for every role.
 */
async function enforceAdminStepUp() {
  const supabase = await createClient();
  if (!supabase) return;

  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal && aal.nextLevel === "aal2" && aal.currentLevel !== "aal2") {
    redirect("/dashboard/admin/verify");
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
  // A signed-in user with no profile row is a broken/mid-signup state, send
  // them back to login rather than rendering a half-built page.
  if (!profile) redirect("/login");
  if (profile.account_status === "banned") redirect("/banned");
  if (sessionExpired(profile.role, user.last_sign_in_at)) {
    redirect(profile.role === "admin" ? "/login?reason=admin_expired" : "/login?reason=session_expired");
  }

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

  if (profile.role === "admin") {
    await enforceAdminStepUp();
  }

  return { user, profile };
}

/**
 * Gate a page on being a field operator an admin has approved.
 *
 * An operator whose account is still pending (or was rejected/suspended) keeps
 * their login but gets the holding page at /dashboard/operator instead of the
 * field controls, so `page.tsx` for that route uses requireRole() and checks
 * `operator_status` itself. Every OTHER operator route uses this.
 */
export async function requireApprovedOperator() {
  const { user, profile } = await requireRole("field_operator");

  if (profile.operator_status !== "approved") {
    redirect("/dashboard/operator");
  }

  return { user, profile };
}
