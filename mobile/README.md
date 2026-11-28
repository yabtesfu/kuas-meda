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

Log in, with the role deciding where it lands:

- **Players** get three tabs: Fields (the list above), Matches (their upcoming
  and past bookings with status and payment) and Profile (rating and
  reliability as separate figures, Edit profile, Support, Log out).
- **Field operators** get Today (their fields, bookings waiting for approval
  and today's games) and Account.
- **Admins** and suspended accounts are signed out with a message; admins use
  the website. Sessions end after the same time as on the website: 30 days for
  a player, 7 for an operator, counted from the last log in.

Booking: a player taps an open hour on a field's page, sees the price and each
player's share, and sends the request; it shows in Matches as waiting until
the operator confirms, and can be withdrawn while it is still pending and
unpaid. Both go through database functions in
`supabase/migration-mobile-booking.sql`, which has to be run on the live
project once.

Groups: a Groups tab lists the player's own group, their waiting requests and
every group looking for players (spots open, skill, price each, positions
needed). A group's page shows its field, next match, players and what it is
looking for; a player asks to join with an optional note and can withdraw the
request, and the owner or an admin accepts or declines requests there, seeing
each player's rating and reliability. It uses the database rules the website
already has (`respond_to_application()` and the application policies), so it
needs no new SQL.

Operator tools: Today lists the requests waiting for approval (Approve,
Decline), today's games and the confirmed games coming up (Cancel game), and
the games of the last week whose hour has started (Played, No show). Each step
goes through `set_booking_status()` in `supabase/migration-operator-bookings.sql`,
which allows only pending to approved or cancelled and approved to completed,
no show or cancelled, books or frees the slot, and keeps each player's
reliability as the share of their finished bookings they showed up for. That
file has to be run on the live project once.

Sign up and password reset still open the website. Push notifications and the
store requirements come next, in the order the decision document sets.

Field photos load through the website's image endpoint
(`/_next/image`, see `photoUrl` in src/lib/supabase.ts), which turns a 3 MB
upload into a thumbnail of about 12 KB.
