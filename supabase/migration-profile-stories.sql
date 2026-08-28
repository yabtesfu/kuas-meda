-- ---------------------------------------------------------------------------
-- Profile upgrades, applied once. Every statement is idempotent.
--
-- 1. avatar_url - databases created from an older schema predate this column
--    ("create table if not exists" never adds columns), so it's added here.
-- 2. Username change cooldown - the app allows one username change per
--    15 days; the timestamp of the last change lives on the profile.
-- 3. Stories - Instagram/Telegram-style 24-hour stories, shown on the
--    owner's profile dashboard. Photos live in the "stories" storage bucket
--    (created automatically on first post); non-highlight rows expire after
--    24 hours and are purged next time the owner opens their profile.
-- 4. Highlights - a story the owner stars is permanent (is_highlight) and
--    never expires.
--
-- The same statements live in supabase/schema.sql, so a database created from
-- the schema already has all of this.
-- ---------------------------------------------------------------------------

alter table profiles add column if not exists avatar_url text;

-- Named highlights: stories sharing a highlight_name form one highlight reel.
alter table stories add column if not exists highlight_name text;
-- Banner photo behind the player hero (drag a photo onto the banner).
alter table profiles add column if not exists cover_url text;
alter table profiles add column if not exists username_changed_at timestamptz;

create table if not exists stories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  image_url text not null,
  caption text not null default '',
  is_highlight boolean not null default false,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '24 hours'
);
alter table stories add column if not exists is_highlight boolean not null default false;
create index if not exists stories_user_idx on stories(user_id, created_at desc);

alter table stories enable row level security;

-- Stories are personal: only the owner reads, posts, and deletes their own.
drop policy if exists "stories: own all" on stories;
create policy "stories: own all" on stories
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Ask PostgREST to reload its schema cache right away (otherwise the API can
-- keep answering "column not found" for a while after the DDL).
notify pgrst, 'reload schema';
