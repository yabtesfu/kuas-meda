-- ===========================================================================
-- Kuas Meda - Supabase schema
-- Run this in the Supabase SQL editor (or via `supabase db push`) to create the
-- full database. Enums, tables, indexes, a profile trigger, and starter RLS
-- policies are included. Mirrors types/database.ts.
-- ===========================================================================

-- --- Extensions ------------------------------------------------------------
create extension if not exists "pgcrypto";

-- --- Enums -----------------------------------------------------------------
do $$ begin
  create type user_role as enum ('player', 'field_operator', 'admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type skill_level as enum ('beginner', 'intermediate', 'advanced', 'mixed');
exception when duplicate_object then null; end $$;

do $$ begin
  create type field_type as enum ('5v5', '7v7', '11v11');
exception when duplicate_object then null; end $$;

do $$ begin
  create type field_status as enum ('active', 'inactive');
exception when duplicate_object then null; end $$;

do $$ begin
  create type slot_status as enum ('available', 'booked', 'blocked');
exception when duplicate_object then null; end $$;

do $$ begin
  create type group_status as enum ('open', 'full', 'completed', 'cancelled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type group_role as enum ('captain', 'player');
exception when duplicate_object then null; end $$;

do $$ begin
  create type application_status as enum ('pending', 'accepted', 'rejected');
exception when duplicate_object then null; end $$;

do $$ begin
  create type booking_status as enum ('pending', 'approved', 'cancelled', 'completed');
exception when duplicate_object then null; end $$;

do $$ begin
  create type payment_status as enum ('unpaid', 'partially_paid', 'paid');
exception when duplicate_object then null; end $$;

do $$ begin
  create type report_status as enum ('pending', 'reviewed', 'dismissed');
exception when duplicate_object then null; end $$;

-- --- profiles --------------------------------------------------------------
-- Players don't pick positions in Kuas Meda - teams are balanced at game time.
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  phone_number text,
  role user_role not null default 'player',
  skill_level skill_level not null default 'intermediate',
  rating numeric(2,1) not null default 0,
  reliability_score int not null default 100,
  avatar_url text,
  created_at timestamptz not null default now()
);

-- --- fields ----------------------------------------------------------------
create table if not exists fields (
  id uuid primary key default gen_random_uuid(),
  operator_id uuid not null references profiles(id) on delete cascade,
  name text not null,
  description text default '',
  location_name text not null,
  city text not null default 'Addis Ababa',
  sub_city text not null,
  latitude double precision,
  longitude double precision,
  price_per_hour numeric not null default 0,
  field_type field_type not null default '5v5',
  status field_status not null default 'active',
  image_url text,
  created_at timestamptz not null default now()
);
create index if not exists fields_operator_idx on fields(operator_id);
create index if not exists fields_sub_city_idx on fields(sub_city);

-- --- field_slots -----------------------------------------------------------
create table if not exists field_slots (
  id uuid primary key default gen_random_uuid(),
  field_id uuid not null references fields(id) on delete cascade,
  date date not null,
  start_time time not null,
  end_time time not null,
  price numeric not null default 0,
  status slot_status not null default 'available',
  created_at timestamptz not null default now()
);
create index if not exists slots_field_idx on field_slots(field_id);
create index if not exists slots_date_idx on field_slots(date);

-- --- groups ----------------------------------------------------------------
create table if not exists groups (
  id uuid primary key default gen_random_uuid(),
  field_id uuid not null references fields(id) on delete cascade,
  slot_id uuid references field_slots(id) on delete set null,
  created_by uuid not null references profiles(id) on delete cascade,
  title text not null,
  description text default '',
  skill_level skill_level not null default 'mixed',
  max_players int not null default 10,
  current_players int not null default 1,
  price_per_player numeric not null default 0,
  status group_status not null default 'open',
  created_at timestamptz not null default now()
);
create index if not exists groups_field_idx on groups(field_id);
create index if not exists groups_creator_idx on groups(created_by);

-- --- group_members ---------------------------------------------------------
create table if not exists group_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references groups(id) on delete cascade,
  player_id uuid not null references profiles(id) on delete cascade,
  role_in_group group_role not null default 'player',
  joined_at timestamptz not null default now(),
  unique (group_id, player_id)
);

-- --- group_applications ----------------------------------------------------
create table if not exists group_applications (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references groups(id) on delete cascade,
  player_id uuid not null references profiles(id) on delete cascade,
  message text default '',
  status application_status not null default 'pending',
  created_at timestamptz not null default now(),
  unique (group_id, player_id)
);

-- --- bookings --------------------------------------------------------------
create table if not exists bookings (
  id uuid primary key default gen_random_uuid(),
  group_id uuid references groups(id) on delete set null,
  field_id uuid not null references fields(id) on delete cascade,
  slot_id uuid references field_slots(id) on delete set null,
  booked_by uuid not null references profiles(id) on delete cascade,
  status booking_status not null default 'pending',
  payment_status payment_status not null default 'unpaid',
  created_at timestamptz not null default now()
);

-- --- ratings ---------------------------------------------------------------
create table if not exists ratings (
  id uuid primary key default gen_random_uuid(),
  group_id uuid references groups(id) on delete set null,
  rated_player_id uuid not null references profiles(id) on delete cascade,
  rated_by uuid not null references profiles(id) on delete cascade,
  attendance_score int check (attendance_score between 1 and 5),
  behavior_score int check (behavior_score between 1 and 5),
  teamwork_score int check (teamwork_score between 1 and 5),
  payment_score int check (payment_score between 1 and 5),
  comment text default '',
  created_at timestamptz not null default now()
);

-- --- reports ---------------------------------------------------------------
create table if not exists reports (
  id uuid primary key default gen_random_uuid(),
  reported_player_id uuid not null references profiles(id) on delete cascade,
  reported_by uuid not null references profiles(id) on delete cascade,
  group_id uuid references groups(id) on delete set null,
  reason text not null,
  description text default '',
  status report_status not null default 'pending',
  created_at timestamptz not null default now()
);

-- ===========================================================================
-- Profile creation
-- ---------------------------------------------------------------------------
-- We intentionally DO NOT auto-create the profile with a trigger. The app
-- creates it explicitly (upsert) from the /auth/callback route AFTER the user
-- confirms their email and a session exists — that lets us capture full_name,
-- phone_number, and role together and keeps profile creation in one place.
--
-- These drops make this file safe to re-run over an older schema that had the
-- trigger installed.
-- ===========================================================================
drop trigger if exists on_auth_user_created on auth.users;
drop function if exists public.handle_new_user();

-- ===========================================================================
-- Row Level Security
-- ---------------------------------------------------------------------------
-- Every public table has RLS enabled. Policies below implement the Kuas Meda
-- authorization spec: players self-serve, field operators manage only their own
-- fields/slots/bookings, and admins can do everything.
-- ===========================================================================

-- --- Helper functions ------------------------------------------------------
-- SECURITY DEFINER so they read profiles WITHOUT triggering RLS (which would
-- otherwise recurse when used inside a profiles policy).
create or replace function public.current_user_role()
returns user_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  );
$$;

-- --- Enable RLS ------------------------------------------------------------
alter table profiles enable row level security;
alter table fields enable row level security;
alter table field_slots enable row level security;
alter table groups enable row level security;
alter table group_members enable row level security;
alter table group_applications enable row level security;
alter table bookings enable row level security;
alter table ratings enable row level security;
alter table reports enable row level security;

-- --- Clean slate -----------------------------------------------------------
-- Drop every existing policy on these tables so this file is safe to re-run
-- (including over the older "starter" policy names).
do $$
declare pol record;
begin
  for pol in
    select policyname, tablename from pg_policies
    where schemaname = 'public'
      and tablename in (
        'profiles','fields','field_slots','groups','group_members',
        'group_applications','bookings','ratings','reports'
      )
  loop
    execute format('drop policy if exists %I on public.%I', pol.policyname, pol.tablename);
  end loop;
end $$;

-- ===========================================================================
-- profiles
-- ===========================================================================
create policy "profiles: insert own" on profiles
  for insert with check (auth.uid() = id);
create policy "profiles: select own" on profiles
  for select using (auth.uid() = id);
create policy "profiles: update own" on profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);
create policy "profiles: admin select all" on profiles
  for select using (public.is_admin());
create policy "profiles: admin update all" on profiles
  for update using (public.is_admin()) with check (public.is_admin());
-- The app shows other users' names/avatars/ratings across the product
-- (field operators, group organizers, players in a group), so authenticated
-- users get read access to profile rows. RLS is row-level, so this exposes
-- whole rows (including phone_number) to any signed-in user; if you need to
-- hide some columns, expose a view with just the public fields instead.
create policy "profiles: authenticated read" on profiles
  for select using (auth.uid() is not null);

-- ===========================================================================
-- fields
-- ===========================================================================
create policy "fields: read active or own or admin" on fields
  for select using (
    (status = 'active' and auth.uid() is not null)
    or auth.uid() = operator_id
    or public.is_admin()
  );
create policy "fields: operator insert own" on fields
  for insert with check (
    auth.uid() = operator_id and public.current_user_role() = 'field_operator'
  );
create policy "fields: operator update own" on fields
  for update using (auth.uid() = operator_id) with check (auth.uid() = operator_id);
create policy "fields: admin all" on fields
  for all using (public.is_admin()) with check (public.is_admin());

-- ===========================================================================
-- field_slots
-- ===========================================================================
create policy "slots: read available or own or admin" on field_slots
  for select using (
    (status = 'available' and auth.uid() is not null)
    or exists (
      select 1 from fields f
      where f.id = field_slots.field_id and f.operator_id = auth.uid()
    )
    or public.is_admin()
  );
create policy "slots: operator insert own field" on field_slots
  for insert with check (
    exists (
      select 1 from fields f
      where f.id = field_slots.field_id and f.operator_id = auth.uid()
    )
  );
create policy "slots: operator update own field" on field_slots
  for update using (
    exists (
      select 1 from fields f
      where f.id = field_slots.field_id and f.operator_id = auth.uid()
    )
  );
create policy "slots: admin all" on field_slots
  for all using (public.is_admin()) with check (public.is_admin());

-- ===========================================================================
-- groups
-- ===========================================================================
create policy "groups: read open, member, own, or admin" on groups
  for select using (
    (status = 'open' and auth.uid() is not null)
    or auth.uid() = created_by
    or exists (
      select 1 from group_members m
      where m.group_id = groups.id and m.player_id = auth.uid()
    )
    or public.is_admin()
  );
create policy "groups: player insert own" on groups
  for insert with check (
    auth.uid() = created_by and public.current_user_role() = 'player'
  );
create policy "groups: creator update own" on groups
  for update using (auth.uid() = created_by) with check (auth.uid() = created_by);
create policy "groups: admin all" on groups
  for all using (public.is_admin()) with check (public.is_admin());

-- ===========================================================================
-- group_members
-- (not enumerated in the spec's policy list; sensible ownership rules)
-- ===========================================================================
-- Squads are shown to any signed-in user on the group page, so members are
-- readable to all authenticated users (not in the strict spec list).
create policy "members: authenticated read" on group_members
  for select using (auth.uid() is not null);
create policy "members: player joins self" on group_members
  for insert with check (auth.uid() = player_id);
create policy "members: creator adds to own group" on group_members
  for insert with check (
    exists (select 1 from groups g where g.id = group_members.group_id and g.created_by = auth.uid())
  );
create policy "members: self or creator removes" on group_members
  for delete using (
    auth.uid() = player_id
    or exists (select 1 from groups g where g.id = group_members.group_id and g.created_by = auth.uid())
  );
create policy "members: admin all" on group_members
  for all using (public.is_admin()) with check (public.is_admin());

-- ===========================================================================
-- group_applications
-- ===========================================================================
create policy "apps: read own or group creator or admin" on group_applications
  for select using (
    auth.uid() = player_id
    or exists (select 1 from groups g where g.id = group_applications.group_id and g.created_by = auth.uid())
    or public.is_admin()
  );
create policy "apps: player insert own" on group_applications
  for insert with check (
    auth.uid() = player_id and public.current_user_role() = 'player'
  );
create policy "apps: creator updates for own group" on group_applications
  for update using (
    exists (select 1 from groups g where g.id = group_applications.group_id and g.created_by = auth.uid())
  );
create policy "apps: player withdraws own" on group_applications
  for delete using (auth.uid() = player_id);
create policy "apps: admin all" on group_applications
  for all using (public.is_admin()) with check (public.is_admin());

-- ===========================================================================
-- bookings
-- ===========================================================================
create policy "bookings: read own group, own field, or admin" on bookings
  for select using (
    auth.uid() = booked_by
    or exists (select 1 from groups g where g.id = bookings.group_id and g.created_by = auth.uid())
    or exists (select 1 from fields f where f.id = bookings.field_id and f.operator_id = auth.uid())
    or public.is_admin()
  );
create policy "bookings: booker creates own" on bookings
  for insert with check (auth.uid() = booked_by);
create policy "bookings: operator updates own field" on bookings
  for update using (
    exists (select 1 from fields f where f.id = bookings.field_id and f.operator_id = auth.uid())
  );
create policy "bookings: admin all" on bookings
  for all using (public.is_admin()) with check (public.is_admin());

-- ===========================================================================
-- ratings
-- ===========================================================================
create policy "ratings: read about self, by self, or admin" on ratings
  for select using (
    auth.uid() = rated_player_id
    or auth.uid() = rated_by
    or public.is_admin()
  );
create policy "ratings: participant creates" on ratings
  for insert with check (
    auth.uid() = rated_by
    and exists (
      select 1 from group_members m
      where m.group_id = ratings.group_id and m.player_id = auth.uid()
    )
  );
create policy "ratings: admin all" on ratings
  for all using (public.is_admin()) with check (public.is_admin());

-- ===========================================================================
-- reports
-- ===========================================================================
create policy "reports: read own or admin" on reports
  for select using (auth.uid() = reported_by or public.is_admin());
create policy "reports: create own" on reports
  for insert with check (auth.uid() = reported_by);
create policy "reports: admin all" on reports
  for all using (public.is_admin()) with check (public.is_admin());
