import "server-only";

import { redirect } from "next/navigation";
import type { UserRole } from "@/types/database";
import { getUserWithProfile } from "./get-user";

/** Where each role's home dashboard lives. Single source of truth. */
export function dashboardPathForRole(role: UserRole): string {
  switch (role) {
    case "field_operator":
      return "/dashboard/operator";
    case "admin":
      return "/dashboard/admin";
    case "player":
    default:
      return "/dashboard/player";
  }
}

/**
 * Gate a page on being signed in. Redirects to /login when there's no user.
 * Returns the user + profile (both guaranteed non-null) to the caller.
 *
 * Use this for pages that any authenticated role may see (e.g. /profile).
 */
export async function requireUser() {
  const { user, profile } = await getUserWithProfile();

  if (!user) redirect("/login");
  // A signed-in user with no profile row is a broken/mid-signup state — send
  // them back to login rather than rendering a half-built page.
  if (!profile) redirect("/login");

  return { user, profile };
}

/**
 * Gate a page on holding one of the allowed roles.
 *
 * - Not signed in            -> /login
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
