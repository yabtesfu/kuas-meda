import "server-only";

import { randomUUID } from "node:crypto";
import nodemailer from "nodemailer";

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

/**
 * Sends one transactional email over the Brevo SMTP that Supabase Auth also
 * uses. Never throws: it returns false when SMTP is not configured (local dev)
 * or the relay refuses, so a caller decides what a missed email means. `tag`
 * names the email in the logs. The message itself is never logged.
 */
export async function sendEmail({
  tag,
  to,
  subject,
  html,
  text,
}: {
  tag: string;
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<boolean> {
  const cfg = readSmtpConfig();
  if (!cfg) {
    console.warn(`[${tag}] SMTP env not set; skipping`);
    return false;
  }

  try {
    const transporter = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.port === 465, // 465 = implicit TLS; 587/2525 = STARTTLS
      auth: { user: cfg.user, pass: cfg.pass },
      // Never let a slow or unreachable relay hang the request.
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 10000,
    });

    await transporter.sendMail({
      from: `"${cfg.fromName}" <${cfg.from}>`,
      to,
      replyTo: process.env.EMAIL_REPLY_TO || cfg.from,
      subject,
      html,
      text,
      headers: {
        // Nudge Gmail to treat this as a 1:1 transactional message (Primary
        // tab) and not bulk mail. Not a guarantee: sender domain auth (DKIM,
        // DMARC) and lighter content matter far more.
        "X-Entity-Ref-ID": randomUUID(),
      },
    });
    return true;
  } catch (error) {
    console.error(`[${tag}] send failed:`, error);
    return false;
  }
}
