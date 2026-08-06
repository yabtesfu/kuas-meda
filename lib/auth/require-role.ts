import "server-only";

import { redirect } from "next/navigation";
import type { UserRole } from "@/types/database";
import { getUserWithProfile } from "./get-user";
import { dashboardPathForRole } from "./roles";

export { dashboardPathForRole };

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
