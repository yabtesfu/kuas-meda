import type { UserRole } from "@/types/database";

export const MAX_SESSION_MS: Record<UserRole, number> = {
  admin: 8 * 60 * 60 * 1000,
  field_operator: 7 * 24 * 60 * 60 * 1000,
  player: 30 * 24 * 60 * 60 * 1000,
};

export function sessionExpired(role: UserRole, lastSignInAt?: string | null) {
  const signedInAt = lastSignInAt ? Date.parse(lastSignInAt) : NaN;
  return Number.isFinite(signedInAt) && Date.now() - signedInAt > MAX_SESSION_MS[role];
}
