# Authentication and Authorization Plan

Kuas Meda uses Supabase Auth for authentication and Supabase Row Level Security for authorization.

## Auth Stack

- Supabase Auth
- Supabase PostgreSQL
- Supabase Row Level Security
- Next.js middleware
- Server-side role checks
- Role stored in profiles table

## Roles

Allowed roles:
- player
- field_operator
- admin

Public signup allowed roles:
- player
- field_operator

Public signup must never allow:
- admin

Admin role must be assigned manually.

## Route Protection

Unauthenticated users should be redirected to login.

Wrong-role users should be redirected to their correct dashboard.

Routes:
- /dashboard/player for players
- /dashboard/operator for field operators
- /dashboard/admin for admins

## Session Security

Player:
- Normal session

Field Operator:
- Stricter session
- Recommended idle timeout around 60 minutes

Admin:
- Strict session
- Recommended idle timeout around 15 minutes
- MFA placeholder
- Security activity tracking
- Recent admin activity log

## Required Files

Supabase clients:
- lib/supabase/client.ts
- lib/supabase/server.ts
- lib/supabase/middleware.ts

Auth helpers:
- lib/auth/get-user.ts
- lib/auth/require-role.ts

Middleware:
- middleware.ts

Auth pages:
- app/login/page.tsx
- app/signup/page.tsx
- app/auth/callback/route.ts

Dashboard routes:
- app/dashboard/page.tsx
- app/dashboard/player/page.tsx
- app/dashboard/operator/page.tsx
- app/dashboard/admin/page.tsx

## Important Rules

Do not rely only on frontend button hiding.

Use server-side checks for protected pages.

Use RLS policies for database protection.

Never expose service role keys in browser code.

Never commit .env.local.