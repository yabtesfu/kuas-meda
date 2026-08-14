import "server-only";

import { randomUUID } from "node:crypto";
import nodemailer from "nodemailer";

/**
 * One-time "welcome" email, sent app-side the first time a profile is created
 * (Supabase handles confirm-signup and password-reset itself; a welcome is not
 * one of its built-in templates, so we send it ourselves over the same Brevo
 * SMTP that Supabase Auth already uses).
 *
 * Everything here is best-effort: if SMTP isn't configured (e.g. local dev) or
 * anything fails, we log and return — signup must never break because a
 * courtesy email couldn't be sent.
 */

type SmtpConfig = {
  host: string;
  port: number;
  user: string;
  pass: string;
  from: string;
  fromName: string;
};

/** Reads Brevo SMTP config from env; null (skip) if the essentials are absent. */
function readSmtpConfig(): SmtpConfig | null {
  const user = process.env.BREVO_SMTP_USER;
  const pass = process.env.BREVO_SMTP_KEY;
  const from = process.env.EMAIL_FROM;
  if (!user || !pass || !from) return null;
  return {
    host: process.env.BREVO_SMTP_HOST || "smtp-relay.brevo.com",
    port: Number(process.env.BREVO_SMTP_PORT || 587),
    user,
    pass,
    from,
    fromName: process.env.EMAIL_FROM_NAME || "Kuas Meda",
  };
}

// The designed HTML lives in /public/email/welcome-email.html (single source of
// truth, also used for previews). Fetch it over HTTP so this works the same in
// dev and on serverless (where /public isn't on the fs). Use a TRUSTED base —
// never the request's own origin, which comes from a spoofable Host header and
// would otherwise let a forged Host swap in attacker-controlled email content.
const TEMPLATE_BASE =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") ||
  "https://kuas-meda.vercel.app";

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
  "https://kuas-meda.vercel.app";

export async function sendWelcomeEmail({ to }: { to: string }): Promise<void> {
  if (!to) return;

  const cfg = readSmtpConfig();
  if (!cfg) {
    console.warn("[welcome-email] SMTP env not set; skipping welcome email");
    return;
  }

  const html = await loadTemplate();
  if (!html) {
    console.warn("[welcome-email] template not reachable; skipping");
    return;
  }

  try {
    const transporter = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.port === 465, // 465 = implicit TLS; 587/2525 = STARTTLS
      auth: { user: cfg.user, pass: cfg.pass },
      // Never let a slow/unreachable relay hang the confirmation redirect.
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 10000,
    });

    await transporter.sendMail({
      from: `"${cfg.fromName}" <${cfg.from}>`,
      to,
      replyTo: process.env.EMAIL_REPLY_TO || cfg.from,
      subject: "Welcome to Kuas Meda",
      html,
      text: PLAIN_TEXT,
      headers: {
        // Nudge Gmail to treat this as a 1:1 transactional message (Primary tab)
        // rather than bucket it with bulk/Promotions mail. Not a guarantee —
        // sender-domain auth (DKIM/DMARC) and lighter content matter far more.
        "X-Entity-Ref-ID": randomUUID(),
      },
    });
  } catch (error) {
    console.error("[welcome-email] send failed:", error);
  }
}
