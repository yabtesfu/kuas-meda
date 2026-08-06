# Kuas Meda ⚽

A football field booking and player-matching platform for **Addis Ababa, Ethiopia**.

Kuas Meda helps players find nearby pitches, see available time slots and join
open groups; gives field operators one place to say whether their pitch is open
and who has paid; and gives admins the tools to appoint operators, register
fields, and settle disputes — replacing the manual, first-come-first-shout
system that dominates the city's fast-growing pitches.

Runs on **real Supabase auth + Postgres**, with Row Level Security as the
security boundary.

---

## Tech stack

- **Next.js 15** (App Router, Server Actions) + **TypeScript**
- **Tailwind CSS** with a custom football-inspired theme
- Lightweight **shadcn-style** UI components (no heavy dependencies)
- **Supabase** — Auth + Postgres + RLS
- Bilingual throughout (English / አማርኛ)
- **Vercel**-ready

---

## 1. The three roles

The whole product is split by role. Each role gets its **own** pages, its own
navigation, and its own dashboard — they never share a surface.

| | **Player** | **Field operator** | **Admin** |
|---|---|---|---|
| How they get an account | Signs up at `/signup` | **Created by an admin** | Seeded |
| Browses fields & groups | ✅ | ❌ | ❌ (sees them in the admin section) |
| Registers a field | ❌ | ❌ | ✅ |
| Sets a pitch available / booked / out of service / under construction | ❌ | ✅ (own fields only) | ✅ (override) |
| Publishes time slots | ❌ | ✅ | — |
| Tracks who paid this month | ❌ (sees their own) | ✅ | ✅ |
| Removes a player from a squad | ✅ (captain, own group) | ✅ (non-payment) | ✅ |
| Rates players / fields / operators | ✅ | — | reads everything |
| Approves & suspends operators | ❌ | ❌ | ✅ |
| Bans users | ❌ | ❌ | ✅ |
| Decides disputes | ❌ | escalates only | ✅ |

**There is no public operator signup.** An admin creates the operator's login
from *Admin → Field operators → Create operator*, approves them, and assigns
their field. The database enforces it too: a trigger forces every self-created
profile to `player`, so setting `role: "admin"` in the signup payload does
nothing.

**The welcome page is for guests only.** Once you have an account, `/` redirects
to your role's dashboard — you only see the marketing page again after logging
out.

---

## 2. Project setup

```bash
npm install
npm run dev        # → http://localhost:3000

npm run typecheck
npm run build
```

You need a Supabase project — see §3 and §4.

---

## 3. Database

Run these in the Supabase SQL editor, in order:

1. **[`supabase/schema.sql`](supabase/schema.sql)** — the whole database. Enums,
   tables, indexes, triggers, and every RLS policy. It is idempotent: safe on a
   fresh project *and* safe to re-run over a previous version (it migrates the
   old `field_status` values and adds new columns in place).
2. **[`supabase/seed-fields.sql`](supabase/seed-fields.sql)** — the three real
   Addis Ababa pitches with their coordinates and photos. Also re-runnable.

Then create your first admin, by hand, once:

```sql
-- after signing up normally at /signup:
update profiles set role = 'admin' where id = '<your-user-id>';
```

### What's in the schema

`profiles`, `fields`, `field_images`, `field_slots`, `groups`, `group_members`,
`group_applications`, `bookings`, `group_dues`, `ratings`, `field_ratings`,
`operator_ratings`, `reports`.

Three things worth knowing:

- **`group_dues`** is a per-player, per-month ledger. A group's booking can be
  settled while one member still owes — that member is the one the operator may
  remove. Players see their own ledger on their dashboard.
- **Field reviews are public** (score *and* comment). **Operator reviews are
  half-public**: the score rolls up into the operator's visible rating, but the
  written comment is readable only by its author and by admins, so an admin can
  investigate an operator whose reviews keep coming in bad.
- **Column-level ownership is enforced by triggers**, because RLS is row-level
  only. `fields_operator_update_guard` lets an assigned operator change their
  field's `status` and nothing else; `profiles_enforce_role` stops anyone
  handing themselves a role.

---

## 4. Environment variables

Copy `.env.local.example` to `.env.local`:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-key>
NEXT_PUBLIC_USE_SUPABASE=true

# Server-only. Required for Admin → Create operator login.
SUPABASE_SERVICE_ROLE_KEY=<service-role-key>
```

`SUPABASE_SERVICE_ROLE_KEY` bypasses RLS entirely. It is never prefixed with
`NEXT_PUBLIC_`, is guarded by `server-only`, and is used for exactly one thing:
`auth.admin.createUser` when an admin opens an operator's account. Without it
everything else still works — the admin just uses *Promote a user* instead.

---

## 5. Folder structure

```
app/
  page.tsx                    # welcome page — guests only, redirects if signed in
  banned/                     # what a banned account sees
  fields/                     # PLAYER: browse + /fields/[id] detail, reviews, booking
  groups/                     # PLAYER: browse, /groups/[id] squad, /groups/create
  applications/               # PLAYER: their applications
  dashboard/
    player/                   # matches, dues owed, removals, applications
    operator/                 # fields + status control, slots, bookings
      groups/                 # squads + per-player monthly dues + removals
      reports/                # escalate an incident to an admin
    admin/                    # platform overview
      operators/              # create / approve / suspend operators
      fields/                 # register fields, assign operators, force status
      users/                  # every account, ban / unban
      reports/                # decide disputes (and carry out the action)
  login/ signup/ forgot-password/ profile/ support/ about/
components/
  ui/                         # button, card, badge, input, select, … primitives
  status-badges, rating-stars, field-gallery, field-reviews,
  site-header, site-footer, field-card, group-card, dashboard-shell, …
lib/
  auth/roles.ts               # role→route map, field-status vocabulary
  auth/require-role.ts        # requireUser / requireRole / requireApprovedOperator
  data/                       # server-only reads: admin, operator, fields, groups
  supabase/                   # browser, server, middleware, and admin clients
  nav.ts  utils.ts  match-score.ts  i18n
types/database.ts             # shared domain types (mirror the SQL schema)
public/field-photos/          # optimized photos for the three real pitches
                              # (deliberately NOT under /fields — that prefix is
                              #  a role-gated route)
supabase/schema.sql           # full Postgres schema + triggers + RLS
supabase/seed-fields.sql      # the three real fields + their galleries
```

---

## 6. How authorization is layered

1. **Middleware** (`lib/supabase/middleware.ts`) — refreshes the session, keeps
   signed-out users off private routes, sends each role to its own surface, and
   diverts banned accounts to `/banned`. Fast, edge-side, **UX only**.
2. **`requireRole()` in every `page.tsx`** — the server-side gate.
3. **Server Actions re-prove the caller** — they're public HTTP endpoints, so
   hidden UI is not authorization. Each one re-checks the role *and* that the
   target row belongs to the caller.
4. **RLS + triggers in Postgres** — the last line, and the only one that matters
   if the others are bypassed.

---

## 7. The three seeded fields

| Field | Sub-city | Coordinates |
|---|---|---|
| CMC Football Pitch | Yeka | 9.0192696, 38.8514509 |
| Friends Football Arena | Bole | 9.0006872, 38.8127876 |
| Japan \| Bole \| Football Court | Bole | 8.988759, 38.7813043 |

Photos live in `public/field-photos/<slug>/` (`card.webp` is the card background, the
numbered files are the gallery). Prices and monthly fees in the seed are
**placeholders** — set the real ones from *Admin → Fields → Edit*.

---

## Deploy to Vercel

Push to GitHub and import the repo in Vercel. Add the same env vars in the
Vercel project settings, including `SUPABASE_SERVICE_ROLE_KEY` (mark it as a
server-side secret). No other config needed.

> Not yet included by design: Chapa/payment integration (the dues ledger records
> status, it doesn't move money), push notifications, and AI matching. The match
> score is a documented placeholder built from five signals.
