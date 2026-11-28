-- ===========================================================================
-- Football preferences and positions (supabase/migration-football-preferences.sql)
-- ---------------------------------------------------------------------------
-- What a player plays, and where and when they like to play, so the match
-- score can weigh position, time and place; and the positions an open group
-- still needs. Positions are public (they show under a player's name);
-- preferences are private to the player. Safe to run more than once.
-- ===========================================================================

-- A player's positions. The live database already has preferred_position,
-- which "if not exists" keeps; the check judges new writes only (not valid),
-- so an older value never blocks the migration.
alter table public.profiles add column if not exists preferred_position text;
alter table public.profiles add column if not exists secondary_position text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_positions_check') then
    alter table public.profiles add constraint profiles_positions_check check (
      (preferred_position is null or preferred_position::text in ('goalkeeper', 'defender', 'midfielder', 'forward'))
      and (secondary_position is null or secondary_position::text in ('goalkeeper', 'defender', 'midfielder', 'forward'))
    ) not valid;
  end if;
end $$;

-- A player's preferences, readable and writable by that player alone.
create table if not exists public.player_preferences (
  player_id uuid primary key references public.profiles(id) on delete cascade,
  field_size text check (field_size is null or field_size in ('4v4', '5v5', '6v6', '7v7', '8v8', '9v9', '10v10', '11v11')),
  sub_cities text[] not null default '{}' check (cardinality(sub_cities) <= 11),
  play_times text[] not null default '{}' check (play_times <@ array['morning', 'afternoon', 'evening']::text[]),
  max_distance_km integer not null default 5 check (max_distance_km between 1 and 30),
  updated_at timestamptz not null default now()
);

alter table public.player_preferences enable row level security;

drop policy if exists "prefs: own read" on public.player_preferences;
create policy "prefs: own read" on public.player_preferences
  for select using (auth.uid() = player_id);
drop policy if exists "prefs: own insert" on public.player_preferences;
create policy "prefs: own insert" on public.player_preferences
  for insert with check (auth.uid() = player_id);
drop policy if exists "prefs: own update" on public.player_preferences;
create policy "prefs: own update" on public.player_preferences
  for update using (auth.uid() = player_id) with check (auth.uid() = player_id);

revoke all on public.player_preferences from anon;
grant select, insert, update on public.player_preferences to authenticated;

-- The positions an open group still needs, such as {"goalkeeper": 1,
-- "defender": 1}: known positions only, whole counts from 0 to 20.
create or replace function public.valid_positions_needed(p jsonb)
returns boolean
language sql
immutable
set search_path = public
as $$
  select jsonb_typeof(p) = 'object'
    and not exists (
      select 1
      from jsonb_each(p) e
      where e.key not in ('goalkeeper', 'defender', 'midfielder', 'forward')
         or case
              when jsonb_typeof(e.value) <> 'number' then true
              else (e.value::text)::numeric not between 0 and 20
                or (e.value::text)::numeric <> trunc((e.value::text)::numeric)
            end
    );
$$;

alter table public.groups add column if not exists positions_needed jsonb not null default '{}'::jsonb;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'groups_positions_needed_check') then
    alter table public.groups add constraint groups_positions_needed_check
      check (public.valid_positions_needed(positions_needed));
  end if;
end $$;
