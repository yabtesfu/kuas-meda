# Email Setup for Kuas Meda

This guide fixes the problem where signup confirmations and password-reset OTPs only reach one inbox. It walks you through wiring **custom SMTP via Brevo** into Supabase Auth using a single verified sender — **no domain purchase required**.

## Why the built-in email only reaches one address

Supabase's default email service runs on a shared, best-effort SMTP relay that Supabase deliberately locks down. As of the change that took effect on **26 September 2024** (still current in 2025–2026), it (a) is capped at just **2 emails per hour** for the whole project, and (b) **only delivers to addresses that belong to your project's organization/team** — every other recipient fails with `Email address not authorized`. Your own email works because you're the org owner (an allowlisted team member); real external users are not on that allowlist, so they silently get nothing. Supabase officially calls this service testing-only and tells anyone with real users to configure custom SMTP.

## Recommended fix: Brevo custom SMTP (single verified sender, no domain)

Brevo lets you verify **one "from" address you already control** (e.g. a Gmail) and immediately send transactional email to any recipient. The free plan sends **300 emails/day forever, no credit card**. Because you haven't authenticated a domain, Brevo automatically rewrites your visible sending domain to a shared subdomain like `yourname@<account-id>.brevosend.com` — mail still reaches everyone (see Deliverability below).

Follow every step in order.

1. **Create a Brevo account.** Go to [brevo.com](https://www.brevo.com) and sign up for the free plan (no credit card). Click the activation link Brevo emails to your signup address.
2. **Verify a single sender.** In Brevo, open **Settings → Senders, Domains & Dedicated IPs → Senders tab → Add a sender**. Enter a *From name* and the *From email* you control (e.g. your Gmail). Brevo sends a confirmation code/link to that inbox — open it and confirm to mark the sender **verified**. No domain is needed.
3. **Know what the `brevosend.com` rewrite is.** Because you have not authenticated a domain (no DKIM in DNS), Brevo automatically rewrites the visible From to a shared subdomain such as `yourname@<your-account-id>.brevosend.com`. This is automatic and lets you send to any recipient. You do nothing here.
4. **Generate an SMTP key.** In Brevo, open the top-right menu → **SMTP & API** → **SMTP tab**. Copy the **Login** string shown (format `xxxxxx@smtp-brevo.com`), then click **Generate a new SMTP key** and copy the key value now. This key is your SMTP password. **Use the SMTP key, NOT an API key** — an API key here causes `535 5.7.8 Authentication failed`.
5. **Open Supabase SMTP settings.** In the Supabase Dashboard go to **Authentication → Emails → SMTP Settings** (direct URL: `https://supabase.com/dashboard/project/_/auth/smtp`). Toggle **Enable Custom SMTP** on.
6. **Fill in the SMTP fields exactly:**
   - **Sender email** = your verified Brevo sender (e.g. your Gmail from step 2)
   - **Sender name** = anything (e.g. `Kuas Meda`)
   - **Host** = `smtp-relay.brevo.com`
   - **Port** = `587` (STARTTLS; use `465` for SSL or `2525` as a fallback if 587 is blocked)
   - **Username** = the SMTP **Login** from step 4 (`xxxxxx@smtp-brevo.com`)
   - **Password** = the **SMTP key** from step 4
   - **Minimum interval between emails** = leave at default (60s) unless you need it lower
7. **Save.** Supabase test-connects on save, so a wrong host/password fails immediately. Check for a trailing space in the Host field if it errors.
8. **Test end-to-end.** Trigger a signup and a password reset in the app and confirm both arrive at an arbitrary external address (they'll show as coming from the `@…brevosend.com` subdomain).

## Bump the Auth rate limit after enabling SMTP

Enabling custom SMTP raises the cap off the built-in 2/hour, but it **starts at a deliberately low 30 messages/hour**. Go to **Authentication → Rate Limits** (`https://supabase.com/dashboard/project/_/auth/rate-limits`) and raise **"Rate limit for sending emails"** to fit your signup traffic — but keep it comfortably **under Brevo's 300 emails/day** free cap. If needed, also raise the OTP limit (default 30 OTPs/hour). Don't set it sky-high; a huge limit just invites bounces that hurt your sending reputation.

## The recovery email template must use `{{ .Token }}`

Your `/forgot-password` flow verifies with `verifyOtp({ email, token, type: 'recovery' })`, which consumes the **6-digit code**. That code is surfaced **only** by `{{ .Token }}`.

1. Go to **Authentication → Emails → Templates** and edit the **Reset Password** template.
2. Make sure the body uses **`{{ .Token }}`** to print the 6-digit OTP — **not** `{{ .ConfirmationURL }}` (that's a magic link) and **not** `{{ .TokenHash }}` (that's a hashed value for building your own link, not the enterable code).

## Alternatives without a domain

- **SendGrid — Single Sender Verification (no domain, but no longer free).** Verifies one from-address (no DNS), so it can reach any recipient. However, SendGrid **retired its permanent free tier on 27 May 2025** — new accounts get roughly a 60-day trial, then it's paid. If you use it: Host `smtp.sendgrid.net`, Port `587`, Username the literal string `apikey`, Password = your SendGrid API key, Sender = your verified single-sender address.
- **Resend — needs a domain.** Resend's `onboarding@resend.dev` sandbox **only delivers to the email you signed up with** (the account owner), and it refuses to relay from any unverified domain. It's an excellent option — 3,000 emails/month free — but only *after* you add and DNS-verify one domain, so it does not fit a no-domain setup.

For a genuinely free, no-domain path today, **Brevo (above) is the best fit**.

## Deliverability (avoid the spam folder)

Sending through Brevo's shared `brevosend.com` subdomain means you don't own the sending domain — DKIM/SPF/DMARC pass for **Brevo's** domain, not yours, and you share reputation with other unauthenticated senders. That's acceptable for low-volume Auth mail, but the machine-looking From raises Spam/Promotions risk. To improve inbox placement without a domain:

- **Verify the single sender properly** and use an address you actually control; an unverified/mismatched From is an instant spam signal.
- **Keep volume low and warm up.** Auth mail is naturally low-volume; stay well under **5,000/day** so Gmail/Yahoo's strict bulk-sender rules don't bite.
- **Write clean transactional copy.** Short plain subjects (e.g. `Confirm your email`, `Your reset code`), minimal links/images, no emoji, no marketing language.
- **Never inject unsanitized user data** (display names, usernames) into Auth templates — it lets attackers smuggle spammy/phishing text through your trusted channel.
- **Separate Auth from marketing.** Send any marketing through a different service/sender so marketing complaints can't drag down Auth deliverability.
- **Monitor** Brevo's logs for bounces/complaints; keep your spam-complaint rate under **0.3%** (ideally under **0.1%**).

## When you eventually need a real domain

Move to a custom domain once you want a **recognizable From** (no `brevosend.com` rewrite), **DKIM/SPF/DMARC alignment you control**, volumes approaching the **5,000/day** bulk-sender line, or you keep landing in Spam/Promotions. At that point:

1. Buy a domain and, in your provider (Brevo, or switch to Resend's 3,000/mo free tier), **authenticate it** by adding the SPF/DKIM (and DMARC) DNS records — ideally on a dedicated subdomain like `auth.kuasmeda.com`, kept separate from any marketing subdomain.
2. Update Supabase's **Sender email** to an address on that authenticated domain.
3. Optionally set a **Supabase project custom domain** so verification links match your brand.

Until then, the Brevo single-sender setup above delivers to all your users for free.

## Step-by-step: authenticate your own domain in Brevo (the real fix)

This is the change that stops Gmail hiding your email images and filing mail under Spam/Promotions. Once **your** domain passes SPF + DKIM + DMARC, Gmail trusts the sender, auto-loads images, and files the transactional mail in Primary.

### 0. Prerequisite — a domain you control

You need a domain whose DNS you can edit. **A `*.vercel.app` subdomain will NOT work** — you can't edit vercel.app's DNS. If you don't own one, buy a cheap domain (~$10/yr at Cloudflare, Namecheap, or Porkbun). Everything below uses `kuasmeda.com` as the example — substitute your real domain everywhere.

### 1. Add the domain in Brevo

Brevo → **Settings → Senders, Domains & Dedicated IPs → Domains tab → Add a domain**. Enter `kuasmeda.com` and continue. Brevo then shows the exact DNS records to add. **Copy Brevo's exact values** — the DKIM key and the ownership code are unique to your account and can't be guessed or copied from here.

### 2. Add these DNS records at your registrar

Open your domain's DNS (Cloudflare, Namecheap, etc.) and add:

| Purpose | Type | Host / Name | Value |
|---|---|---|---|
| Brevo ownership | TXT | `@` (root) | `brevo-code:XXXXXXXX` ← the exact code Brevo shows you |
| DKIM | TXT | the `…_domainkey` host Brevo shows (often `mail._domainkey`) | `k=rsa; p=…` ← the exact long key Brevo shows you |
| SPF | TXT | `@` (root) | `v=spf1 include:spf.brevo.com ~all` |
| DMARC | TXT | `_dmarc` | `v=DMARC1; p=none; rua=mailto:dmarc@kuasmeda.com; fo=1` |

Notes:
- **SPF:** a domain may have only **one** SPF TXT record. If one already exists, merge `include:spf.brevo.com` into it (e.g. `v=spf1 include:spf.brevo.com include:_spf.google.com ~all`) — do not add a second SPF record.
- **DKIM host:** if your DNS UI auto-appends the domain, enter just the label (`mail._domainkey`), not the full `mail._domainkey.kuasmeda.com`.
- **Cloudflare:** set every one of these to **DNS only** (grey cloud), never proxied.
- **DMARC:** start with `p=none` (monitor only). After a week of clean reports, tighten to `p=quarantine`, then later `p=reject`.

### 3. Verify in Brevo

Back on Brevo's Domains screen, click **Authenticate / Verify**. DNS propagation takes anywhere from a few minutes to a couple of hours. When all rows go green, the domain is authenticated and Brevo stops rewriting your From to `…@brevosend.com`.

### 4. Point the sender at the domain

1. Brevo → **Senders** → add and verify a sender on the domain, e.g. `no-reply@kuasmeda.com` (or `auth@kuasmeda.com`).
2. Supabase → **Authentication → Emails → SMTP settings** → set **Sender email** to that same `no-reply@kuasmeda.com` and save.
3. Update `EMAIL_FROM` (the welcome-email env) to the same address — in `.env.local` and on Vercel.

### 5. Re-test

Sign up a fresh test account and trigger a password reset. The From now reads `no-reply@kuasmeda.com`, images load automatically, and confirm / reset / OTP land in **Primary**.

> Caveat: the **welcome** email is image-heavy with marketing-style copy, so Gmail may still file *that one* under Promotions on content alone, even with a perfect domain. Transactional mail (confirm / reset / OTP) is what benefits most. For the welcome in Primary too, switch it to a lighter, text-forward layout.
