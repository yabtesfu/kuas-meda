import "server-only";

/**
 * Sends one transactional email through Brevo's HTTP API. The SMTP relay that
 * Supabase Auth uses is the same account, but a Cloudflare Worker cannot open
 * an SMTP connection, so the app posts to the API instead. Never throws: it
 * returns false when the key is not set (local dev) or Brevo refuses, so a
 * caller decides what a missed email means. `tag` names the email in the
 * logs. The message itself is never logged.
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
  const apiKey = process.env.BREVO_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) {
    console.warn(`[${tag}] BREVO_API_KEY or EMAIL_FROM not set; skipping`);
    return false;
  }

  try {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": apiKey, "content-type": "application/json" },
      body: JSON.stringify({
        sender: { name: process.env.EMAIL_FROM_NAME || "Kuas Meda", email: from },
        to: [{ email: to }],
        replyTo: { email: process.env.EMAIL_REPLY_TO || from },
        subject,
        htmlContent: html,
        textContent: text,
        // Nudge Gmail to treat this as a 1:1 transactional message (Primary
        // tab) and not bulk mail. Not a guarantee: sender domain auth (DKIM,
        // DMARC) and lighter content matter far more.
        headers: { "X-Entity-Ref-ID": crypto.randomUUID() },
      }),
      // Never let a slow or unreachable API hang the request.
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) {
      console.error(`[${tag}] send failed: ${res.status} ${await res.text()}`);
      return false;
    }
    return true;
  } catch (error) {
    console.error(`[${tag}] send failed:`, error);
    return false;
  }
}
