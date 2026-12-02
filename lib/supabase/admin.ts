import "server-only";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";

// Bypasses RLS: every caller checks the requester is an admin first.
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
