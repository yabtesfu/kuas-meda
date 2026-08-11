"use server";

import { createAdminClient } from "@/lib/supabase/admin";

type Lookup = { known: true; exists: boolean } | { known: false; exists: false };

/**
 * Does an account exist for this email?
 *
 * Password reset is the one place a "we sent you a code" for an address that
 * was never registered is worse than useless: the visitor waits for an email
 * that will never arrive. So the reset form asks here first and tells them to
 * sign up instead.
 *
 * `admin.generateLink` is the only existence check the JS admin API gives us
 * that doesn't page through every user: it mints a recovery link server-side
 * (it does NOT send mail) and fails with "user not found" when there is no
 * such account. The link itself is discarded; the real email is still sent by
 * the caller through the normal, rate-limited reset endpoint.
 *
 * Note this deliberately reveals whether an address is registered, which is
 * what makes the message possible. If that ever needs to stop, return
 * { known: false } here and the form falls back to the neutral wording.
 *
 * Returns known:false when the service-role key isn't configured, so the flow
 * degrades to the old behaviour rather than blocking a legitimate reset.
 */
export async function accountExistsForEmail(email: string): Promise<Lookup> {
  const clean = email.trim().toLowerCase();
  if (!clean) return { known: false, exists: false };

  const admin = createAdminClient();
  if (!admin) return { known: false, exists: false };

  const { data, error } = await admin.auth.admin.generateLink({
    type: "recovery",
    email: clean,
  });

  if (error) {
    const missing =
      error.status === 404 ||
      /user not found|not found|no user/i.test(error.message ?? "");
    // A real account whose email is unconfirmed still counts as registered.
    return missing ? { known: true, exists: false } : { known: false, exists: false };
  }

  return { known: true, exists: !!data?.user };
}
