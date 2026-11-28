# Email setup

How Kuas Meda sends mail, and why it is wired this way.

Signup confirmations and password reset codes go out through **custom SMTP on
Brevo**, using one verified sender and no purchased domain. Supabase Auth sends
them; the app sends the welcome email and the field operator emails (a new
operator's login, and a note to a promoted player) through the same Brevo
account's HTTP API, with `BREVO_API_KEY`, because the Cloudflare Worker it runs
on cannot open an SMTP connection.

## Why the built in Supabase mailer is not enough

Supabase's default email service runs on a shared, best effort relay that
Supabase deliberately locks down. Since the change that took effect on
**26 September 2024** (still the case through 2026) it:

* is capped at **2 emails per hour** for the whole project, and
* **only delivers to addresses inside the project's organization or team**.
  Every other recipient fails with `Email address not authorized`.

Mail to the org owner arrives, because the owner is on that allowlist. Real
users are not, so their confirmation silently never lands. Supabase calls the
service testing only and points anyone with real users at custom SMTP.

## Brevo, one verified sender, no domain

Brevo verifies **a single from address you already control**, a Gmail included,
and then relays to any recipient. The free plan carries **300 emails a day,
permanently, with no card**. With no authenticated domain, Brevo rewrites the
visible sending domain to a shared subdomain, `yourname@<account-id>.brevosend.com`.
Mail still reaches everyone. See Deliverability below for what that costs.

### 1. Brevo account

[brevo.com](https://www.brevo.com), free plan, no card. Activate through the
link Brevo emails to the signup address.

### 2. Verify one sender

**Settings → Senders, Domains & Dedicated IPs → Senders tab → Add a sender**.
Give a from name and the from address you control. Brevo mails a confirmation
to that inbox; confirming marks the sender **verified**. No domain involved.

### 3. The brevosend.com rewrite

With no DKIM record in DNS, Brevo rewrites the visible from address to a shared
subdomain such as `yourname@<your-account-id>.brevosend.com`. This is automatic
and is what allows sending to any recipient. Nothing to configure.

### 4. SMTP key

Top right menu → **SMTP & API** → **SMTP tab**. Copy the **Login** string, in
the shape `xxxxxx@smtp-brevo.com`, then **Generate a new SMTP key** and copy the
key immediately. That key is the SMTP password.

It must be the **SMTP key, not an API key**. An API key in this field fails with
`535 5.7.8 Authentication failed`.

### 5. Supabase SMTP settings

**Authentication → Emails → SMTP Settings**
(`https://supabase.com/dashboard/project/_/auth/smtp`). Turn **Enable Custom
SMTP** on and fill it in exactly:

| Field | Value |
|---|---|
| Sender email | the verified Brevo sender from step 2 |
| Sender name | `Kuas Meda` |
| Host | `smtp-relay.brevo.com` |
| Port | `587` for STARTTLS. `465` for SSL, `2525` if 587 is blocked |
| Username | the SMTP **Login** from step 4 (`xxxxxx@smtp-brevo.com`) |
| Password | the **SMTP key** from step 4 |
| Minimum interval between emails | default 60s |

Supabase test connects on save, so a wrong host or password fails on the spot. A
trailing space in the Host field is the usual cause.

### 6. Confirm end to end

A real signup and a real password reset, both to an outside address. They arrive
from the `@…brevosend.com` subdomain.

## The Auth rate limit needs raising too

Custom SMTP lifts the built in 2 per hour cap, but it lands on a deliberately
low **30 messages per hour**. **Authentication → Rate Limits**
(`https://supabase.com/dashboard/project/_/auth/rate-limits`), raise **Rate
limit for sending emails** to match real signup traffic, and keep it
comfortably **under Brevo's 300 a day**. The OTP limit (default 30 an hour) may
need the same. Setting either sky high only invites bounces, which cost sending
reputation.

## The recovery template has to use `{{ .Token }}`

`/forgot-password` verifies with `verifyOtp({ email, token, type: 'recovery' })`,
which consumes the **six digit code**. Only `{{ .Token }}` prints that code.

**Authentication → Emails → Templates**, edit **Reset Password**, and make the
body use `{{ .Token }}`. Not `{{ .ConfirmationURL }}`, which is a magic link.
Not `{{ .TokenHash }}`, which is a hashed value for building a link yourself,
not something anyone can type in.

## The confirmation links carry `{{ .TokenHash }}`

**Confirm signup** and **Change email address** link to
`/auth/callback?token_hash={{ .TokenHash }}&type=email` (and `type=email_change`
for the second), never `{{ .ConfirmationURL }}`. That URL finishes as a PKCE
code, and a code can only be exchanged by the browser that started the signup:
opening the email on a phone, in another window, or in a private window ends
on `/login?error=exchange_failed`. A token hash is verified by the server in
whatever browser opens it. Paste the two bodies from `supabase/email-templates/`
again after any change; Supabase sends its own copy, not the file.

## The password changed notice

Supabase can email an account whenever its password changes. It is **off by
default**, and it has to be the auth server that sends it: a notice sent by the
app would miss a password changed straight against the Supabase API with a
stolen session, which is exactly the case it exists for.

**Authentication → Emails**, the security notifications group, **Password
changed**: enable it, set the subject to `Your Kuas Meda password was changed`,
and paste `supabase/email-templates/password-changed.html` as the body. The
template takes `{{ .Email }}` and `{{ .SiteURL }}` only. It goes out over the
same SMTP settings as the rest of the Auth mail.

The button in it opens `/forgot-password?secure=1`. The address is left out of
the link on purpose: a URL ends up in browser history and server logs, and the
person clicking knows their own email. That page sends the six digit code to
the inbox, and the new password ends every other session, so whoever holds the
mailbox takes the account back. Middleware lets that one link through even from
a signed in browser, since changing the password inside the app asks for the
current one.

Confirm it like the others: a real reset to an outside address, then the notice
should land within a minute of setting the new password.

## The email changed notice

Same group, **Email address changed**: enable it, subject
`Your Kuas Meda email was changed`, body
`supabase/email-templates/email-changed.html`. Supabase sends it to the **old**
address, and the template takes `{{ .Email }}` (the new one), `{{ .OldEmail }}`
and `{{ .SiteURL }}`.

There is no reset button in this one, on purpose. Once the address has changed,
reset codes go to the new inbox, so the old one cannot take the account back by
itself. The button writes to support instead, and a message from the old
address is the proof of ownership. Putting the email back is done by hand in
the Supabase dashboard, under **Authentication → Users**.

Keep **Secure email change** on in the email provider settings. It makes both
the old and the new address confirm a change, so a stolen session alone cannot
move an account to another inbox.

## What was ruled out

**SendGrid.** Single Sender Verification needs no DNS and reaches any recipient,
but SendGrid **retired its permanent free tier on 27 May 2025**; new accounts get
roughly a 60 day trial and then it is paid. If it is ever worth revisiting: host
`smtp.sendgrid.net`, port `587`, username the literal string `apikey`, password
the API key, sender the verified single sender address.

**Resend.** The `onboarding@resend.dev` sandbox **only delivers to the account
owner's own address**, and Resend refuses to relay from an unverified domain. It
is a strong option at 3,000 emails a month free, but only once a domain is added
and verified in DNS, so it does not fit a no domain setup.

Brevo is the one that works for free with no domain.

## Deliverability

Sending through Brevo's shared `brevosend.com` subdomain means the sending
domain is not ours. DKIM, SPF and DMARC pass for **Brevo's** domain, and the
reputation is shared with every other unauthenticated sender on it. That is
acceptable for low volume Auth mail, but a machine looking from address raises
the odds of Spam or Promotions. What helps, short of owning a domain:

* **Verify the single sender properly**, on an address actually controlled. An
  unverified or mismatched from address is an immediate spam signal.
* **Stay low volume.** Auth mail naturally is. Keeping well under **5,000 a day**
  stays clear of Gmail and Yahoo's strict bulk sender rules.
* **Keep the copy transactional.** Short plain subjects such as
  `Confirm your email` or `Your reset code`, few links, few images, no emoji, no
  marketing language.
* **Never put unsanitized user data** (display names, usernames) into an Auth
  template. It is a way for an attacker to push phishing text through a channel
  the recipient trusts.
* **Keep Auth and marketing apart.** Marketing goes through a different service
  and sender, so its complaints cannot drag Auth deliverability down with them.
* **Watch Brevo's logs** for bounces and complaints. Spam complaints belong under
  **0.3%**, ideally under **0.1%**.

## Moving to a real domain

Worth doing once any of these is true: a recognizable from address matters (no
`brevosend.com` rewrite), DKIM, SPF and DMARC alignment needs to be ours,
volume approaches the **5,000 a day** bulk sender line, or mail keeps landing in
Spam and Promotions.

Once **our** domain passes SPF, DKIM and DMARC, Gmail trusts the sender, loads
images without asking, and files transactional mail in Primary.

### Prerequisite

A domain whose DNS is editable. **A `*.workers.dev` subdomain will not do**, since
workers.dev's DNS is not ours to edit. A cheap domain runs about $10 a year at
Cloudflare, Namecheap or Porkbun. `kuasmeda.com` stands in for the real one
everywhere below.

### Add the domain in Brevo

**Settings → Senders, Domains & Dedicated IPs → Domains tab → Add a domain**.
Enter the domain and continue; Brevo then prints the exact DNS records. **Use
Brevo's own values.** The DKIM key and the ownership code are unique to the
account and cannot be copied from here.

### The DNS records

| Purpose | Type | Host or name | Value |
|---|---|---|---|
| Brevo ownership | TXT | `@` (root) | `brevo-code:XXXXXXXX`, the exact code Brevo shows |
| DKIM | TXT | the `…_domainkey` host Brevo shows, often `mail._domainkey` | `k=rsa; p=…`, the exact long key Brevo shows |
| SPF | TXT | `@` (root) | `v=spf1 include:spf.brevo.com ~all` |
| DMARC | TXT | `_dmarc` | `v=DMARC1; p=none; rua=mailto:dmarc@kuasmeda.com; fo=1` |

Four things that trip this up:

* **SPF allows only one record per domain.** If one already exists, merge
  `include:spf.brevo.com` into it, as in
  `v=spf1 include:spf.brevo.com include:_spf.google.com ~all`. A second SPF
  record breaks both.
* **DKIM host.** Where the DNS interface appends the domain automatically, enter
  the label alone (`mail._domainkey`), not `mail._domainkey.kuasmeda.com`.
* **Cloudflare.** Every one of these is **DNS only**, the grey cloud. Never
  proxied.
* **DMARC.** Start at `p=none`, which only reports. After a week of clean
  reports, tighten to `p=quarantine`, and later `p=reject`.

### Verify, then point the sender at it

Back on Brevo's Domains screen, **Authenticate / Verify**. Propagation runs from
a few minutes to a couple of hours. Once every row is green the domain is
authenticated and the rewrite to `…@brevosend.com` stops.

Then:

1. Brevo → **Senders**, add and verify a sender on the domain, such as
   `no-reply@kuasmeda.com`.
2. Supabase → **Authentication → Emails → SMTP settings**, set **Sender email**
   to that address.
3. `EMAIL_FROM`, the welcome email variable, to the same address, in
   `.env.local` and in the Worker's variables.

A fresh signup and a password reset should now come from
`no-reply@kuasmeda.com`, load their images without a prompt, and land in
**Primary**.

> The **welcome** email is image heavy with marketing shaped copy, so Gmail may
> still file that one under Promotions on content alone, even behind a perfectly
> authenticated domain. The transactional mail is what gains most. Getting the
> welcome into Primary too means rebuilding it lighter and text first.
