import "server-only";

import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/types/database";

/**
 * Server-side auth reads for Kuas Meda.
 *
 * These run in Server Components, Route Handlers, and Server Actions. They
 * always resolve the user from `auth.getUser()` (which validates the token
 * against Supabase) rather than trusting a cached session, never use
 * `getSession()` for authorization decisions on the server.
 *
 * Everything returns null (instead of throwing) when Supabase isn't configured
 * or nobody is signed in, so callers can decide how to react.
 */

/** The authenticated Supabase user, or null. */
export async function getUser(): Promise<User | null> {
  const supabase = await createClient();
  if (!supabase) return null;

  const {
    data: { user },
  } = await supabase.auth.getUser();

  return user;
}

/** The current user's profile row, or null. */
export async function getProfile(): Promise<Profile | null> {
  const { profile } = await getUserWithProfile();
  return profile;
}

/**
 * The user and their profile in one round-trip's worth of work, preferred when
 * a page needs both, so we don't call getUser() twice.
 */
export async function getUserWithProfile(): Promise<{
  user: User | null;
  profile: Profile | null;
}> {
  const supabase = await createClient();
  if (!supabase) return { user: null, profile: null };

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { user: null, profile: null };

  // The own phone rides along from profile_contacts; before that table
  // exists (migration-private-contacts.sql not yet run) the plain row loads.
  let { data, error } = await supabase
    .from("profiles")
    .select("*, contact:profile_contacts(phone_number)")
    .eq("id", user.id)
    .maybeSingle();
  if (error) {
    ({ data, error } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle());
  }
  if (!data) return { user, profile: null };

  const { contact, ...row } = data as Profile & { contact?: { phone_number: string } | null };
  return { user, profile: { ...row, phone_number: contact?.phone_number || null } };
}
