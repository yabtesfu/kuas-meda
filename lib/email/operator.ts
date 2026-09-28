import "server-only";

import { sendEmail } from "./brevo";

/**
 * The two emails an admin's "Add a field operator" form sends: the login for a
 * freshly created operator, and a note to a player who was promoted. Same
 * shell as the Auth templates in supabase/email-templates, built here because
 * the values are per operator. Both return whether the email went out, so the
 * form can tell the admin to pass the login on by hand when it did not.
 */

// A trusted base, never the request's origin (see lib/email/welcome.ts).
const SITE =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") ||
  "https://kuas-meda.yabtesfu.workers.dev";

const FONT =
  "font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;";

/** The admin types these values, and an email client renders them as HTML. */
function esc(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function shell({
  preview,
  eyebrow,
  title,
  lead,
  box,
  note,
}: {
  preview: string;
  eyebrow: string;
  title: string;
  lead: string;
  /** Rows of the highlighted box, already escaped. */
  box: string;
  note: string;
}) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${title}</title>
<style>
  :root { color-scheme: light dark; supported-color-schemes: light dark; }
  @media (prefers-color-scheme: dark) {
    .em-body    { background-color:#070D14 !important; }
    .em-card    { background-color:#0C151E !important; border-color:#1B2A36 !important; }
    .em-eyebrow { color:#4ADE80 !important; }
    .em-title   { color:#F3F7F5 !important; }
    .em-sub     { color:#9DAEBC !important; }
    .em-muted   { color:#66788A !important; }
    .em-link    { color:#4ADE80 !important; }
    .em-box     { background-color:#0F1D17 !important; border-color:#1F3A2B !important; }
    .em-key     { color:#9DAEBC !important; }
    .em-val     { color:#F3F7F5 !important; }
  }
</style>
</head>
<body class="em-body" style="margin:0;padding:0;background-color:#EBF1EE;" bgcolor="#EBF1EE">
<span style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;color:#EBF1EE;">${preview}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="em-body" bgcolor="#EBF1EE" style="background-color:#EBF1EE;">
<tr><td align="center" style="padding:40px 16px 24px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;">
<tr><td align="center" style="padding:0 0 24px;">
<a href="${SITE}" style="text-decoration:none;"><img src="${SITE}/email/kuasmeda-logo-badge.png" width="210" height="71" alt="KuasMeda ኳስ ሜዳ" style="display:block;border:0;"></a>
</td></tr>
<tr><td class="em-card" bgcolor="#FFFFFF" style="background-color:#FFFFFF;border:1px solid #E4EAE7;border-radius:22px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
<tr><td align="center" style="padding:36px 40px 6px;">
<div class="em-eyebrow" style="${FONT}font-size:12px;font-weight:800;letter-spacing:2px;color:#15803D;line-height:16px;">${eyebrow}</div>
<div class="em-title" style="${FONT}font-size:30px;font-weight:900;letter-spacing:-0.02em;color:#0B1420;padding:12px 0 0;line-height:36px;">${title}</div>
<div class="em-sub" style="${FONT}font-size:15px;font-weight:400;color:#54636F;padding:14px 0 0;line-height:24px;">${lead}</div>
</td></tr>
<tr><td style="padding:22px 40px 8px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
<tr><td class="em-box" bgcolor="#F0FAF4" style="background-color:#F0FAF4;border:1px solid #CDEBD8;border-radius:16px;padding:20px 24px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${box}</table>
</td></tr>
</table>
</td></tr>
<tr><td align="center" style="padding:16px 40px 8px;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center">
<tr><td align="center" bgcolor="#16A34A" style="background-color:#16A34A;border-radius:999px;">
<a href="${SITE}/login" style="display:inline-block;padding:14px 34px;${FONT}font-size:15px;font-weight:900;color:#FFFFFF;text-decoration:none;">Log in to Kuas Meda</a>
</td></tr>
</table>
</td></tr>
<tr><td align="center" style="padding:14px 40px 34px;">
<div class="em-muted" style="${FONT}font-size:12px;font-weight:400;color:#7C8A97;line-height:19px;">${note}</div>
</td></tr>
</table>
</td></tr>
<tr><td align="center" style="padding:26px 24px 8px;">
<div style="${FONT}font-size:12px;"><a class="em-link" href="${SITE}/support" style="color:#15803D;text-decoration:none;font-weight:600;">Support</a></div>
<div class="em-muted" style="padding:10px 0 0;${FONT}font-size:12px;font-weight:400;color:#7C8A97;">Kuas Meda &middot; Addis Ababa</div>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

/** A label over its value, so a long address or a password never wraps mid word. */
function row(key: string, value: string, mono = false) {
  const face = mono ? "font-family:ui-monospace,Menlo,Consolas,monospace;letter-spacing:1px;" : FONT;
  return `<tr><td style="padding:6px 0;">
<div class="em-key" style="${FONT}font-size:12px;font-weight:600;color:#54636F;line-height:18px;">${key}</div>
<div class="em-val" style="${face}font-size:16px;font-weight:700;color:#0B1420;line-height:24px;word-break:break-word;">${value}</div>
</td></tr>`;
}

/** A new operator's login: their email, the temporary password, where to go. */
export async function sendOperatorLoginEmail({
  to,
  name,
  password,
  subCity,
}: {
  to: string;
  name: string;
  password: string;
  subCity: string;
}): Promise<boolean> {
  const first = name.split(/\s+/)[0];
  return sendEmail({
    tag: "operator-login-email",
    to,
    subject: "Your Kuas Meda operator login",
    html: shell({
      preview: "Your login and temporary password for the operator console.",
      eyebrow: "FIELD OPERATOR",
      title: `Welcome, ${esc(first)}`,
      lead: `A Kuas Meda admin created a field operator account for you, covering ${esc(subCity)}. Log in with the details below.`,
      box:
        row("Email", esc(to)) +
        row("Temporary password", esc(password), true),
      note: "Change this password from your profile after your first login. If you were not expecting this email, ignore it and tell us through Support.",
    }),
    text:
      `Welcome, ${first}. A Kuas Meda admin created a field operator account for you, covering ${subCity}.\n\n` +
      `Email: ${to}\nTemporary password: ${password}\n\n` +
      `Log in at ${SITE}/login and change this password from your profile after your first login.`,
  });
}

/** A note to a player whose account an admin turned into a field operator. */
export async function sendOperatorPromotedEmail({
  to,
  name,
  subCity,
}: {
  to: string;
  name: string;
  subCity: string;
}): Promise<boolean> {
  const first = name.split(/\s+/)[0];
  return sendEmail({
    tag: "operator-promoted-email",
    to,
    subject: "You are now a Kuas Meda field operator",
    html: shell({
      preview: "Your account is now a field operator account, pending approval.",
      eyebrow: "FIELD OPERATOR",
      title: `Good news, ${esc(first)}`,
      lead: "A Kuas Meda admin made your account a field operator account. Your login stays the same: same email, same password.",
      box:
        row("Covers", esc(subCity)) +
        row("Status", "Waiting for admin approval"),
      note: "Your fields unlock once an admin approves the account. If you did not ask for this, tell us through Support.",
    }),
    text:
      `Good news, ${first}. A Kuas Meda admin made your account a field operator account, covering ${subCity}. ` +
      `Your login stays the same. Your fields unlock once an admin approves the account.\n\n${SITE}/login`,
  });
}
