import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Refreshes the Supabase auth session on every matched request.
 *
 * This runs in Next.js middleware. Its job in Phase 1 is only to keep the
 * session cookie fresh (Server Components can't write cookies, so the token
 * refresh has to happen here). Route protection is added in a later phase.
 *
 * Returns early with an untouched response when Supabase isn't configured, so
 * the app keeps working on the mock-data layer during the migration.
 */
const isSupabaseEnabled =
  process.env.NEXT_PUBLIC_USE_SUPABASE === "true" &&
  !!process.env.NEXT_PUBLIC_SUPABASE_URL &&
  !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  if (!isSupabaseEnabled) return supabaseResponse;

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(
          cookiesToSet: { name: string; value: string; options?: CookieOptions }[],
        ) {
          // Write to the request (so the current handler sees fresh cookies)…
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          // …then rebuild the response and mirror them onto it.
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // IMPORTANT: do not run any logic between creating the client and calling
  // getUser(). It refreshes the session and, if you defer it, you can log users
  // out at random. See the @supabase/ssr docs.
  await supabase.auth.getUser();

  return supabaseResponse;
}
