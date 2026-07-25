import type { UserRole } from "@/types/database";

/**
 * Where each role's home dashboard lives. Single source of truth, safe to
 * import from both Server and Client Components (no "server-only"/"use client").
 */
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

/** Roles a member of the public may pick on the signup page (never admin). */
export const PUBLIC_SIGNUP_ROLES = ["player", "field_operator"] as const;
export type PublicSignupRole = (typeof PUBLIC_SIGNUP_ROLES)[number];
