import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Sign the user out and send them to /login.
 *
 * POST-only on purpose: a GET logout can be triggered by link prefetching and
 * would log users out unexpectedly. The logout button (Phase 6) submits a form
 * to this route. Status 303 turns the POST redirect into a GET of /login.
 */
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  if (supabase) {
    await supabase.auth.signOut();
  }
  return NextResponse.redirect(new URL("/login", request.url), { status: 303 });
}
