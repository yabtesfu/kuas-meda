import type { UserRole } from "@/types/database";

/**
 * How long a session may live per role, counted from last_sign_in_at (a
 * token refresh does not move it). An admin holds the keys to everyone's
 * data, so 8 hours; an operator handles money, often on a shared shop
 * machine, so a week; a player is on their own phone, so a month. The
 * middleware turns an expired session away on every request, and
 * requireUser() is the server gate behind it for every page and every
 * gated action. Shared by both, so it imports nothing server only.
 */
export const MAX_SESSION_MS: Record<UserRole, number> = {
  admin: 8 * 60 * 60 * 1000,
  field_operator: 7 * 24 * 60 * 60 * 1000,
  player: 30 * 24 * 60 * 60 * 1000,
};

export function sessionExpired(role: UserRole, lastSignInAt?: string | null) {
  const signedInAt = lastSignInAt ? Date.parse(lastSignInAt) : NaN;
  return Number.isFinite(signedInAt) && Date.now() - signedInAt > MAX_SESSION_MS[role];
}
