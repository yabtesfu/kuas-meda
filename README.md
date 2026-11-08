# <img src="app/icon.svg" alt="Kuas Meda logo" height="34" align="top" /> Kuas Meda

A football field booking and player matching platform for **Addis Ababa, Ethiopia**.

Kuas Meda helps players find nearby pitches, see available time slots, and join
open groups. It gives field operators one place to publish availability and say
who has paid, and it gives admins the tools to appoint operators, register
fields, and settle disputes. It replaces the manual booking culture on the
city's fast growing pitches, where whoever arrives or shouts first gets the
slot.

Runs on **real Supabase auth + Postgres**, with Row Level Security as the
security boundary.

## Tech stack

* **Next.js 16** (App Router, Server Actions) with **TypeScript**
* **Tailwind CSS** with a custom football theme, in light and dark modes
* Lightweight UI primitives in the shadcn style (no heavy dependencies)
* **Supabase** for Auth, Postgres, and RLS
* **WebAuthn passkeys** for quick sign in, built with zero new dependencies
* **Leaflet** for the field maps, loaded behind a client boundary
* **Brevo** HTTP API for the app's own emails
* Bilingual throughout (English / አማርኛ)
* Deployed on **Cloudflare Workers** through the OpenNext adapter

## 1. The three roles

The whole product is split by role. Each role gets its **own** pages, its own
navigation, and its own dashboard; they never share a surface.

| | **Player** | **Field operator** | **Admin** |
|---|---|---|---|
| How they get an account | Signs up at `/signup` | **Created by an admin** | Seeded |
| Browses fields & groups | ✅ | ❌ | ❌ (sees them in the admin section) |
| Registers a field | ❌ | ❌ | ✅ |
| Sets a pitch available / booked / out of service / under construction | ❌ | ✅ (own fields only) | ✅ (override) |
| Publishes time slots | ❌ | ✅ | n/a |
| Tracks who paid this month | ❌ (sees their own) | ✅ | ✅ |
| Removes a player from a squad | ✅ (captain, own group) | ✅ (nonpayment) | ✅ |
| Rates players / fields / operators | ✅ | n/a | reads everything |
| Approves & suspends operators | ❌ | ❌ | ✅ |
| Bans users | ❌ | ❌ | ✅ |
| Decides disputes | ❌ | escalates only | ✅ |

**There is no public operator signup.** An admin creates the operator's login
from *Admin → Field operators → Create operator*, approves them, and assigns
their field. The database enforces it too: a trigger forces every self created
profile to `player`, so setting `role: "admin"` in the signup payload does
nothing.

**The welcome page is for guests only.** Once you have an account, `/` redirects
to your role's dashboard; you only see the marketing page again after logging
out.

## 2. Project setup

```bash
npm install
npm run dev        # → http://localhost:3000

npm run typecheck
npm run lint
npm run build
```

You need a Supabase project; see sections 3 and 4.

Before creating, changing or running tests, read [TESTING.md](TESTING.md).
It records the standing rules for fictional fixtures, local execution,
credentials and generated output.

## 3. Database

Three files, applied in this order:

1. **[`supabase/schema.sql`](supabase/schema.sql)**: the whole database. Enums,
   tables, indexes, triggers, and every RLS policy. It is idempotent: safe on a
   fresh project *and* safe to run again over a previous version (it migrates
   the old `field_status` values and adds new columns, `username` included, in
   place).
2. **[`supabase/seed-fields.sql`](supabase/seed-fields.sql)**: the three real
   Addis Ababa pitches with their coordinates and photos. Also safe to run
   again.
3. **[`supabase/seed-slots.sql`](supabase/seed-slots.sql)**: a rolling seven
   days of demo availability for the seeded pitches. Insert only and safe to
   run again, so slots created by operators are never touched or duplicated.

### RLS hardening migration

Existing databases that already run `schema.sql` should also apply
**[`supabase/migration-rls-hardening.sql`](supabase/migration-rls-hardening.sql)**.
It closes the group-member, group-update, booking, and teammate-rating RLS
gaps. Fresh databases receive the same rules directly from `schema.sql`.

If your database predates usernames,
[`supabase/migration-username.sql`](supabase/migration-username.sql) adds the
column and its unique index on its own; a fresh database created from
`schema.sql` needs nothing extra.

Then create your first admin, by hand, once:

```sql
-- after signing up normally at /signup:
update profiles set role = 'admin' where id = '<your_user_id>';
```

### What's in the schema

`profiles`, `fields`, `field_images`, `field_slots`, `groups`, `group_members`,
`group_applications`, `bookings`, `group_dues`, `ratings`, `field_ratings`,
`operator_ratings`, `reports`.

Four things worth knowing:

* **`group_dues`** is a monthly ledger with one row per player. A group's
  booking can be settled while one member still owes; that member is the one
  the operator may remove. Players see their own ledger on their dashboard.
* **Field reviews are public** (score *and* comment). **Operator reviews are
  partly public**: the score rolls up into the operator's visible rating, but
  the written comment is readable only by its author and by admins, so an admin
  can investigate an operator whose reviews keep coming in bad.
* **Usernames are unique ignoring case**, enforced by a unique index on
  `lower(username)`. The app validates the format and checks availability live;
  the database settles the one thing the app cannot, two people racing for the
  same handle.
* **Triggers enforce ownership at the column level**, because RLS stops at the
  row. `fields_operator_update_guard` lets an assigned operator change their
  field's `status` and nothing else; `profiles_enforce_role` stops anyone
  handing themselves a role.

## 4. Environment variables and email

Copy `.env.local.example` to `.env.local`:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon_key>
NEXT_PUBLIC_USE_SUPABASE=true

# Server only. Required for Admin → Create operator login.
SUPABASE_SERVICE_ROLE_KEY=<service_role_key>

# Optional. The field maps already work with the keyless Google embed;
# set this only to upgrade to the official Maps Embed API.
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=

# Optional. App emails through the Brevo API; leave blank to skip them.
BREVO_API_KEY=
EMAIL_FROM=
EMAIL_FROM_NAME=Kuas Meda
EMAIL_REPLY_TO=
```

`SUPABASE_SERVICE_ROLE_KEY` bypasses RLS entirely. It is never prefixed with
`NEXT_PUBLIC_`, is guarded by `server-only`, and is used for exactly one thing:
`auth.admin.createUser` when an admin opens an operator's account. Without it
everything else still works; the admin just uses *Promote a user* instead.

Supabase sends the confirmation and password reset emails itself, but its stock
mailer only delivers to your own team members. Follow
[`EMAIL-SETUP.md`](EMAIL-SETUP.md) to wire **Brevo custom SMTP** into Supabase
Auth with a single verified sender and no domain purchase. The photo rich
templates to paste into the Supabase dashboard live in
`supabase/email-templates/`, and their images are served from `public/email/`.

## 5. Accounts and signing in

* Every account carries a unique **@username**, claimed at signup with a live
  availability check. Login accepts **email or username**.
* Passwords need at least 8 characters with an uppercase letter, a lowercase
  letter, a digit, and a special character. Signup shows the rules as a live
  checklist, and every password field (login, signup, OTP reset) has a
  show/hide toggle and a confirm twin. All auth forms carry real autocomplete
  roles, so browser and phone password managers save, fill, and update
  credentials.
* After the first password login the app offers a **passkey** for quick sign
  in. It is real WebAuthn: the public key lives in Supabase `app_metadata`, and
  the server verifies challenge, origin, RP ID, counter, and the ES256/RS256
  signature before minting a single use magic link token that `verifyOtp`
  turns into the session.
* Password reset is an emailed OTP code flow with a live resend cooldown.
* **Continue with Google** is for players. A new Google account gets its player
  profile in `/auth/callback`, with a handle made from the Google name, and
  lands on `/signup/finish` to check the name and pick the handle. Supabase links a Google identity to any account with the same
  verified email, so the callback reads how the session was made from the
  verified token and ends a Google session on an operator or admin account:
  staff log in with their password. Setup: a Google Cloud OAuth client (Web)
  whose redirect URI is `https://<project-ref>.supabase.co/auth/v1/callback`,
  its ID and secret pasted into Supabase under Authentication, Providers,
  Google, and `/auth/callback` on the site's redirect allow list.
* Confirmed new accounts get a welcome email, sent by the app itself over the
  same Brevo SMTP (`lib/email/welcome.ts`). Leaving the Brevo vars blank skips
  it; signup still works.

## 6. Fields and booking

The `/fields` directory ships the whole bookable week with the page, so every
filter change (search, sub city, size, price, rating, sort, day, time of day)
recomputes instantly without a round trip. Desktop gets a draggable hero
collage carrying a live availability calendar; phones get a swipe carousel.
Cards show the selected day's open slots as chips.

The field page has a photo gallery, stat tiles, a satellite location map, and a
booking rail: a month calendar badged with each day's open slot count, and a
slot list that files a **pending request** for the operator to approve.

## 7. Folder structure

```
app/
  page.tsx                    # welcome page for guests; redirects when signed in
  auth/callback/              # Supabase auth code exchange
  banned/                     # what a banned account sees
  fields/                     # PLAYER: directory + /fields/[id] detail, reviews, booking
  groups/                     # PLAYER: browse, /groups/[id] squad, /groups/create
  applications/               # PLAYER: their applications
  dashboard/
    player/                   # matches, dues owed, removals, applications
    operator/                 # fields with status control, slots, bookings
      groups/                 # squads, monthly dues per player, removals
      reports/                # escalate an incident to an admin
    admin/                    # platform overview
      operators/              # create, approve, suspend operators
      fields/                 # register fields, assign operators, force status
      users/                  # every account, ban and unban
      reports/                # decide disputes and carry out the action
  login/ signup/ forgot-password/ logout/ profile/ support/ about/
components/
  ui/                         # button, card, badge, input, select, … primitives
  password-input, status-badges, rating-stars, field-gallery, field-map,
  field-reviews, site-header, site-footer, field-card, group-card,
  dashboard-shell, plus the landing / about / support scenes, …
lib/
  auth/roles.ts               # role → route map, field status vocabulary
  auth/require-role.ts        # requireUser / requireRole / requireApprovedOperator
  auth/password-policy.ts     # the strength rules the signup checklist shows
  auth/username.ts            # username validation, availability, race handling
  auth/passkey-actions.ts     # WebAuthn registration and login, server side
  auth/webauthn-verify.ts     # challenge, origin, RP ID, counter, signature checks
  data/                       # server only reads: admin, operator, fields, groups, bookings
  email/welcome.ts            # the welcome email sent over Brevo SMTP
  fields/availability.ts      # the bookable week the directory filters against
  supabase/                   # browser, server, middleware, and admin clients
  nav.ts  utils.ts  match-score.ts  i18n
types/database.ts             # shared domain types (mirror the SQL schema)
public/field-photos/          # optimized photos for the three real pitches
                              # (deliberately NOT under /fields, since that
                              #  prefix is a route gated by role)
public/email/                 # hero images and logo used by the email templates
supabase/schema.sql           # full Postgres schema + triggers + RLS
supabase/seed-fields.sql      # the three real fields + their galleries
supabase/seed-slots.sql       # a rolling week of demo slots, insert only
supabase/migration-username.sql   # adds usernames to databases created earlier
supabase/email-templates/     # paste these into Supabase Auth email templates
EMAIL-SETUP.md                # Brevo custom SMTP walkthrough, no domain needed
scroll-world/                 # vendored agent skill used while building the
                              # landing scroll scenes; a dev tool, not shipped
```

## 8. How authorization is layered

1. **Middleware** (`lib/supabase/middleware.ts`) refreshes the session, keeps
   signed out users off private routes, sends each role to its own surface, and
   diverts banned accounts to `/banned`. Fast, runs at the edge, **UX only**.
   The guest only redirect applies to GET navigation alone, so server action
   POSTs on auth pages pass through.
2. **`requireRole()` in every `page.tsx`** is the server side gate.
3. **Server Actions prove the caller again.** They are public HTTP endpoints,
   so hidden UI is not authorization. Each one checks the role *and* that the
   target row belongs to the caller.
4. **RLS + triggers in Postgres** are the last line, and the only one that
   matters if the others are bypassed.

## 9. The three seeded fields

| Field | Sub city | Coordinates |
|---|---|---|
| CMC Football Pitch | Yeka | 9.0192696, 38.8514509 |
| Friends Football Arena | Bole | 9.0006872, 38.8127876 |
| Japan \| Bole \| Football Court | Bole | 8.988759, 38.7813043 |

Photos live in `public/field-photos/<slug>/` (`card.webp` is the card
background, the numbered files are the gallery). Prices and monthly fees in the
seed are **placeholders**; set the real ones from *Admin → Fields → Edit*.
Their demo availability comes from `seed-slots.sql`.

## Deploy to Cloudflare Workers

The app runs on Cloudflare Workers through the OpenNext adapter:
`wrangler.jsonc` names the Worker and turns on `nodejs_compat`,
`open-next.config.ts` is the adapter config, and `npm run deploy` builds and
uploads. Production deploys from GitHub through Workers Builds, so anyone with
push access to the repo can ship: connect the repo under the Worker's
**Settings → Builds** with build command `npx opennextjs-cloudflare build` and
deploy command `npx opennextjs-cloudflare deploy`, and put the env vars above
under both **Variables and Secrets** (for the running Worker) and **Build
variables** (the `NEXT_PUBLIC_` ones are baked in at build time). Set
`NEXT_PUBLIC_SITE_URL` to the site's public address; the app emails link to it.
Every other branch gets a preview URL on its pull request.

Two things the Worker runtime changes: the app mails through Brevo's HTTP API
rather than SMTP, since a Worker cannot open an SMTP socket, and `next/image`
resizes through the `IMAGES` binding, which is Cloudflare Images and billed
past its free allowance. `npm run preview` runs the built Worker locally.

> Deliberately not included yet: Chapa or other payment integration (the dues
> ledger records status, it does not move money), push notifications, and AI
> matching. The match score is a documented placeholder built from five
> signals.
