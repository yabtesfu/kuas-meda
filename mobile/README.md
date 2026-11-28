# Kuas Meda app

The phone app for Kuas Meda, built with Expo (SDK 58) and Expo Router. It talks
to the same Supabase project as the website, with the public anon key, so the
database's row level security guards it exactly as it guards the site. The plan
it follows is `.claude/docs/specs/2026-11-25-mobile-app-decision.md` (machine
local); the colours, type and shapes come from the brand guidelines in
`.claude/kuas-meda-design-sources 2/`.

## Run it

```bash
cd mobile
npm install
cp .env.example .env   # fill in the Supabase URL and anon key
npx expo start         # then press a for Android, w for the browser
```

`npx tsc --noEmit` must pass before a change is handed over. The website's own
`npm run typecheck` excludes this folder.

## What is built

The guest path, on live data:

- **Choose your area**: the ten sub cities of Addis Ababa with their field
  counts, saved on the phone.
- **Fields in an area**: each field with its price per hour, address, rating,
  size, sub city and how many hours are open this week; filters for open this
  week, size and lowest price; pull to refresh.
- **Field detail**: photos, price per hour and each player's share across a
  full lineup, the open hours of the next seven days, the description, and
  Book this field.

Book this field, Get started and Log in open the website's sign up and log in
pages for now; the app's own sign in, the player and operator tabs, booking and
push come next, in the order the decision document sets.

Field photos load through the website's image endpoint
(`/_next/image`, see `photoUrl` in src/lib/supabase.ts), which turns a 3 MB
upload into a thumbnail of about 12 KB.
