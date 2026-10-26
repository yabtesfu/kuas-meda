import "server-only";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";

/**
 * Service-role Supabase client.
 *
 * ONLY used to create a field operator's login (supabase.auth.admin.createUser)
 * from the admin dashboard, because creating an auth user is a privileged
 * operation the anon key cannot perform.
 *
 * This key bypasses RLS entirely, so:
 *   - it must never be imported into a Client Component ("server-only" above
 *     makes that a build error),
 *   - every caller must independently prove the requester is an admin BEFORE
 *     touching it (see requireRole("admin") in app/dashboard/admin/actions.ts),
 *   - reads go through the caller's own session so RLS still applies, with one
 *     documented exception: the admin user-profile view reads (and moderates)
 *     stories through this client, because stories RLS is owner-scoped until
 *     the "stories: admin all" policy in schema.sql has been applied.
 *
 * Returns null when the key isn't configured, so the UI can say so plainly
 * instead of failing with a stack trace.
 *
 * A write made for a signed in user passes `actorId`, so the audit log can
 * name them: the service role carries no user of its own.
 */
export function createAdminClient(actorId?: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) return null;

  return createSupabaseClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: actorId ? { headers: { "x-km-actor": actorId } } : undefined,
  });
}

/** Whether the admin-only "create operator login" flow is available. */
export const isAdminApiConfigured = !!process.env.SUPABASE_SERVICE_ROLE_KEY;
