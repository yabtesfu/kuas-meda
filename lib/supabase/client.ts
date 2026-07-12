"use client";

import { createBrowserClient } from "@supabase/ssr";

/**
 * Browser-side Supabase client (used inside Client Components).
 *
 * Returns `null` when Supabase env vars are not configured so the app can run
 * fully on the mock-data layer during the demo phase. Check `isSupabaseEnabled`
 * before using it.
 */
export const isSupabaseEnabled =
  process.env.NEXT_PUBLIC_USE_SUPABASE === "true" &&
  !!process.env.NEXT_PUBLIC_SUPABASE_URL &&
  !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export function createClient() {
  if (!isSupabaseEnabled) return null;

  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
