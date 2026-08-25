"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { normalizeUsername, usernameFormatError } from "@/lib/auth/username-shared";

/** PostgREST codes meaning "the username column has not been migrated yet". */
function isMissingColumn(error: { code?: string; message?: string }): boolean {
  return (
    error.code === "42703" ||
    error.code === "PGRST204" ||
    /column .*username.* does not exist|could not find the 'username' column/i.test(
      error.message ?? "",
    )
  );
}

export type UsernameCheck = {
  ok: boolean;
  /** "taken" | "format" | "unavailable" when !ok */
  reason?: string;
};

/**
 * Is this username free? Runs on the service role so it sees every profile
 * regardless of RLS, which is exactly what a uniqueness check needs.
 *
 * The unique index on profiles(lower(username)) is the real gatekeeper; this
 * exists so the form can say "taken" before the user ever submits.
 */
export async function checkUsernameAvailable(raw: string): Promise<UsernameCheck> {
  const username = normalizeUsername(raw);
  if (usernameFormatError(username)) return { ok: false, reason: "format" };

  const admin = createAdminClient();
  // Unconfigured service key: don't block signups, the DB index still guards.
  if (!admin) return { ok: true };

  const { data, error } = await admin
    .from("profiles")
    .select("id")
    .ilike("username", username)
    .limit(1);

  if (error) {
    // Pre-migration the column doesn't exist; let signup proceed (username is
    // kept in the auth metadata and lands in the profile once migrated).
    if (isMissingColumn(error)) return { ok: true };
    return { ok: false, reason: "unavailable" };
  }
  return data && data.length > 0 ? { ok: false, reason: "taken" } : { ok: true };
}

export type IdentifierLookup =
  | { ok: true; email: string }
  | { ok: false; reason: "not_found" | "unavailable" | "needs_migration" };

/**
 * Resolve a login identifier to the account email. An "@" means it already is
 * one; anything else is treated as a username and looked up in profiles, then
 * mapped to the auth user's email via the admin API.
 */
export async function emailForIdentifier(raw: string): Promise<IdentifierLookup> {
  const identifier = raw.trim();
  if (identifier.includes("@")) return { ok: true, email: identifier };

  const admin = createAdminClient();
  if (!admin) return { ok: false, reason: "unavailable" };

  const username = normalizeUsername(identifier);
  const { data, error } = await admin
    .from("profiles")
    .select("id")
    .ilike("username", username)
    .limit(1);

  if (error) {
    return isMissingColumn(error)
      ? { ok: false, reason: "needs_migration" }
      : { ok: false, reason: "unavailable" };
  }
  if (!data || data.length === 0) return { ok: false, reason: "not_found" };

  const { data: userData, error: userError } = await admin.auth.admin.getUserById(
    data[0].id,
  );
  if (userError || !userData.user?.email) return { ok: false, reason: "not_found" };
  return { ok: true, email: userData.user.email };
}
