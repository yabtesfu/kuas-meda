-- ---------------------------------------------------------------------------
-- Usernames, applied once. Every statement is idempotent.
--
-- Every account gets a unique handle (like Instagram / Telegram). Uniqueness
-- is case-insensitive: "Abel" and "abel" are the same handle. Format (3-20
-- chars, a-z 0-9 _ ., starts alphanumeric) is validated by the app; the
-- database guards the part the app can't: two people racing for one name.
--
-- The same statements live in supabase/schema.sql, so a database created from
-- the schema already has all of this.
-- ---------------------------------------------------------------------------

alter table profiles add column if not exists username text;

create unique index if not exists profiles_username_unique
  on profiles (lower(username));

-- Backfill nothing: existing accounts keep username null until they pick one.
