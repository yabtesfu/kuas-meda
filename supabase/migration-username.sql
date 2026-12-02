alter table profiles add column if not exists username text;

create unique index if not exists profiles_username_unique
  on profiles (lower(username));

-- Backfill nothing: existing accounts keep username null until they pick one.
