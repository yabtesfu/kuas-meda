import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { UserRole, AccountStatus } from "@/types/database";
import { canRoleAccess, dashboardPathForRole } from "@/lib/auth/roles";
import { sessionExpired } from "@/lib/auth/session-limits";

/**
 * Runs on every matched request and does three things:
 *
 *   1. Keeps the Supabase auth cookie fresh (Server Components can't write
 *      cookies, so the token refresh has to happen here).
 *   2. Keeps signed-out visitors off private routes.
 *   3. Keeps each ROLE on its own surface, a signed-in admin or field operator
 *      never lands on the player's browsing pages, and nobody lands on the
 *      marketing home page once they have an account.
 *
 * This is a fast edge-side redirect for UX. It is NOT the security boundary:
 * every page still calls requireRole() server-side, and RLS backs that up.
 */
const isSupabaseEnabled =
  process.env.NEXT_PUBLIC_USE_SUPABASE === "true" &&
  !!process.env.NEXT_PUBLIC_SUPABASE_URL &&
  !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** Routes that require a signed-in user. */
const PROTECTED_PREFIXES = [
  "/dashboard",
  "/applications",
  "/messages",
  "/profile",
  "/players",
  "/friends",
  "/network",
  "/groups/create",
];

/**
 * Short lived cache of "role:account_status" so most navigations skip the
 * profiles query. Routing only: every page still proves the role with
 * requireRole() and RLS, so a tampered or stale cookie can misroute nothing
 * but its own browser, and a role or ban change waits at most five minutes
 * to reach these redirects.
 */
const ROLE_COOKIE = "km-role";
const ROLE_COOKIE_MAX_AGE = 300;
const ROLES = ["player", "field_operator", "admin"] as const;
const STATUSES = ["active", "banned"] as const;

/**
 * @supabase/ssr keeps the session in sb-<ref>-auth-token (sometimes chunked).
 * The PKCE verifier lives beside it in sb-<ref>-auth-token-code-verifier and
 * must not count: a guest mid way through Google or an email confirmation has
 * only that cookie, and getUser() on a client with no session wipes the
 * verifier, which then fails the exchange in /auth/callback one step later.
 */
function hasAuthCookie(request: NextRequest) {
  return request.cookies
    .getAll()
    .some(
      (c) =>
        c.name.startsWith("sb-") &&
        c.name.includes("-auth-token") &&
        !c.name.endsWith("-code-verifier"),
    );
}

/**
 * Routes a signed-in user should never see again: the marketing landing page
 * and the auth screens. They get sent to their own dashboard instead.
 */
const GUEST_ONLY_PATHS = ["/", "/login", "/signup", "/forgot-password"];

function startsWithAny(path: string, prefixes: string[]) {
  return prefixes.some((p) => path === p || path.startsWith(`${p}/`));
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  if (!isSupabaseEnabled) return supabaseResponse;

  // No session cookie means there is nothing to refresh: guests get through
  // (or to /login) without a single Supabase round trip.
  if (!hasAuthCookie(request)) {
    if (startsWithAny(request.nextUrl.pathname, PROTECTED_PREFIXES)) {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.search = "";
      return NextResponse.redirect(url);
    }
    if (request.cookies.has(ROLE_COOKIE)) {
      supabaseResponse.cookies.delete(ROLE_COOKIE);
    }
    return supabaseResponse;
  }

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
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;

  /** Redirect helper that carries the refreshed auth cookies across. */
  const redirectTo = (pathname: string) => {
    const url = request.nextUrl.clone();
    url.pathname = pathname;
    url.search = "";
    const response = NextResponse.redirect(url);
    supabaseResponse.cookies
      .getAll()
      .forEach((cookie) => response.cookies.set(cookie));
    return response;
  };

  /** Drops the session and its cookies, so no stale token resurrects it. */
  const signOut = async () => {
    await supabase.auth.signOut({ scope: "local" });
    for (const c of request.cookies.getAll()) {
      if (c.name.startsWith("sb-") && c.name.includes("-auth-token")) {
        supabaseResponse.cookies.delete(c.name);
      }
    }
    supabaseResponse.cookies.delete(ROLE_COOKIE);
  };

  // --- Signed out ----------------------------------------------------------
  if (!user) {
    // We only get here when auth cookies EXISTED but the auth server refused
    // them (account deleted from the dashboard, session revoked, corrupt
    // token). Sign out and drop the cookies, otherwise the browser keeps
    // resurrecting a ghost session from the stale token until it expires.
    await signOut();
    if (startsWithAny(path, PROTECTED_PREFIXES)) return redirectTo("/login");
    return supabaseResponse;
  }

  // --- Signed in: resolve the role, from the cookie when it is fresh -------
  const cached = (request.cookies.get(ROLE_COOKIE)?.value ?? "").split(":");
  let role = cached[0] as UserRole;
  let accountStatus = cached[1] as AccountStatus;

  if (!ROLES.includes(role) || !STATUSES.includes(accountStatus)) {
    // The status lives in profile_private; before that migration has run it
    // is still a profiles column.
    let { data: profile, error } = await supabase
      .from("profiles")
      .select("role, private:profile_private!profile_private_id_fkey(account_status)")
      .eq("id", user.id)
      .maybeSingle();
    if (error) {
      ({ data: profile, error } = await supabase
        .from("profiles")
        .select("role, account_status")
        .eq("id", user.id)
        .maybeSingle());
    }

    // No profile row yet (mid-signup): let the request through so
    // /auth/callback and /login can finish the job.
    if (!profile) return supabaseResponse;

    const row = profile as unknown as {
      role: string;
      account_status?: string;
      private?: { account_status: string } | { account_status: string }[] | null;
    };
    const details = Array.isArray(row.private) ? row.private[0] : row.private;
    role = row.role as UserRole;
    accountStatus = (details?.account_status ?? row.account_status ?? "active") as AccountStatus;
    supabaseResponse.cookies.set(ROLE_COOKIE, `${role}:${accountStatus}`, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: ROLE_COOKIE_MAX_AGE,
    });
  }

  // A session past its role's age limit ends here, whatever the page.
  if (sessionExpired(role, user.last_sign_in_at)) {
    await signOut();
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = role === "admin" ? "?reason=admin_expired" : "?reason=session_expired";
    const response = NextResponse.redirect(url);
    supabaseResponse.cookies.getAll().forEach((cookie) => response.cookies.set(cookie));
    return response;
  }

  // Banned accounts keep their session but only get the explainer page.
  if (accountStatus === "banned") {
    if (path === "/banned" || path === "/logout" || path === "/support") {
      return supabaseResponse;
    }
    return redirectTo("/banned");
  }

  const home = dashboardPathForRole(role);

  // The welcome page and the auth screens are for guests only. GET only:
  // POSTs here are server actions (e.g. /login enrolling a passkey right
  // after signing in), and redirecting an action call swallows it, the
  // client would hang awaiting an action response that never comes.
  // One exception: the link in the "password changed" email. Whoever holds the
  // inbox must reach the reset page even from a browser that is signed in,
  // since changing the password in the app asks for the current one.
  const recovering =
    path === "/forgot-password" && request.nextUrl.searchParams.get("secure") === "1";
  if (GUEST_ONLY_PATHS.includes(path) && request.method === "GET" && !recovering) {
    return redirectTo(home);
  }

  // A signed-in user who isn't banned has no business on /banned.
  if (path === "/banned") return redirectTo(home);

  // Keep each role on its own surface.
  if (!canRoleAccess(role, path)) return redirectTo(home);

  return supabaseResponse;
}
