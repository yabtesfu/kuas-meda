import "server-only";

import { sendEmail } from "./brevo";

/**
 * One-time "welcome" email, sent app-side the first time a profile is created
 * (Supabase handles confirm-signup and password-reset itself; a welcome is not
 * one of its built-in templates, so we send it ourselves over the same Brevo
 * SMTP that Supabase Auth already uses).
 *
 * Everything here is best-effort: if SMTP isn't configured (e.g. local dev) or
 * anything fails, we log and return, signup must never break because a
 * courtesy email couldn't be sent.
 */

// The designed HTML lives in /public/email/welcome-email.html (single source of
// truth, also used for previews). Fetch it over HTTP so this works the same in
// dev and on serverless (where /public isn't on the fs). Use a TRUSTED base, 
// never the request's own origin, which comes from a spoofable Host header and
// would otherwise let a forged Host swap in attacker-controlled email content.
const TEMPLATE_BASE =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") ||
  "https://kuas-meda.yabtesfu.workers.dev";

let cachedHtml: string | null = null;
async function loadTemplate(): Promise<string | null> {
  if (cachedHtml) return cachedHtml;
  try {
    const res = await fetch(`${TEMPLATE_BASE}/email/welcome-email.html`, {
      cache: "no-store",
      // Never let a slow/unreachable base URL hang the send (undici's default
      // fetch timeout is minutes); the catch below turns this into a clean skip.
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return null;
    cachedHtml = await res.text();
    return cachedHtml;
  } catch {
    return null;
  }
}

const PLAIN_TEXT =
  "Welcome to Kuas Meda. You're in. Find a field in Addis Ababa, gather your " +
  "squad, and play. Book a pitch, join open games, and rally your crew at " +
  "https://kuas-meda.yabtesfu.workers.dev";

export async function sendWelcomeEmail({ to }: { to: string }): Promise<void> {
  if (!to) return;

  const html = await loadTemplate();
  if (!html) {
    console.warn("[welcome-email] template not reachable; skipping");
    return;
  }

  await sendEmail({
    tag: "welcome-email",
    to,
    subject: "Welcome to Kuas Meda",
    html,
    text: PLAIN_TEXT,
  });
}
