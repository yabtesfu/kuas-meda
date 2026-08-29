# Kuas Meda Project Instructions

Kuas Meda is a football field booking and player-matching platform for Addis Ababa, Ethiopia.

The project is a role-based sports booking web platform.

Tech stack:
Next.js App Router
TypeScript
Tailwind CSS
Supabase Auth
Supabase PostgreSQL
Supabase Row Level Security
Vercel

Main roles:
Admin
Field Operator
Player

Admin:
Controls the platform.
Manages fields, operators, users, bookings, reports, and admin activity.
Can assign fields to field operators.
Can approve, suspend, or reactivate field operators.
Can review reports and platform disputes.
Must have strict security and idle timeout.

Field Operator:
Manages only assigned fields.
Can create and update slots for assigned fields.
Can approve, cancel, or block bookings for assigned fields.
Can view field schedule, bookings, revenue summary, and field reports.
Cannot access admin pages.
Cannot assign fields to themselves.
Cannot manage users globally.

Player:
Browses fields.
Creates football groups.
Applies to join groups.
Views own bookings and applications.
Rates players after matches.
Reports behavior, booking, payment, or field issues.
Cannot manage fields.
Cannot approve bookings.
Cannot access admin or operator dashboards.

Coding rules:
Inspect existing files before editing.
Follow existing folder structure and style.
Do not rewrite the whole app.
Do not over-engineer.
Make small incremental changes.
Use TypeScript.
Use server-side role checks for protected routes.
Use Supabase RLS for real authorization.
Do not rely only on frontend button hiding.
Never expose service role keys in browser code.
Never commit .env.local.
Use mock data first when backend is not ready.
Keep UI consistent with Kuas Meda dark sports-tech design.
Use green as the main accent color.

Before editing:
Explain what files you plan to change.

After editing:
Explain what changed.
Explain how to test it.
Mention any assumptions.