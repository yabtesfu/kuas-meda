# Kuas Meda ⚽

A football field booking and player-matching platform for **Addis Ababa, Ethiopia**.

Kuas Meda helps players find nearby fields, see available time slots, join open
groups, and lets field operators manage bookings — replacing the manual,
first-come-first-shout system that dominates the city's fast-growing pitches.

This repo is the **demo MVP**: a responsive Next.js website that runs entirely on
realistic mock data, structured so a real Supabase backend can be dropped in
with minimal changes.

---

## Tech stack

- **Next.js 15** (App Router) + **TypeScript**
- **Tailwind CSS** with a custom football-inspired theme
- Lightweight **shadcn-style** UI components (no heavy dependencies)
- **Supabase** (Auth + Postgres + Storage) — schema included, wiring optional
- **Vercel**-ready

---

## 1. Project setup

```bash
# install dependencies
npm install

# run the dev server
npm run dev
# → http://localhost:3000

# type-check / build
npm run typecheck
npm run build
```

No environment variables are required — the app ships with a full mock-data
layer so every page works immediately.

---

## 2. Folder structure

```
app/
  layout.tsx            # root layout (header + footer)
  page.tsx              # landing page
  about/                # how it works
  fields/               # field list + /fields/[id] detail
  groups/               # group list, /groups/[id], /groups/create
  login/  signup/       # demo auth with role selection
  dashboard/            # /player  /operator  /admin  (+ redirect)
  applications/         # player's applications
  profile/              # editable profile
components/
  ui/                   # button, card, badge, input, select, ... primitives
  site-header, site-footer, field-card, group-card, dashboard-shell, ...
lib/
  mock-data.ts          # realistic Addis Ababa seed data + data-access helpers
  match-score.ts        # placeholder match-score logic (5 signals)
  auth.tsx              # demo localStorage session + role redirects
  supabase/client.ts    # browser Supabase client (returns null in mock mode)
  supabase/server.ts    # server Supabase client
  utils.ts  nav.ts
types/
  database.ts           # shared domain types (mirror the SQL schema)
supabase/
  schema.sql            # full Postgres schema + RLS + signup trigger
```

---

## 3. Supabase schema

The complete schema lives in [`supabase/schema.sql`](supabase/schema.sql):
`profiles`, `fields`, `field_slots`, `groups`, `group_members`,
`group_applications`, `bookings`, `ratings`, `reports` — with enums, indexes,
a `handle_new_user` trigger that auto-creates a profile on signup, and starter
Row Level Security policies.

Run it in the Supabase SQL editor, or with the CLI:

```bash
supabase db push   # or paste schema.sql into the SQL editor
```

---

## 4. Environment variables

Copy `.env.local.example` to `.env.local` and fill in your project values when
you're ready to connect Supabase:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-key>
NEXT_PUBLIC_USE_SUPABASE=true   # flip to true to leave mock mode
```

While `NEXT_PUBLIC_USE_SUPABASE` is `false` (the default), the Supabase clients
return `null` and the app uses `lib/mock-data.ts`.

---

## 5. Demo walkthrough

- **Landing / About** — the pitch: problem, solution, audiences, how it works.
- **Fields** — browse & filter Addis Ababa pitches; open a field to see slots.
- **Groups** — open games sorted by a **match score** for the demo player; apply
  to join; **create a group** from any field + slot.
- **Login / Signup** — pick a role (player, field operator, admin). No password
  needed; you're redirected to the matching dashboard.
- **Player dashboard** — upcoming matches, applications, rating & reliability.
- **Operator dashboard** — add fields, publish time slots, approve/cancel
  bookings.
- **Admin dashboard** — platform stats and tables for users, fields, groups,
  bookings.

---

## Connecting the real backend later

1. Create a Supabase project and run `supabase/schema.sql`.
2. Set the env vars above and `NEXT_PUBLIC_USE_SUPABASE=true`.
3. Replace the bodies of the data-access helpers at the bottom of
   `lib/mock-data.ts` with Supabase queries (the UI already imports only those
   helpers, never the raw arrays).
4. Swap `lib/auth.tsx` for Supabase Auth (`supabase.auth.signInWithPassword`,
   `signUp` with `full_name` + `role` metadata).

The types in `types/database.ts` already match the SQL schema, so the UI won't
need to change.

---

## Deploy to Vercel

Push to GitHub and import the repo in Vercel. Add the same env vars in the
Vercel project settings (optional while in mock mode). No other config needed.

> Not yet included by design: Chapa/payment integration (only status fields
> exist), maps, and AI matching. The structure leaves clean seams for all three.
