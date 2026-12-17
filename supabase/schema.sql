-- --- Extensions ------------------------------------------------------------
create extension if not exists "pgcrypto";

-- ===========================================================================
-- 0. Clean slate for policies
-- ---------------------------------------------------------------------------
-- Dropped FIRST because policies can depend on enum types we are about to
-- rebuild. Recreated at the bottom of this file.
-- ===========================================================================
do $$
declare pol record;
begin
  for pol in
    select policyname, tablename from pg_policies
    where schemaname = 'public'
      and tablename in (
        'profiles','fields','field_images','field_slots','groups','group_members',
        'group_applications','bookings','group_dues','ratings','field_ratings',
        'operator_ratings','reports'
      )
  loop
    execute format('drop policy if exists %I on public.%I', pol.policyname, pol.tablename);
  end loop;
end $$;

-- ===========================================================================
-- 1. Enums
-- ===========================================================================
do $$ begin
  create type user_role as enum ('player', 'field_operator', 'admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type skill_level as enum ('beginner', 'intermediate', 'advanced', 'mixed');
exception when duplicate_object then null; end $$;

do $$ begin
  create type field_type as enum ('4v4', '5v5', '6v6', '7v7', '8v8', '9v9', '10v10', '11v11');
exception when duplicate_object then null; end $$;
-- Databases created before the full ladder existed pick up the missing sizes.
alter type field_type add value if not exists '4v4' before '5v5';
alter type field_type add value if not exists '6v6' after '5v5';
alter type field_type add value if not exists '8v8' after '7v7';
alter type field_type add value if not exists '9v9' after '8v8';
alter type field_type add value if not exists '10v10' after '9v9';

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
  create type application_status as enum ('pending', 'accepted', 'rejected', 'expired');
exception when duplicate_object then null; end $$;

do $$ begin
  create type booking_status as enum ('pending', 'approved', 'cancelled', 'completed');
exception when duplicate_object then null; end $$;

do $$ begin
  create type payment_status as enum ('unpaid', 'partially_paid', 'paid');
exception when duplicate_object then null; end $$;

-- Older installs had three values; 'resolved' is new. Rebuilt rather than
-- ALTER TYPE ... ADD VALUE so the whole file stays runnable inside the single
-- implicit transaction the Supabase SQL editor uses.
do $$
begin
  if not exists (select 1 from pg_type where typname = 'report_status') then
    create type report_status as enum ('pending', 'reviewed', 'dismissed', 'resolved');
    return;
  end if;

  if exists (
    select 1 from pg_enum e join pg_type t on t.oid = e.enumtypid
    where t.typname = 'report_status' and e.enumlabel = 'resolved'
  ) then
    return;                       -- already migrated
  end if;

  create type report_status__new as enum ('pending', 'reviewed', 'dismissed', 'resolved');

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'reports' and column_name = 'status'
  ) then
    alter table public.reports alter column status drop default;
    alter table public.reports
      alter column status type report_status__new using status::text::report_status__new;
  end if;

  drop type report_status;
  alter type report_status__new rename to report_status;
end $$;

-- NEW enums ----------------------------------------------------------------
do $$ begin
  create type account_status as enum ('active', 'banned');
exception when duplicate_object then null; end $$;

-- 'none' = this profile is not an operator at all.
do $$ begin
  create type operator_status as enum ('none', 'pending', 'approved', 'rejected', 'suspended');
exception when duplicate_object then null; end $$;

do $$ begin
  create type member_status as enum ('active', 'removed');
exception when duplicate_object then null; end $$;

do $$ begin
  create type dues_status as enum ('unpaid', 'paid', 'waived');
exception when duplicate_object then null; end $$;

do $$ begin
  create type report_target as enum ('player', 'operator');
exception when duplicate_object then null; end $$;

do $$ begin
  create type admin_action as enum ('none', 'warning', 'suspended_operator', 'banned_user', 'dismissed');
exception when duplicate_object then null; end $$;

-- --- field_status: rebuilt with the operator's full control vocabulary -----
-- old: active | inactive
-- new: available | unavailable | out_of_service | under_construction | booked
-- Rebuilding (rather than ALTER TYPE ADD VALUE) keeps this runnable inside the
-- single implicit transaction the Supabase SQL editor uses.
do $$
begin
  if not exists (select 1 from pg_type where typname = 'field_status') then
    create type field_status as enum
      ('available', 'unavailable', 'out_of_service', 'under_construction', 'booked');
    return;
  end if;

  -- Already migrated?
  if exists (
    select 1 from pg_enum e join pg_type t on t.oid = e.enumtypid
    where t.typname = 'field_status' and e.enumlabel = 'under_construction'
  ) then
    return;
  end if;

  create type field_status__new as enum
    ('available', 'unavailable', 'out_of_service', 'under_construction', 'booked');

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'fields' and column_name = 'status'
  ) then
    alter table public.fields alter column status drop default;
    alter table public.fields
      alter column status type field_status__new
      using (
        case status::text
          when 'active'   then 'available'
          when 'inactive' then 'unavailable'
          else status::text
        end
      )::field_status__new;
  end if;

  drop type field_status;
  alter type field_status__new rename to field_status;
end $$;

-- ===========================================================================
-- 2. Tables
-- ===========================================================================

-- --- profiles --------------------------------------------------------------
-- Positions and football preferences are added at the end of this file
-- (supabase/migration-football-preferences.sql).
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  phone_number text,
  role user_role not null default 'player',
  skill_level skill_level not null default 'intermediate',
  rating numeric(2,1) not null default 0,
  rating_count int not null default 0,
  reliability_score int not null default 100,
  avatar_url text,
  account_status account_status not null default 'active',
  ban_reason text,
  banned_at timestamptz,
  banned_by uuid references profiles(id) on delete set null,
  operator_status operator_status not null default 'none',
  operator_sub_city text,
  created_at timestamptz not null default now()
);

alter table profiles add column if not exists rating_count int not null default 0;
alter table profiles add column if not exists account_status account_status not null default 'active';
alter table profiles add column if not exists ban_reason text;
alter table profiles add column if not exists banned_at timestamptz;
alter table profiles add column if not exists banned_by uuid references profiles(id) on delete set null;
alter table profiles add column if not exists operator_status operator_status not null default 'none';
alter table profiles add column if not exists operator_sub_city text;
-- The unique public handle (Instagram/Telegram-style). Case-insensitive
-- uniqueness via the functional index; format is validated app-side.
alter table profiles add column if not exists username text;
create unique index if not exists profiles_username_unique
  on profiles (lower(username));

-- Any operator that predates the approval flow is grandfathered in as approved.
update profiles set operator_status = 'approved'
  where role = 'field_operator' and operator_status = 'none';

-- --- fields ----------------------------------------------------------------
-- operator_id is NULLABLE on purpose: an admin registers the field first and
-- assigns an operator to it afterwards. Operators never create their own field.
create table if not exists fields (
  id uuid primary key default gen_random_uuid(),
  operator_id uuid references profiles(id) on delete set null,
  created_by uuid references profiles(id) on delete set null,
  name text not null,
  description text default '',
  location_name text not null,
  city text not null default 'Addis Ababa',
  sub_city text not null,
  latitude double precision,
  longitude double precision,
  price_per_hour numeric not null default 0,
  monthly_fee_per_player numeric not null default 0,
  field_type field_type not null default '5v5',
  field_sizes field_type[] not null default '{}',
  price_per_player numeric check (price_per_player >= 0),
  price_per_day numeric check (price_per_day >= 0),
  price_per_month numeric check (price_per_month >= 0),
  price_per_year numeric check (price_per_year >= 0),
  status field_status not null default 'available',
  image_url text,
  rating numeric(2,1) not null default 0,
  rating_count int not null default 0,
  created_at timestamptz not null default now()
);

alter table fields add column if not exists created_by uuid references profiles(id) on delete set null;
alter table fields add column if not exists monthly_fee_per_player numeric not null default 0;
alter table fields add column if not exists rating numeric(2,1) not null default 0;
alter table fields add column if not exists rating_count int not null default 0;
-- Sizes and the optional prices (supabase/migration-field-offer.sql).
alter table fields add column if not exists field_sizes field_type[] not null default '{}';
alter table fields add column if not exists price_per_player numeric check (price_per_player >= 0);
alter table fields add column if not exists price_per_day numeric check (price_per_day >= 0);
alter table fields add column if not exists price_per_month numeric check (price_per_month >= 0);
alter table fields add column if not exists price_per_year numeric check (price_per_year >= 0);
alter table fields alter column operator_id drop not null;
alter table fields alter column status set default 'available';

-- An unassigned field must survive its operator being deleted, so the FK is
-- rebuilt as ON DELETE SET NULL (it used to be ON DELETE CASCADE).
do $$
declare con text;
begin
  select c.conname into con
  from pg_constraint c
  where c.conrelid = 'public.fields'::regclass
    and c.contype = 'f'
    and c.conkey = array[
      (select attnum from pg_attribute
        where attrelid = 'public.fields'::regclass and attname = 'operator_id')
    ];
  if con is not null then
    execute format('alter table public.fields drop constraint %I', con);
  end if;
end $$;
alter table fields add constraint fields_operator_id_fkey
  foreign key (operator_id) references profiles(id) on delete set null;

create index if not exists fields_operator_idx on fields(operator_id);
create index if not exists fields_sub_city_idx on fields(sub_city);
create index if not exists fields_status_idx on fields(status);

-- --- field_images ----------------------------------------------------------
-- Photo gallery for a field. `image_url` on fields stays as the card image.
create table if not exists field_images (
  id uuid primary key default gen_random_uuid(),
  field_id uuid not null references fields(id) on delete cascade,
  url text not null,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  unique (field_id, url)
);
create index if not exists field_images_field_idx on field_images(field_id);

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
-- Removals are kept (status='removed') rather than deleted, so the operator and
-- the admin can see who was removed from a squad, by whom, and why.
create table if not exists group_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references groups(id) on delete cascade,
  player_id uuid not null references profiles(id) on delete cascade,
  role_in_group group_role not null default 'player',
  status member_status not null default 'active',
  removed_at timestamptz,
  removed_by uuid references profiles(id) on delete set null,
  removal_reason text,
  joined_at timestamptz not null default now(),
  unique (group_id, player_id)
);

alter table group_members add column if not exists status member_status not null default 'active';
alter table group_members add column if not exists removed_at timestamptz;
alter table group_members add column if not exists removed_by uuid references profiles(id) on delete set null;
alter table group_members add column if not exists removal_reason text;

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

-- --- group_dues ------------------------------------------------------------
-- The operator's per-player, per-month ledger. A group can be "paid" as a whole
-- while one member has not paid this month - that member is the one the
-- operator may remove from the pitch.
create table if not exists group_dues (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references groups(id) on delete cascade,
  field_id uuid not null references fields(id) on delete cascade,
  player_id uuid not null references profiles(id) on delete cascade,
  period_month date not null,          -- always the 1st of the month
  amount numeric not null default 0,
  status dues_status not null default 'unpaid',
  note text default '',
  marked_by uuid references profiles(id) on delete set null,
  marked_at timestamptz,
  created_at timestamptz not null default now(),
  unique (group_id, player_id, period_month)
);
create index if not exists dues_group_idx on group_dues(group_id);
create index if not exists dues_field_idx on group_dues(field_id);
create index if not exists dues_player_idx on group_dues(player_id);

-- --- ratings (player rates player) -----------------------------------------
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
-- One rating per rater, per player, per group.
create unique index if not exists ratings_unique_idx
  on ratings(group_id, rated_player_id, rated_by);

-- --- field_ratings (player rates field) ------------------------------------
-- Comments here ARE shown publicly on the field page.
create table if not exists field_ratings (
  id uuid primary key default gen_random_uuid(),
  field_id uuid not null references fields(id) on delete cascade,
  player_id uuid not null references profiles(id) on delete cascade,
  score int not null check (score between 1 and 5),
  comment text default '',
  created_at timestamptz not null default now(),
  unique (field_id, player_id)
);
create index if not exists field_ratings_field_idx on field_ratings(field_id);

-- --- operator_ratings (player rates field operator) ------------------------
-- The SCORE is public (it rolls up into the operator's profile rating), but the
-- COMMENT is deliberately private: only the author and admins can read it, so
-- the admin can investigate an operator who keeps getting bad reviews.
create table if not exists operator_ratings (
  id uuid primary key default gen_random_uuid(),
  operator_id uuid not null references profiles(id) on delete cascade,
  field_id uuid references fields(id) on delete set null,
  player_id uuid not null references profiles(id) on delete cascade,
  score int not null check (score between 1 and 5),
  comment text default '',
  created_at timestamptz not null default now(),
  unique (operator_id, player_id)
);
create index if not exists operator_ratings_operator_idx on operator_ratings(operator_id);

-- --- reports / disputes ----------------------------------------------------
-- Used by players reporting players, players reporting operators, and
-- operators escalating a conflict to an admin.
create table if not exists reports (
  id uuid primary key default gen_random_uuid(),
  target_type report_target not null default 'player',
  reported_player_id uuid references profiles(id) on delete cascade,
  reported_operator_id uuid references profiles(id) on delete cascade,
  reported_by uuid not null references profiles(id) on delete cascade,
  group_id uuid references groups(id) on delete set null,
  field_id uuid references fields(id) on delete set null,
  reason text not null,
  description text default '',
  status report_status not null default 'pending',
  action_taken admin_action not null default 'none',
  resolution_note text,
  resolved_by uuid references profiles(id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);

alter table reports add column if not exists target_type report_target not null default 'player';
alter table reports add column if not exists reported_operator_id uuid references profiles(id) on delete cascade;
alter table reports add column if not exists field_id uuid references fields(id) on delete set null;
alter table reports add column if not exists action_taken admin_action not null default 'none';
alter table reports add column if not exists resolution_note text;
alter table reports add column if not exists resolved_by uuid references profiles(id) on delete set null;
alter table reports add column if not exists resolved_at timestamptz;
alter table reports alter column reported_player_id drop not null;
-- The report_status rebuild above drops this default; put it back.
alter table reports alter column status set default 'pending';

-- ===========================================================================
-- 3. Helper functions
-- ---------------------------------------------------------------------------
-- SECURITY DEFINER so they read profiles WITHOUT triggering RLS (which would
-- otherwise recurse when used inside a profiles policy).
-- ===========================================================================
create or replace function public.current_user_role()
returns user_role
language sql stable security definer set search_path = public
as $$ select role from public.profiles where id = auth.uid(); $$;

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  );
$$;

-- Banned users keep their session (so we can show them a "you're banned" page)
-- but every write policy below refuses them.
create or replace function public.is_banned()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and account_status = 'banned'
  );
$$;

/**
 * True for a trusted, non-end-user connection:
 *   - the service_role key (the admin's "create operator login" action;
 *     PostgREST switches the database role to service_role for those)
 *   - a direct superuser session, i.e. the Supabase SQL editor / psql, which
 *     is how schema.sql and the seed files are run.
 *
 * These connections already bypass RLS, so letting them through the column
 * guards below changes no security boundary - it only stops the guards from
 * silently reverting legitimate server-side writes.
 *
 * !! This function MUST NOT be SECURITY DEFINER, and neither may its callers.
 * Inside a SECURITY DEFINER function `current_user` is the function's OWNER
 * (postgres), so this would return true for every caller, including an
 * ordinary signup, and the role guard below would wave it straight through.
 * The two guard triggers are deliberately SECURITY INVOKER for this reason.
 */
create or replace function public.is_service_role()
returns boolean
language sql stable set search_path = public
as $$
  select current_user in ('service_role', 'postgres', 'supabase_admin')
      or coalesce(
           (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role'),
           ''
         ) = 'service_role';
$$;

create or replace function public.is_approved_operator()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and role = 'field_operator'
      and operator_status = 'approved'
      and account_status = 'active'
  );
$$;

/** True when the signed-in user is the approved operator of `fid`. */
create or replace function public.operates_field(fid uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.fields f
    where f.id = fid and f.operator_id = auth.uid()
  ) and public.is_approved_operator();
$$;

/** True when the signed-in user operates the field the given group plays on. */
create or replace function public.operates_group_field(gid uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1
    from public.groups g
    join public.fields f on f.id = g.field_id
    where g.id = gid and f.operator_id = auth.uid()
  ) and public.is_approved_operator();
$$;

-- ===========================================================================
-- 4. Triggers
-- ===========================================================================

-- --- Nobody can hand themselves a role ------------------------------------
-- The app creates the profile row from /auth/callback using signup metadata.
-- That metadata is client-controlled, so the DB is the thing that decides:
-- a self-created profile is ALWAYS a player. Only an admin (or a SECURITY
-- DEFINER/service-role call) may set another role.
-- SECURITY INVOKER (the default) on purpose, see the note on is_service_role().
-- It needs no elevated privileges of its own: it only rewrites NEW, and the
-- is_admin() it calls is SECURITY DEFINER in its own right.
create or replace function public.enforce_profile_role()
returns trigger
language plpgsql set search_path = public
as $$
begin
  -- Admins and the service_role key may set any role. pg_trigger_depth() > 1
  -- means we were reached FROM another trigger (the rating roll-ups below),
  -- which is trusted server-side code - without this the roll-up's write to
  -- profiles.rating would be silently reverted by the freeze at the bottom.
  if public.is_admin() or public.is_service_role() or pg_trigger_depth() > 1 then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.role := 'player';
    new.operator_status := 'none';
    new.account_status := 'active';
    new.rating := 0;
    new.rating_count := 0;
    new.reliability_score := 100;
    new.banned_at := null;
    new.banned_by := null;
    new.ban_reason := null;
    return new;
  end if;

  -- UPDATE by a non-admin: privileged columns are frozen.
  new.role := old.role;
  new.operator_status := old.operator_status;
  new.operator_sub_city := old.operator_sub_city;
  new.account_status := old.account_status;
  new.ban_reason := old.ban_reason;
  new.banned_at := old.banned_at;
  new.banned_by := old.banned_by;
  new.rating := old.rating;
  new.rating_count := old.rating_count;
  new.reliability_score := old.reliability_score;
  return new;
end $$;

drop trigger if exists profiles_enforce_role on profiles;
create trigger profiles_enforce_role
  before insert or update on profiles
  for each row execute function public.enforce_profile_role();

-- --- An operator may only change their field's STATUS ----------------------
-- RLS is row-level, not column-level, so column ownership is enforced here.
-- SECURITY INVOKER, for the same reason as enforce_profile_role() above.
create or replace function public.enforce_field_operator_update()
returns trigger
language plpgsql set search_path = public
as $$
begin
  -- Admin, service_role, or a nested call from the field-rating roll-up.
  if public.is_admin() or public.is_service_role() or pg_trigger_depth() > 1 then
    return new;
  end if;

  -- Non-admin (i.e. the assigned operator): freeze everything but `status`.
  new.operator_id            := old.operator_id;
  new.created_by             := old.created_by;
  new.name                   := old.name;
  new.description            := old.description;
  new.location_name          := old.location_name;
  new.city                   := old.city;
  new.sub_city               := old.sub_city;
  new.latitude               := old.latitude;
  new.longitude              := old.longitude;
  new.price_per_hour         := old.price_per_hour;
  new.monthly_fee_per_player := old.monthly_fee_per_player;
  new.field_type             := old.field_type;
  new.field_sizes            := old.field_sizes;
  new.price_per_player       := old.price_per_player;
  new.price_per_day          := old.price_per_day;
  new.price_per_month        := old.price_per_month;
  new.price_per_year         := old.price_per_year;
  new.image_url              := old.image_url;
  new.rating                 := old.rating;
  new.rating_count           := old.rating_count;
  return new;
end $$;

drop trigger if exists fields_operator_update_guard on fields;
create trigger fields_operator_update_guard
  before update on fields
  for each row execute function public.enforce_field_operator_update();

-- --- Guard immutable group-member columns ---------------------------------
-- SECURITY INVOKER, for the same reason as enforce_profile_role() above.
create or replace function public.enforce_member_columns()
returns trigger
language plpgsql set search_path = public
as $$
begin
  if public.is_admin() or public.is_service_role() then
    return new;
  end if;

  new.group_id := old.group_id;
  new.player_id := old.player_id;
  new.joined_at := old.joined_at;

  -- Only the group creator (or the privileged callers above) may assign the
  -- captain/player role. Everyone else keeps the row's existing role.
  if not exists (
    select 1
    from public.groups g
    where g.id = old.group_id and g.created_by = auth.uid()
  ) then
    new.role_in_group := old.role_in_group;
  end if;

  return new;
end $$;

drop trigger if exists group_members_column_guard on group_members;
create trigger group_members_column_guard
  before update on group_members
  for each row execute function public.enforce_member_columns();

-- --- Guard immutable group columns and derive the active member count ------
-- SECURITY INVOKER, for the same reason as enforce_profile_role() above.
create or replace function public.enforce_group_columns()
returns trigger
language plpgsql set search_path = public
as $$
declare active_member_count integer;
begin
  if public.is_admin() or public.is_service_role() then
    return new;
  end if;

  new.created_by := old.created_by;
  new.field_id := old.field_id;
  new.slot_id := old.slot_id;
  new.created_at := old.created_at;

  select count(*)::integer
    into active_member_count
  from public.group_members m
  where m.group_id = old.id and m.status = 'active';

  -- Never trust a caller-supplied counter. The value is always the active
  -- roster count at the moment this group update runs.
  new.current_players := active_member_count;

  return new;
end $$;

drop trigger if exists groups_column_guard on groups;
create trigger groups_column_guard
  before update on groups
  for each row execute function public.enforce_group_columns();

-- --- Rating roll-ups -------------------------------------------------------
create or replace function public.refresh_field_rating()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare fid uuid;
begin
  -- On DELETE, NEW is unassigned, reading it would raise, so branch on TG_OP.
  if tg_op = 'DELETE' then fid := old.field_id; else fid := new.field_id; end if;
  update public.fields f
  set rating = coalesce((select round(avg(score)::numeric, 1) from public.field_ratings where field_id = fid), 0),
      rating_count = (select count(*) from public.field_ratings where field_id = fid)
  where f.id = fid;
  return null;
end $$;

drop trigger if exists field_ratings_rollup on field_ratings;
create trigger field_ratings_rollup
  after insert or update or delete on field_ratings
  for each row execute function public.refresh_field_rating();

create or replace function public.refresh_operator_rating()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare oid uuid;
begin
  if tg_op = 'DELETE' then oid := old.operator_id; else oid := new.operator_id; end if;
  update public.profiles p
  set rating = coalesce((select round(avg(score)::numeric, 1) from public.operator_ratings where operator_id = oid), 0),
      rating_count = (select count(*) from public.operator_ratings where operator_id = oid)
  where p.id = oid;
  return null;
end $$;

drop trigger if exists operator_ratings_rollup on operator_ratings;
create trigger operator_ratings_rollup
  after insert or update or delete on operator_ratings
  for each row execute function public.refresh_operator_rating();

-- A player's rating is the mean of the four teammate scores across all reviews.
create or replace function public.refresh_player_rating()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare pid uuid;
begin
  if tg_op = 'DELETE' then
    pid := old.rated_player_id;
  else
    pid := new.rated_player_id;
  end if;
  update public.profiles p
  set rating = coalesce((
        select round(avg((
          coalesce(attendance_score, 0) + coalesce(behavior_score, 0) +
          coalesce(teamwork_score, 0) + coalesce(payment_score, 0)
        )::numeric / nullif(
          (case when attendance_score is null then 0 else 1 end) +
          (case when behavior_score   is null then 0 else 1 end) +
          (case when teamwork_score   is null then 0 else 1 end) +
          (case when payment_score    is null then 0 else 1 end), 0)
        ), 1)
        from public.ratings where rated_player_id = pid), 0),
      rating_count = (select count(*) from public.ratings where rated_player_id = pid)
  where p.id = pid;
  return null;
end $$;

drop trigger if exists ratings_rollup on ratings;
create trigger ratings_rollup
  after insert or update or delete on ratings
  for each row execute function public.refresh_player_rating();

-- We create the profile explicitly from /auth/callback, not from a trigger.
-- These drops keep this file safe to run over an older schema.
drop trigger if exists on_auth_user_created on auth.users;
drop function if exists public.handle_new_user();

-- ===========================================================================
-- 5. Row Level Security
-- ===========================================================================
alter table profiles enable row level security;
alter table fields enable row level security;
alter table field_images enable row level security;
alter table field_slots enable row level security;
alter table groups enable row level security;
alter table group_members enable row level security;
alter table group_applications enable row level security;
alter table bookings enable row level security;
alter table group_dues enable row level security;
alter table ratings enable row level security;
alter table field_ratings enable row level security;
alter table operator_ratings enable row level security;
alter table reports enable row level security;

-- --- profiles --------------------------------------------------------------
create policy "profiles: insert own" on profiles
  for insert with check (auth.uid() = id);
-- An admin creating an operator login inserts that operator's profile row.
create policy "profiles: admin insert" on profiles
  for insert with check (public.is_admin());
create policy "profiles: update own" on profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);
create policy "profiles: admin update all" on profiles
  for update using (public.is_admin()) with check (public.is_admin());
create policy "profiles: admin delete" on profiles
  for delete using (public.is_admin());
-- The app shows other users' names/avatars/ratings across the product
-- (field operators, group organizers, players in a group), so authenticated
-- users get read access to profile rows. RLS is row-level, so this exposes
-- whole rows (including phone_number) to any signed-in user; if you need to
-- hide some columns, expose a view with just the public fields instead.
create policy "profiles: authenticated read" on profiles
  for select using (auth.uid() is not null);

-- --- fields ----------------------------------------------------------------
-- Players see every field that hasn't been hidden. Operators see ONLY the
-- fields assigned to them - they have no way to browse anyone else's.
create policy "fields: select scoped by role" on fields
  for select using (
    public.is_admin()
    or auth.uid() = operator_id
    or (public.current_user_role() = 'player' and status <> 'unavailable')
  );
-- Only an admin registers a field. Operators never create one.
create policy "fields: admin insert" on fields
  for insert with check (public.is_admin());
create policy "fields: admin update" on fields
  for update using (public.is_admin()) with check (public.is_admin());
create policy "fields: admin delete" on fields
  for delete using (public.is_admin());
-- The assigned operator may update their own field; the
-- fields_operator_update_guard trigger narrows that to the `status` column.
create policy "fields: operator updates own status" on fields
  for update using (auth.uid() = operator_id and public.is_approved_operator())
  with check (auth.uid() = operator_id);

-- --- field_images ----------------------------------------------------------
create policy "field images: read with field" on field_images
  for select using (
    public.is_admin()
    or exists (
      select 1 from fields f
      where f.id = field_images.field_id
        and (f.operator_id = auth.uid()
             or (public.current_user_role() = 'player' and f.status <> 'unavailable'))
    )
  );
create policy "field images: admin all" on field_images
  for all using (public.is_admin()) with check (public.is_admin());

-- --- field_slots -----------------------------------------------------------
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
    public.operates_field(field_slots.field_id) and not public.is_banned()
  );
create policy "slots: operator update own field" on field_slots
  for update using (public.operates_field(field_slots.field_id));
create policy "slots: operator delete own field" on field_slots
  for delete using (public.operates_field(field_slots.field_id));
create policy "slots: admin all" on field_slots
  for all using (public.is_admin()) with check (public.is_admin());

-- Public browse: signed-out visitors (the `anon` role) may READ fields, their
-- photos, and open slots so the directory works logged-out. Booking and every
-- write still require an account; these policies are read-only and additive and
-- do not affect the role-scoped policies above for signed-in users.
create policy "fields: anon read available" on fields
  for select to anon using (status <> 'unavailable');
create policy "field images: anon read" on field_images
  for select to anon using (
    exists (
      select 1 from fields f
      where f.id = field_images.field_id and f.status <> 'unavailable'
    )
  );
create policy "slots: anon read available" on field_slots
  for select to anon using (status = 'available');

-- --- groups ----------------------------------------------------------------
-- Operators can read the groups playing on THEIR fields (they need the roster
-- and the dues ledger), but nothing beyond that.
create policy "groups: read open, member, own, operator, or admin" on groups
  for select using (
    (status = 'open' and public.current_user_role() = 'player')
    or auth.uid() = created_by
    or exists (
      select 1 from group_members m
      where m.group_id = groups.id and m.player_id = auth.uid()
    )
    or exists (
      select 1 from fields f
      where f.id = groups.field_id and f.operator_id = auth.uid()
    )
    or public.is_admin()
  );
create policy "groups: player insert own" on groups
  for insert with check (
    auth.uid() = created_by
    and public.current_user_role() = 'player'
    and not public.is_banned()
  );
create policy "groups: creator update own" on groups
  for update using (auth.uid() = created_by and not public.is_banned())
  with check (auth.uid() = created_by);
create policy "groups: admin all" on groups
  for all using (public.is_admin()) with check (public.is_admin());

-- --- group_members ---------------------------------------------------------
create policy "members: authenticated read" on group_members
  for select using (auth.uid() is not null);
drop policy if exists "members: player joins self" on group_members;
create policy "members: creator adds to own group" on group_members
  for insert with check (
    exists (select 1 from groups g where g.id = group_members.group_id and g.created_by = auth.uid())
    and not public.is_banned()
  );
drop policy if exists "members: removal by self, captain, operator or admin"
  on group_members;
-- A player can leave a group, but cannot use the update path to remain active
-- while changing removal metadata or protected membership columns.
drop policy if exists "members: self removes own membership" on group_members;
create policy "members: self removes own membership" on group_members
  for update using (auth.uid() = player_id)
  with check (auth.uid() = player_id and status = 'removed');
-- The creator/captain, the assigned operator, and admins retain their existing
-- authority to manage membership rows. The trigger above protects columns.
drop policy if exists "members: creator operator or admin updates" on group_members;
create policy "members: creator operator or admin updates" on group_members
  for update using (
    exists (select 1 from groups g where g.id = group_members.group_id and g.created_by = auth.uid())
    or public.operates_group_field(group_members.group_id)
    or public.is_admin()
  );
create policy "members: self or creator deletes" on group_members
  for delete using (
    auth.uid() = player_id
    or exists (select 1 from groups g where g.id = group_members.group_id and g.created_by = auth.uid())
    or public.is_admin()
  );

-- --- group_applications ----------------------------------------------------
create policy "apps: read own or group creator or admin" on group_applications
  for select using (
    auth.uid() = player_id
    or exists (select 1 from groups g where g.id = group_applications.group_id and g.created_by = auth.uid())
    or public.is_admin()
  );
create policy "apps: player insert own" on group_applications
  for insert with check (
    auth.uid() = player_id
    and public.current_user_role() = 'player'
    and not public.is_banned()
  );
create policy "apps: creator updates for own group" on group_applications
  for update using (
    exists (select 1 from groups g where g.id = group_applications.group_id and g.created_by = auth.uid())
  );
create policy "apps: player withdraws own" on group_applications
  for delete using (auth.uid() = player_id);
create policy "apps: admin all" on group_applications
  for all using (public.is_admin()) with check (public.is_admin());

-- --- bookings --------------------------------------------------------------
create policy "bookings: read own group, own field, or admin" on bookings
  for select using (
    auth.uid() = booked_by
    or exists (select 1 from groups g where g.id = bookings.group_id and g.created_by = auth.uid())
    or exists (select 1 from fields f where f.id = bookings.field_id and f.operator_id = auth.uid())
    or public.is_admin()
  );
drop policy if exists "bookings: booker creates own" on bookings;
create policy "bookings: booker creates own" on bookings
  for insert with check (
    auth.uid() = booked_by
    and not public.is_banned()
    and exists (
      select 1 from groups g
      where g.id = bookings.group_id and g.created_by = auth.uid()
    )
    and exists (
      select 1 from field_slots s
      where s.id = bookings.slot_id
        and s.field_id = bookings.field_id
        and s.status = 'available'
    )
  );
create policy "bookings: operator updates own field" on bookings
  for update using (public.operates_field(bookings.field_id));
create policy "bookings: admin all" on bookings
  for all using (public.is_admin()) with check (public.is_admin());

-- --- group_dues ------------------------------------------------------------
-- The ledger is visible to the player it concerns, their captain, the field's
-- operator, and admins. Only the operator (or an admin) can write it.
create policy "dues: read own, captain, operator or admin" on group_dues
  for select using (
    auth.uid() = player_id
    or exists (select 1 from groups g where g.id = group_dues.group_id and g.created_by = auth.uid())
    or exists (select 1 from fields f where f.id = group_dues.field_id and f.operator_id = auth.uid())
    or public.is_admin()
  );
create policy "dues: operator writes own field" on group_dues
  for insert with check (public.operates_field(group_dues.field_id));
create policy "dues: operator updates own field" on group_dues
  for update using (public.operates_field(group_dues.field_id));
create policy "dues: admin all" on group_dues
  for all using (public.is_admin()) with check (public.is_admin());

-- --- ratings (player -> player) --------------------------------------------
-- Squad-mates can see each other's reviews for a group they were both in, which
-- is what makes a bad reputation follow a player into their next application.
create policy "ratings: read about self, by self, squad or admin" on ratings
  for select using (
    auth.uid() = rated_player_id
    or auth.uid() = rated_by
    or exists (
      select 1 from group_members m
      where m.group_id = ratings.group_id and m.player_id = auth.uid()
    )
    or public.is_admin()
  );
drop policy if exists "ratings: participant creates" on ratings;
create policy "ratings: participant creates" on ratings
  for insert with check (
    auth.uid() = rated_by
    and rated_player_id <> rated_by
    and not public.is_banned()
    and exists (
      select 1 from group_members rater
      where rater.group_id = ratings.group_id
        and rater.player_id = auth.uid()
        and rater.status = 'active'
    )
    and exists (
      select 1 from group_members rated
      where rated.group_id = ratings.group_id
        and rated.player_id = ratings.rated_player_id
        and rated.status = 'active'
    )
  );
create policy "ratings: author updates own" on ratings
  for update using (auth.uid() = rated_by) with check (auth.uid() = rated_by);
create policy "ratings: admin all" on ratings
  for all using (public.is_admin()) with check (public.is_admin());

-- --- field_ratings ---------------------------------------------------------
-- Public: comments about a FIELD are shown to everyone on the field page.
create policy "field ratings: authenticated read" on field_ratings
  for select using (auth.uid() is not null);
create policy "field ratings: player creates own" on field_ratings
  for insert with check (
    auth.uid() = player_id
    and public.current_user_role() = 'player'
    and not public.is_banned()
  );
create policy "field ratings: author updates own" on field_ratings
  for update using (auth.uid() = player_id) with check (auth.uid() = player_id);
create policy "field ratings: admin all" on field_ratings
  for all using (public.is_admin()) with check (public.is_admin());

-- --- operator_ratings ------------------------------------------------------
-- Private comments: only the author and admins may read the row. The public
-- number lives on profiles.rating, refreshed by the roll-up trigger above.
create policy "operator ratings: author or admin reads" on operator_ratings
  for select using (auth.uid() = player_id or public.is_admin());
create policy "operator ratings: player creates own" on operator_ratings
  for insert with check (
    auth.uid() = player_id
    and public.current_user_role() = 'player'
    and not public.is_banned()
  );
create policy "operator ratings: author updates own" on operator_ratings
  for update using (auth.uid() = player_id) with check (auth.uid() = player_id);
create policy "operator ratings: admin all" on operator_ratings
  for all using (public.is_admin()) with check (public.is_admin());

-- --- reports / disputes ----------------------------------------------------
create policy "reports: read own or admin" on reports
  for select using (auth.uid() = reported_by or public.is_admin());
create policy "reports: create own" on reports
  for insert with check (auth.uid() = reported_by and not public.is_banned());
create policy "reports: admin all" on reports
  for all using (public.is_admin()) with check (public.is_admin());

-- ===========================================================================
-- Profile extras: username change cooldown + 24-hour stories
-- ---------------------------------------------------------------------------
-- The app allows one username change per 15 days (username_changed_at is the
-- clock). Stories are Instagram/Telegram-style: photos in the "stories"
-- storage bucket, rows auto-expire after 24 hours, visible only to the owner
-- on their profile dashboard. Self-contained (drops/recreates its own
-- policy), so re-running the schema stays safe.
-- ===========================================================================

alter table profiles add column if not exists avatar_url text;
alter table profiles add column if not exists cover_url text;
alter table profiles add column if not exists username_changed_at timestamptz;

create table if not exists stories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  image_url text not null,
  caption text not null default '',
  is_highlight boolean not null default false,
  highlight_name text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '24 hours'
);
alter table stories add column if not exists is_highlight boolean not null default false;
alter table stories add column if not exists highlight_name text;
create index if not exists stories_user_idx on stories(user_id, created_at desc);

alter table stories enable row level security;

drop policy if exists "stories: own all" on stories;
create policy "stories: own all" on stories
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Admins can read and moderate anyone's stories (the admin user-profile view
-- shows them; inappropriate ones can be removed from there).
drop policy if exists "stories: admin all" on stories;
create policy "stories: admin all" on stories
  for all using (public.is_admin()) with check (public.is_admin());

-- ===========================================================================
-- Operator bio
-- ---------------------------------------------------------------------------
-- Shown on the operator's public profile (the admin console links to it from
-- the Field operators grid). Plain text, owner-editable, admin-readable via
-- the existing profiles policies.
-- ===========================================================================
alter table profiles add column if not exists bio text not null default '';

-- ===========================================================================
-- Support requests
-- ---------------------------------------------------------------------------
-- The public support form used to keep submissions in localStorage, which
-- meant nobody ever saw them. They land here instead, and surface in the
-- admin console's notification bell alongside operator approvals and
-- disputes.
--
-- Anyone may INSERT (support has to work for signed-out visitors too); only
-- admins may read or triage. `reference` is the KM-YYMMDD-NNNN code shown
-- back to the person who filed it.
-- ===========================================================================
create table if not exists support_requests (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  topic text not null default 'booking',
  full_name text not null,
  email text not null,
  phone text not null default '',
  reporter_role text not null default '',
  message text not null,
  status text not null default 'new' check (status in ('new', 'read', 'closed')),
  -- Set when the sender happened to be signed in; null for public visitors.
  user_id uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists support_requests_new_idx
  on support_requests(created_at desc)
  where status = 'new';

alter table support_requests enable row level security;

drop policy if exists "support: anyone can file" on support_requests;
create policy "support: anyone can file" on support_requests
  for insert with check (true);

drop policy if exists "support: admin reads" on support_requests;
create policy "support: admin reads" on support_requests
  for select using (public.is_admin());

drop policy if exists "support: admin triages" on support_requests;
create policy "support: admin triages" on support_requests
  for update using (public.is_admin()) with check (public.is_admin());

-- ===========================================================================
-- Availability
-- ---------------------------------------------------------------------------
-- Shown as a pill on the profile. For an admin it answers "can disputes and
-- approvals be routed to me right now"; players and operators use the same
-- field to say whether they are open to collaboration.
-- ===========================================================================
do $$ begin
  create type availability_status as enum ('available', 'busy', 'away');
exception when duplicate_object then null; end $$;

alter table profiles
  add column if not exists availability availability_status not null default 'available';

-- ===========================================================================
-- Application expiry
-- ---------------------------------------------------------------------------
-- A pending application to a group whose match has been played (or whose
-- group was completed or cancelled) moves to `expired`: by a sweep the app
-- calls before it reads applications, by pg_cron every 15 minutes, and a
-- trigger refuses to seat anyone for a played match. Same statements as
-- supabase/migration-application-expiry.sql.
-- ===========================================================================
alter type application_status add value if not exists 'expired';

-- Slot times are Addis Ababa wall clock, so the comparison is made there too.
create or replace function public.expire_stale_applications()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  n integer;
begin
  -- The app runs this while a player is reading; the audit log records it as the system.
  perform set_config('km.audit_source', 'system', true);
  update group_applications a
     set status = 'expired'
    from groups g
    left join field_slots s on s.id = g.slot_id
   where a.group_id = g.id
     and a.status = 'pending'
     and (
       g.status in ('completed', 'cancelled')
       or (s.id is not null and (s.date + s.end_time) < (now() at time zone 'Africa/Addis_Ababa'))
     );
  get diagnostics n = row_count;
  perform set_config('km.audit_source', '', true);
  return n;
end;
$$;

revoke all on function public.expire_stale_applications() from public;
grant execute on function public.expire_stale_applications() to authenticated, service_role;

-- Nobody applies to, or is accepted into, a group whose match is over.
create or replace function public.guard_application_change()
returns trigger
language plpgsql
as $$
declare
  played boolean;
begin
  if tg_op = 'UPDATE' and not (new.status = 'accepted' and old.status = 'pending') then
    return new;
  end if;

  select g.status in ('completed', 'cancelled')
         or (s.id is not null and (s.date + s.end_time) < (now() at time zone 'Africa/Addis_Ababa'))
    into played
    from groups g
    left join field_slots s on s.id = g.slot_id
   where g.id = new.group_id;

  if coalesce(played, false) then
    if tg_op = 'INSERT' then
      raise exception 'This group has already played its match.' using errcode = 'check_violation';
    end if;
    raise exception 'This application has expired: the match has already been played.' using errcode = 'check_violation';
  end if;

  return new;
end;
$$;

drop trigger if exists group_applications_guard on group_applications;
create trigger group_applications_guard
  before insert or update of status on group_applications
  for each row execute function public.guard_application_change();

-- Every 15 minutes, when the extension is available (it is on Supabase).
create extension if not exists pg_cron;
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    if exists (select 1 from cron.job where jobname = 'expire-stale-applications') then
      perform cron.unschedule('expire-stale-applications');
    end if;
    perform cron.schedule('expire-stale-applications', '*/15 * * * *', 'select public.expire_stale_applications()');
  end if;
end
$$;

-- --- friends and messaging (the same block as migration-messaging.sql) -----
do $$ begin
  create type friendship_status as enum ('pending', 'accepted');
exception when duplicate_object then null; end $$;

do $$ begin
  create type conversation_kind as enum ('direct', 'group');
exception when duplicate_object then null; end $$;

-- --- friendships -----------------------------------------------------------
create table if not exists friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references profiles(id) on delete cascade,
  addressee_id uuid not null references profiles(id) on delete cascade,
  status friendship_status not null default 'pending',
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  check (requester_id <> addressee_id)
);
-- One row per pair, whichever side asked.
create unique index if not exists friendships_pair_unique
  on friendships (least(requester_id, addressee_id), greatest(requester_id, addressee_id));
create index if not exists friendships_addressee_idx on friendships(addressee_id, status);

-- --- conversations ---------------------------------------------------------
create table if not exists conversations (
  id uuid primary key default gen_random_uuid(),
  kind conversation_kind not null,
  group_id uuid unique references groups(id) on delete cascade,
  created_by uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  check ((kind = 'group') = (group_id is not null))
);

create table if not exists conversation_members (
  conversation_id uuid not null references conversations(id) on delete cascade,
  player_id uuid not null references profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  last_read_at timestamptz not null default now(),
  primary key (conversation_id, player_id)
);
create index if not exists conversation_members_player_idx on conversation_members(player_id);

create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references conversations(id) on delete cascade,
  sender_id uuid not null references profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists messages_conversation_idx on messages(conversation_id, created_at);

-- --- helpers ---------------------------------------------------------------
create or replace function public.is_conversation_member(cid uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.conversation_members
    where conversation_id = cid and player_id = auth.uid()
  );
$$;

-- Friends, squad mates, or an applicant and the organizer they applied to.
create or replace function public.can_message(other uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select auth.uid() is not null and other <> auth.uid() and (
    exists (
      select 1 from public.friendships f
      where f.status = 'accepted'
        and ((f.requester_id = auth.uid() and f.addressee_id = other)
          or (f.addressee_id = auth.uid() and f.requester_id = other))
    )
    or exists (
      select 1 from public.group_members a
      join public.group_members b on a.group_id = b.group_id
      where a.player_id = auth.uid() and a.status = 'active'
        and b.player_id = other and b.status = 'active'
    )
    or exists (
      select 1 from public.group_applications ap
      join public.groups g on g.id = ap.group_id
      where ap.status in ('pending', 'accepted')
        and ((ap.player_id = auth.uid() and g.created_by = other)
          or (ap.player_id = other and g.created_by = auth.uid()))
    )
    or exists (
      select 1 from public.group_members m
      join public.groups g on g.id = m.group_id
      where m.status = 'active'
        and ((m.player_id = auth.uid() and g.created_by = other)
          or (m.player_id = other and g.created_by = auth.uid()))
    )
  );
$$;

-- Finds or creates the one direct conversation between the caller and another
-- player. The only way a direct conversation comes to exist.
create or replace function public.open_direct_conversation(other uuid)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  me uuid := auth.uid();
  cid uuid;
begin
  if me is null then raise exception 'not signed in'; end if;
  if public.is_banned() then raise exception 'account banned'; end if;
  if (select role from public.profiles where id = other) <> 'player' then
    raise exception 'not a player';
  end if;
  if not public.can_message(other) then
    raise exception 'You can message friends, squad mates and organizers you applied to.';
  end if;

  select c.id into cid
  from public.conversations c
  join public.conversation_members a on a.conversation_id = c.id and a.player_id = me
  join public.conversation_members b on b.conversation_id = c.id and b.player_id = other
  where c.kind = 'direct'
  limit 1;
  if cid is not null then return cid; end if;

  insert into public.conversations (kind, created_by) values ('direct', me) returning id into cid;
  insert into public.conversation_members (conversation_id, player_id) values (cid, me), (cid, other);
  return cid;
end;
$$;

-- Finds or creates the squad chat of a group the caller organizes or plays in.
create or replace function public.open_group_conversation(gid uuid)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  me uuid := auth.uid();
  cid uuid;
  owner uuid;
begin
  if me is null then raise exception 'not signed in'; end if;
  if public.is_banned() then raise exception 'account banned'; end if;
  select created_by into owner from public.groups where id = gid;
  if owner is null then raise exception 'no such group'; end if;
  if owner <> me and not exists (
    select 1 from public.group_members where group_id = gid and player_id = me and status = 'active'
  ) then
    raise exception 'Only the squad can open its chat.';
  end if;

  select id into cid from public.conversations where group_id = gid;
  if cid is null then
    insert into public.conversations (kind, group_id, created_by) values ('group', gid, me) returning id into cid;
  end if;
  insert into public.conversation_members (conversation_id, player_id)
    select cid, p from (
      select owner as p
      union
      select player_id from public.group_members where group_id = gid and status = 'active'
    ) s
  on conflict do nothing;
  return cid;
end;
$$;

-- Squad chat membership follows the squad: accepted players join, removed
-- players leave, and the organizer always stays.
create or replace function public.sync_group_chat_member()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  cid uuid;
begin
  select id into cid from public.conversations where group_id = new.group_id;
  if cid is null then return new; end if;
  if new.status = 'active' then
    insert into public.conversation_members (conversation_id, player_id)
      values (cid, new.player_id) on conflict do nothing;
  elsif not exists (select 1 from public.groups where id = new.group_id and created_by = new.player_id) then
    delete from public.conversation_members where conversation_id = cid and player_id = new.player_id;
  end if;
  return new;
end;
$$;
drop trigger if exists group_members_sync_chat on group_members;
create trigger group_members_sync_chat
  after insert or update of status on group_members
  for each row execute function public.sync_group_chat_member();

-- A message bumps its conversation, and a sender gets 30 a minute.
create or replace function public.before_message_insert()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if (select count(*) from public.messages
      where sender_id = new.sender_id and created_at > now() - interval '1 minute') >= 30 then
    raise exception 'Slow down: 30 messages a minute.';
  end if;
  update public.conversations set last_message_at = new.created_at where id = new.conversation_id;
  update public.conversation_members set last_read_at = new.created_at
    where conversation_id = new.conversation_id and player_id = new.sender_id;
  return new;
end;
$$;
drop trigger if exists messages_before_insert on messages;
create trigger messages_before_insert
  before insert on messages
  for each row execute function public.before_message_insert();

-- --- row level security ----------------------------------------------------
alter table friendships enable row level security;
alter table conversations enable row level security;
alter table conversation_members enable row level security;
alter table messages enable row level security;

drop policy if exists "friendships: own rows" on friendships;
create policy "friendships: own rows" on friendships
  for select using (auth.uid() in (requester_id, addressee_id));
drop policy if exists "friendships: player asks" on friendships;
create policy "friendships: player asks" on friendships
  for insert with check (
    auth.uid() = requester_id
    and status = 'pending'
    and public.current_user_role() = 'player'
    and not public.is_banned()
    and exists (select 1 from profiles p where p.id = addressee_id and p.role = 'player')
  );
drop policy if exists "friendships: addressee accepts" on friendships;
create policy "friendships: addressee accepts" on friendships
  for update using (auth.uid() = addressee_id and status = 'pending')
  with check (auth.uid() = addressee_id and status = 'accepted');
drop policy if exists "friendships: either side ends it" on friendships;
create policy "friendships: either side ends it" on friendships
  for delete using (auth.uid() in (requester_id, addressee_id));

drop policy if exists "conversations: members read" on conversations;
create policy "conversations: members read" on conversations
  for select using (public.is_conversation_member(id));

drop policy if exists "conversation members: members read" on conversation_members;
create policy "conversation members: members read" on conversation_members
  for select using (public.is_conversation_member(conversation_id));
drop policy if exists "conversation members: own read marker" on conversation_members;
create policy "conversation members: own read marker" on conversation_members
  for update using (auth.uid() = player_id) with check (auth.uid() = player_id);

drop policy if exists "messages: members read" on messages;
create policy "messages: members read" on messages
  for select using (public.is_conversation_member(conversation_id));
drop policy if exists "messages: members write" on messages;
create policy "messages: members write" on messages
  for insert with check (
    auth.uid() = sender_id
    and public.is_conversation_member(conversation_id)
    and public.current_user_role() = 'player'
    and not public.is_banned()
  );

-- Realtime delivers new messages to the browser; RLS filters them per reader.
do $$ begin
  alter publication supabase_realtime add table messages;
exception when duplicate_object then null; end $$;

-- ===========================================================================
-- Audit log
-- ---------------------------------------------------------------------------
-- Every insert, update and delete on the tables that hold the platform's
-- records lands in audit_log, written by an AFTER trigger in the database, so
-- a change is recorded whichever way it arrives: the app, the SQL editor, the
-- service role key or pg_cron. The log records:
--   * who: the signed in user from the request's JWT (nobody for a guest), or
--     for a service role request the user the server names in the x-km-actor
--     header (trusted only when the JWT really is the service role); the SQL
--     editor, pg_cron, the auth server and the expiry sweep are the system
--   * what: the whole row for an insert or a delete, and for an update only
--     the columns that changed, before and after
--   * columns the database keeps in step by itself (ratings, reliability,
--     a group's player count) are left out, and an update that touched only
--     those is not logged at all
-- Only an admin can read the log, and nobody can edit or delete it through
-- the API. Messages, conversations and read markers are not audited: they
-- are private, immutable or rewritten on every read.
-- Sign ins, password and email changes happen in Supabase Auth, which keeps
-- its own log (Authentication, Logs in the dashboard).

create table if not exists audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  -- No foreign key: the entry outlives the account that made it.
  actor_id uuid,
  actor_name text,
  actor_role text,
  source text not null check (source in ('app', 'server', 'system')),
  table_name text not null,
  row_id text,
  action text not null check (action in ('insert', 'update', 'delete')),
  old_data jsonb,
  new_data jsonb
);

create index if not exists audit_log_at_idx on audit_log (at desc);
create index if not exists audit_log_row_idx on audit_log (table_name, row_id, at desc);
create index if not exists audit_log_actor_idx on audit_log (actor_id, at desc);

alter table audit_log enable row level security;

drop policy if exists "audit: admin reads" on audit_log;
create policy "audit: admin reads" on audit_log
  for select using ((select public.is_admin()));

revoke insert, update, delete, truncate on audit_log from anon, authenticated;

-- SECURITY DEFINER so it can write the log past RLS. The trigger arguments
-- name the columns to leave out of an update.
create or replace function public.audit_row()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  claims jsonb := nullif(current_setting('request.jwt.claims', true), '')::jsonb;
  named text := nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-km-actor';
  actor uuid := nullif(claims ->> 'sub', '')::uuid;
  src text := 'app';
  actor_name text;
  actor_role text;
  old_j jsonb;
  new_j jsonb;
begin
  if claims is null or current_setting('km.audit_source', true) = 'system' then
    actor := null;
    src := 'system';
  elsif claims ->> 'role' = 'service_role' then
    src := 'server';
    actor := case when named ~* '^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$' then named::uuid end;
  end if;

  if tg_op = 'INSERT' then
    new_j := to_jsonb(new);
  elsif tg_op = 'DELETE' then
    old_j := to_jsonb(old);
  else
    select jsonb_object_agg(e.key, e.value) into new_j
      from jsonb_each(to_jsonb(new)) e
     where (to_jsonb(old) -> e.key) is distinct from e.value
       and not coalesce(e.key = any(tg_argv), false);
    if new_j is null then
      return null;
    end if;
    select jsonb_object_agg(k, to_jsonb(old) -> k) into old_j
      from jsonb_object_keys(new_j) k;
  end if;

  if actor is not null then
    select p.full_name, p.role::text into actor_name, actor_role from public.profiles p where p.id = actor;
  end if;

  insert into public.audit_log
    (actor_id, actor_name, actor_role, source, table_name, row_id, action, old_data, new_data)
  values (
    actor, actor_name, actor_role, src, tg_table_name,
    case when tg_op = 'DELETE' then to_jsonb(old) ->> 'id' else to_jsonb(new) ->> 'id' end,
    lower(tg_op), old_j, new_j
  );
  return null;
end;
$$;

revoke all on function public.audit_row() from public, anon, authenticated;

do $$
declare
  t text;
  skip text;
begin
  foreach t in array array[
    'profiles', 'fields', 'field_images', 'field_slots', 'groups', 'group_members',
    'group_applications', 'bookings', 'group_dues', 'ratings', 'field_ratings',
    'operator_ratings', 'reports', 'stories', 'support_requests', 'friendships'
  ] loop
    skip := case t
      when 'profiles' then $q$'rating', 'rating_count', 'reliability_score'$q$
      when 'fields' then $q$'rating', 'rating_count'$q$
      when 'groups' then $q$'current_players'$q$
      else ''
    end;
    execute format('drop trigger if exists %I on public.%I', t || '_audit', t);
    execute format(
      'create trigger %I after insert or update or delete on public.%I for each row execute function public.audit_row(%s)',
      t || '_audit', t, skip
    );
  end loop;
end $$;

-- ===========================================================================
-- Friend search and notifications
-- ---------------------------------------------------------------------------
-- search_players() finds players by name or @username with spelling mistakes
-- (pg_trgm) and returns public columns only; notifications holds what a
-- player's bell shows, written by the database from friendships, readable by
-- its owner alone, and delivered live. supabase/migration-friends.sql carries
-- the same block for the live project.

create extension if not exists pg_trgm with schema extensions;

-- --- search ----------------------------------------------------------------
create index if not exists profiles_name_trgm
  on profiles using gin (lower(full_name) extensions.gin_trgm_ops);
create index if not exists profiles_username_trgm
  on profiles using gin (lower(username) extensions.gin_trgm_ops);

-- A word of the name or the username starting with the term ranks first, then
-- trigram similarity: the whole username (%, 0.3 and up) or the closest word
-- of the name (<%, 0.45 and up, so "abrham" still finds Abraham Kebede). A
-- leading @ searches usernames only. Guests, operators, admins and banned
-- accounts get nothing.
create or replace function public.search_players(q text)
returns table (
  id uuid,
  full_name text,
  username text,
  avatar_url text,
  reliability_score int,
  rating numeric,
  skill_level text,
  friendship_id uuid,
  friend_state text
)
language sql
security definer
set search_path = ''
set pg_trgm.word_similarity_threshold = 0.45
stable
as $$
  with me as (
    select c.id from public.profiles c
    where c.id = auth.uid() and c.role = 'player' and c.account_status = 'active'
  ),
  term as (
    select
      lower(regexp_replace(btrim(q), '^@', '')) as text,
      left(btrim(q), 1) = '@' as handle_only
  ),
  hit as (
    select
      p.id, p.full_name, p.username, p.avatar_url, p.reliability_score, p.rating, p.skill_level::text,
      f.id as friendship_id,
      case
        when f.id is null then 'none'
        when f.status = 'accepted' then 'friends'
        when f.requester_id = me.id then 'pending'
        else 'incoming'
      end as friend_state,
      starts_with(lower(p.username), term.text)
        or (not term.handle_only and position(' ' || term.text in ' ' || lower(p.full_name)) > 0)
        as prefix,
      greatest(
        extensions.similarity(lower(p.username), term.text),
        case when term.handle_only then 0 else extensions.word_similarity(term.text, lower(p.full_name)) end
      ) as score
    from me cross join term cross join public.profiles p
    left join public.friendships f
      on least(f.requester_id, f.addressee_id) = least(me.id, p.id)
     and greatest(f.requester_id, f.addressee_id) = greatest(me.id, p.id)
    where length(term.text) >= 2
      and p.id <> me.id
      and p.role = 'player'
      and p.account_status = 'active'
      and (
        starts_with(lower(p.username), term.text)
        or lower(p.username) operator(extensions.%) term.text
        or (not term.handle_only and (
          position(' ' || term.text in ' ' || lower(p.full_name)) > 0
          or term.text operator(extensions.<%) lower(p.full_name)
        ))
      )
  )
  select id, full_name, username, avatar_url, reliability_score, rating, skill_level, friendship_id, friend_state
  from hit
  order by prefix desc, score desc, full_name
  limit 12;
$$;
revoke execute on function public.search_players(text) from public, anon;
grant execute on function public.search_players(text) to authenticated;

-- --- notifications ---------------------------------------------------------
create table if not exists notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references profiles(id) on delete cascade,
  kind text not null check (kind in ('friend_request', 'friend_accepted')),
  actor_id uuid references profiles(id) on delete cascade,
  ref_id uuid,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on notifications (user_id, created_at desc);
create index if not exists notifications_ref_idx on notifications (ref_id);

alter table notifications enable row level security;
drop policy if exists "notifications: own read" on notifications;
create policy "notifications: own read" on notifications
  for select using ((select auth.uid()) = user_id);
drop policy if exists "notifications: own update" on notifications;
create policy "notifications: own update" on notifications
  for update using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
-- Only the triggers below write rows; a player may change nothing but read_at.
revoke insert, update, delete, truncate on notifications from anon, authenticated;
grant select on notifications to authenticated;
grant update (read_at) on notifications to authenticated;

-- A request notifies the addressee; accepting it notifies the requester and
-- retires the request row; deleting the friendship (declined, cancelled,
-- unfriended) takes every row about it with it.
create or replace function public.notify_friendship()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.status = 'pending' then
      insert into public.notifications (user_id, kind, actor_id, ref_id)
        values (new.addressee_id, 'friend_request', new.requester_id, new.id);
    end if;
    return new;
  elsif tg_op = 'UPDATE' then
    if new.status = 'accepted' and old.status <> 'accepted' then
      delete from public.notifications where ref_id = new.id and kind = 'friend_request';
      insert into public.notifications (user_id, kind, actor_id, ref_id)
        values (new.requester_id, 'friend_accepted', new.addressee_id, new.id);
    end if;
    return new;
  end if;
  delete from public.notifications where ref_id = old.id;
  return old;
end;
$$;
drop trigger if exists friendships_notify on friendships;
create trigger friendships_notify
  after insert or update of status or delete on friendships
  for each row execute function public.notify_friendship();

-- Realtime delivers new rows to the open app; RLS filters them per reader.
do $$ begin
  alter publication supabase_realtime add table notifications;
exception when duplicate_object then null; end $$;

-- ===========================================================================
-- Another player's profile page
-- ---------------------------------------------------------------------------
-- profiles.is_private is the player's own switch; are_friends() and
-- get_player_page() gate what another player sees (the public card always,
-- stories, matches and ratings only when public, friends or self).
-- supabase/migration-player-page.sql carries the same block for the live
-- project.

alter table profiles add column if not exists is_private boolean not null default false;

create or replace function public.are_friends(a uuid, b uuid)
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (
    select 1 from public.friendships f
    where f.status = 'accepted'
      and least(f.requester_id, f.addressee_id) = least(a, b)
      and greatest(f.requester_id, f.addressee_id) = greatest(a, b)
  );
$$;
revoke execute on function public.are_friends(uuid, uuid) from public, anon;
grant execute on function public.are_friends(uuid, uuid) to authenticated;

-- A match is attended once its slot date has passed in Addis Ababa and the
-- member was not removed; a cancelled group never happened; a future match
-- only counts while its group is open or full. The same rules as
-- getPlayerStats in lib/data/player.ts.
create or replace function public.get_player_page(target uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
stable
as $$
declare
  viewer uuid;
  p public.profiles%rowtype;
  today date := (now() at time zone 'Africa/Addis_Ababa')::date;
  visible boolean;
  fstate text := 'none';
  fid uuid;
  matches jsonb;
  stories jsonb;
  ratings jsonb;
  played int;
  fields_visited int;
  groups_joined int;
  groups_created int;
begin
  select c.id into viewer from public.profiles c
    where c.id = auth.uid() and c.role = 'player' and c.account_status = 'active';
  if viewer is null then return null; end if;

  select * into p from public.profiles
    where id = target and role = 'player' and account_status = 'active';
  if p.id is null then return null; end if;

  select f.id,
         case when f.status = 'accepted' then 'friends'
              when f.requester_id = viewer then 'pending'
              else 'incoming' end
    into fid, fstate
    from public.friendships f
    where least(f.requester_id, f.addressee_id) = least(viewer, target)
      and greatest(f.requester_id, f.addressee_id) = greatest(viewer, target);
  fstate := coalesce(fstate, 'none');

  visible := viewer = target or not p.is_private or fstate = 'friends';

  with rows as (
    select g.id as group_id, g.title, g.status as group_status,
           f.id as field_id, f.name as field_name, f.sub_city,
           s.date, s.start_time, s.end_time,
           m.status as member_status, m.role_in_group,
           case when m.status = 'removed' then 'removed'
                when s.date < today then 'attended'
                else 'upcoming' end as status
      from public.group_members m
      join public.groups g on g.id = m.group_id
      join public.fields f on f.id = g.field_id
      join public.field_slots s on s.id = g.slot_id
     where m.player_id = target
       and g.status <> 'cancelled'
  ),
  kept as (
    select * from rows
     where status <> 'upcoming' or group_status in ('open', 'full')
  )
  select
    count(*) filter (where status = 'attended'),
    count(distinct field_id) filter (where status <> 'removed'),
    coalesce(jsonb_agg(jsonb_build_object(
      'group_id', group_id, 'title', title,
      'field_id', field_id, 'field_name', field_name, 'sub_city', sub_city,
      'date', date, 'start', start_time, 'end', end_time,
      'status', status, 'captain', role_in_group = 'captain'
    ) order by date desc, start_time desc), '[]'::jsonb)
    into played, fields_visited, matches
    from kept;

  select count(*) into groups_joined from public.group_members
    where player_id = target and status = 'active';
  select count(*) into groups_created from public.groups where created_by = target;

  if not visible then
    matches := null;
  else
    select coalesce(jsonb_agg(jsonb_build_object(
        'id', s.id, 'user_id', s.user_id, 'image_url', s.image_url, 'caption', s.caption,
        'is_highlight', s.is_highlight, 'highlight_name', s.highlight_name,
        'created_at', s.created_at, 'expires_at', s.expires_at
      ) order by s.created_at), '[]'::jsonb)
      into stories
      from public.stories s
      where s.user_id = target and (s.is_highlight or s.expires_at > now());

    select jsonb_build_object(
        'count', count(*),
        'attendance', round(avg(attendance_score)::numeric, 2),
        'behavior', round(avg(behavior_score)::numeric, 2),
        'teamwork', round(avg(teamwork_score)::numeric, 2),
        'positive', count(*) filter (where behavior_score >= 4)
      )
      into ratings
      from public.ratings where rated_player_id = target;
  end if;

  return jsonb_build_object(
    'card', jsonb_build_object(
      'id', p.id, 'full_name', p.full_name, 'username', p.username,
      'avatar_url', p.avatar_url, 'cover_url', p.cover_url, 'bio', p.bio,
      'skill_level', p.skill_level::text, 'rating', p.rating, 'rating_count', p.rating_count,
      'reliability_score', p.reliability_score, 'created_at', p.created_at,
      'is_private', p.is_private,
      'friend_state', fstate, 'friendship_id', fid,
      'matches_played', played, 'fields_visited', fields_visited,
      'groups_joined', groups_joined, 'groups_created', groups_created
    ),
    'visible', visible,
    'stories', stories,
    'matches', matches,
    'ratings', ratings
  );
end;
$$;
revoke execute on function public.get_player_page(uuid) from public, anon;
grant execute on function public.get_player_page(uuid) to authenticated;

-- ===========================================================================
-- Groups that last (supabase/migration-lasting-groups-1.sql and -2.sql)
-- ---------------------------------------------------------------------------
-- A group lasts across many matches: roles, one active group per player,
-- capacity under a lock, invites, matches with call ups, chat events and a
-- pinned notice, ratings per played match. Run this file through psql (or
-- the two migrations in order in the SQL editor): Postgres will not use the
-- enum values below inside the transaction that adds them.

alter type group_status add value if not exists 'recruiting';
alter type group_status add value if not exists 'closed';
alter type group_status add value if not exists 'deleted';

-- `captain` stays the owner; admins are members the owner promotes.
alter type group_role add value if not exists 'admin';

-- `removed` is someone else taking a member out; `left` is the member's own.
alter type member_status add value if not exists 'left';

alter type application_status add value if not exists 'withdrawn';

do $$
begin
  if not exists (
    select 1 from pg_enum e join pg_type t on t.oid = e.enumtypid
    where t.typname = 'group_status' and e.enumlabel = 'recruiting'
  ) then
    raise exception 'run migration-lasting-groups-1.sql first';
  end if;
end $$;

-- Preflight: players already in two or more live groups keep them; the rule
-- below only stops them joining another. This lists them for the record.
do $$
declare n integer;
begin
  select count(*) into n from (
    select m.player_id
      from public.group_members m
      join public.groups g on g.id = m.group_id
     where m.status = 'active' and g.status::text not in ('deleted', 'completed', 'cancelled')
     group by m.player_id having count(*) > 1
  ) x;
  if n > 0 then
    raise notice '% players are in more than one live group; they keep them but cannot join another', n;
  end if;
end $$;

-- --- groups ----------------------------------------------------------------
alter table groups add column if not exists deleted_at timestamptz;
alter table groups add column if not exists deleted_by uuid references profiles(id) on delete set null;

-- Players see the groups they could join or are invited to; members keep
-- seeing their group, the field's operator and admins see everything.
drop policy if exists "groups: read open, member, own, operator, or admin" on groups;
drop policy if exists "groups: read listed, member, operator, or admin" on groups;
create policy "groups: read listed, member, operator, or admin" on groups
  for select using (
    (status in ('open', 'recruiting', 'closed') and public.current_user_role() = 'player')
    or auth.uid() = created_by
    or exists (
      select 1 from group_members m
      where m.group_id = groups.id and m.player_id = auth.uid()
    )
    or public.operates_group_field(groups.id)
    or public.is_admin()
  );

-- The owner edits the group; deleting goes through delete_group(), and the
-- slot column is no longer frozen since matches carry slots now.
create or replace function public.enforce_group_columns()
returns trigger
language plpgsql set search_path = public
as $$
declare active_member_count integer;
begin
  if public.is_admin() or public.is_service_role() then
    return new;
  end if;

  new.created_by := old.created_by;
  new.field_id := old.field_id;
  new.created_at := old.created_at;
  new.deleted_at := old.deleted_at;
  new.deleted_by := old.deleted_by;
  if new.status = 'deleted' and old.status is distinct from 'deleted' then
    raise exception 'use delete_group' using errcode = 'check_violation';
  end if;

  select count(*)::integer
    into active_member_count
  from public.group_members m
  where m.group_id = old.id and m.status = 'active';
  new.current_players := active_member_count;

  return new;
end $$;

-- The application guard predates fixed search paths; the functions below run
-- with an empty one, so it needs its own to find its tables.
alter function public.guard_application_change() set search_path = public;

-- --- group_members: the rules ----------------------------------------------
-- The guard runs for every caller, the functions below included (they run as
-- the owner, which the older guards treat as trusted).
create or replace function public.guard_group_membership()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  g record;
  due record;
  amount text;
begin
  if new.status = 'active' and (tg_op = 'INSERT' or old.status is distinct from 'active') then
    -- Lock the group and the player so concurrent accepts serialise.
    select * into g from public.groups where id = new.group_id for update;
    perform 1 from public.profiles where id = new.player_id for update;
    if g.status = 'deleted' then
      raise exception 'group deleted' using errcode = 'check_violation';
    end if;
    if (select count(*) from public.group_members
         where group_id = new.group_id and status = 'active' and id <> new.id) >= g.max_players then
      raise exception 'group full' using errcode = 'check_violation';
    end if;
    if exists (select 1 from public.group_members
                where player_id = new.player_id and status = 'active' and id <> new.id) then
      raise exception 'already in a group' using errcode = 'check_violation';
    end if;
  end if;

  -- A member leaving on their own settles up first. Deleting the group frees
  -- everyone regardless; the dues stay owed.
  if tg_op = 'UPDATE' and new.status = 'left' and old.status = 'active'
     and coalesce(current_setting('km.group_deleting', true), '') <> new.group_id::text then
    select d.amount, d.period_month into due
      from public.group_dues d
     where d.group_id = new.group_id and d.player_id = new.player_id and d.status = 'unpaid'
     order by d.period_month
     limit 1;
    if found then
      amount := due.amount::text;
      if position('.' in amount) > 0 then
        amount := rtrim(rtrim(amount, '0'), '.');
      end if;
      raise exception 'unpaid due: % %', amount, to_char(due.period_month, 'YYYY-MM')
        using errcode = 'check_violation';
    end if;
  end if;

  return new;
end $$;

drop trigger if exists group_members_guard on group_members;
create trigger group_members_guard
  before insert or update of status on group_members
  for each row execute function public.guard_group_membership();

-- The count is the database's: every membership change recounts the group.
create or replace function public.after_group_membership()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.groups g
     set current_players = (
       select count(*) from public.group_members m
        where m.group_id = g.id and m.status = 'active'
     )
   where g.id = new.group_id;
  return new;
end $$;

drop trigger if exists group_members_after on group_members;
create trigger group_members_after
  after insert or update of status on group_members
  for each row execute function public.after_group_membership();

-- --- group_members: who may write ------------------------------------------
-- A group's creator seats themselves as its owner; every other change goes
-- through the functions below. Rows are never deleted: history keeps them.
drop policy if exists "members: creator adds to own group" on group_members;
drop policy if exists "members: owner seats self" on group_members;
create policy "members: owner seats self" on group_members
  for insert with check (
    player_id = auth.uid()
    and role_in_group = 'captain'
    and exists (select 1 from groups g where g.id = group_members.group_id and g.created_by = auth.uid())
    and not public.is_banned()
  );
drop policy if exists "members: self removes own membership" on group_members;
drop policy if exists "members: creator operator or admin updates" on group_members;
drop policy if exists "members: admin updates" on group_members;
create policy "members: admin updates" on group_members
  for update using (public.is_admin()) with check (public.is_admin());
drop policy if exists "members: self or creator deletes" on group_members;
drop policy if exists "members: admin deletes" on group_members;
create policy "members: admin deletes" on group_members
  for delete using (public.is_admin());

-- --- group_members: the functions ------------------------------------------
create or replace function public.group_role_of(gid uuid, who uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select m.role_in_group::text from public.group_members m
   where m.group_id = gid and m.player_id = who and m.status = 'active';
$$;

-- The owner, an admin of the group, or a platform admin.
create or replace function public.can_manage_group(gid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not public.is_banned()
     and (public.is_admin() or coalesce(public.group_role_of(gid, auth.uid()) in ('captain', 'admin'), false));
$$;

create or replace function public.respond_to_application(application uuid, accept boolean, reason text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare app record;
begin
  select * into app from public.group_applications where id = application for update;
  if not found or not public.can_manage_group(app.group_id) then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  if app.status <> 'pending' then
    raise exception 'application already answered' using errcode = 'check_violation';
  end if;

  if accept then
    insert into public.group_members (group_id, player_id, role_in_group, status)
      values (app.group_id, app.player_id, 'player', 'active')
      on conflict (group_id, player_id) do update
        set status = 'active', role_in_group = 'player',
            removed_at = null, removed_by = null, removal_reason = null;
    update public.group_applications set status = 'accepted' where id = application;
  else
    update public.group_applications set status = 'rejected' where id = application;
  end if;
end $$;

create or replace function public.leave_group(gid uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare me record;
begin
  select * into me from public.group_members
   where group_id = gid and player_id = auth.uid() and status = 'active';
  if not found then
    raise exception 'not a member' using errcode = 'check_violation';
  end if;
  if me.role_in_group = 'captain' then
    if exists (select 1 from public.group_members
                where group_id = gid and status = 'active' and player_id <> auth.uid()) then
      raise exception 'owner must hand over first' using errcode = 'check_violation';
    end if;
    raise exception 'owner deletes the group instead' using errcode = 'check_violation';
  end if;
  update public.group_members
     set status = 'left', removed_at = now(), removed_by = auth.uid()
   where id = me.id;
end $$;

create or replace function public.remove_member(gid uuid, member uuid, reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  target record;
  mine text := public.group_role_of(gid, auth.uid());
begin
  select * into target from public.group_members
   where group_id = gid and player_id = member and status = 'active';
  if not found then
    raise exception 'not a member' using errcode = 'check_violation';
  end if;

  -- Nobody but a platform admin removes the owner; group admins remove
  -- players only; the owner removes admins and players; the field's
  -- operator removes players and admins (unpaid dues at the pitch).
  if not public.is_admin() then
    if public.is_banned()
       or target.role_in_group = 'captain'
       or not (
         mine = 'captain'
         or (mine = 'admin' and target.role_in_group = 'player')
         or public.operates_group_field(gid)
       ) then
      raise exception 'not allowed' using errcode = 'insufficient_privilege';
    end if;
  end if;
  -- A group is never left without an owner while it has players.
  if target.role_in_group = 'captain' and exists (
    select 1 from public.group_members
     where group_id = gid and status = 'active' and player_id <> member
  ) then
    raise exception 'close the group instead' using errcode = 'check_violation';
  end if;
  if coalesce(btrim(reason), '') = '' then
    raise exception 'a reason is required' using errcode = 'check_violation';
  end if;

  update public.group_members
     set status = 'removed', removed_at = now(), removed_by = auth.uid(), removal_reason = btrim(reason)
   where id = target.id;
end $$;

create or replace function public.reinstate_member(gid uuid, member uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare by_whom uuid;
begin
  if not (public.is_admin() or public.operates_group_field(gid)) then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  select removed_by into by_whom from public.group_members
   where group_id = gid and player_id = member and status = 'removed';
  if not found then
    raise exception 'not a member' using errcode = 'check_violation';
  end if;
  -- An operator undoes only their own removals, never the owner's.
  if not public.is_admin() and by_whom is distinct from auth.uid() then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  update public.group_members
     set status = 'active', removed_at = null, removed_by = null, removal_reason = null
   where group_id = gid and player_id = member and status = 'removed';
end $$;

create or replace function public.set_member_role(gid uuid, member uuid, role public.group_role)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (public.is_admin() or public.group_role_of(gid, auth.uid()) = 'captain')
     or role not in ('admin', 'player') or public.is_banned() then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  update public.group_members
     set role_in_group = role
   where group_id = gid and player_id = member and status = 'active' and role_in_group <> 'captain';
  if not found then
    raise exception 'not a member' using errcode = 'check_violation';
  end if;
end $$;

create or replace function public.transfer_group_ownership(gid uuid, member uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (public.is_admin() or public.group_role_of(gid, auth.uid()) = 'captain')
     or public.group_role_of(gid, member) is distinct from 'admin' or public.is_banned() then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  update public.group_members set role_in_group = 'admin'
   where group_id = gid and role_in_group = 'captain' and status = 'active';
  update public.group_members set role_in_group = 'captain'
   where group_id = gid and player_id = member and status = 'active';
  update public.groups set created_by = member where id = gid;
end $$;

create or replace function public.delete_group(gid uuid, confirm_title text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare g record;
begin
  select * into g from public.groups where id = gid for update;
  if not found or not (public.is_admin() or public.group_role_of(gid, auth.uid()) = 'captain')
     or public.is_banned() then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  if g.status = 'deleted' then
    raise exception 'group deleted' using errcode = 'check_violation';
  end if;
  if btrim(coalesce(confirm_title, '')) <> btrim(g.title) then
    raise exception 'title does not match' using errcode = 'check_violation';
  end if;

  perform set_config('km.group_deleting', gid::text, true);
  update public.groups
     set status = 'deleted', deleted_at = now(), deleted_by = auth.uid()
   where id = gid;
  update public.group_members
     set status = 'left', removed_at = now(), removed_by = auth.uid()
   where group_id = gid and status = 'active';
  update public.group_applications set status = 'expired'
   where group_id = gid and status = 'pending';
  perform set_config('km.group_deleting', '', true);
end $$;

do $$
declare f text;
begin
  foreach f in array array[
    'group_role_of(uuid, uuid)', 'can_manage_group(uuid)',
    'respond_to_application(uuid, boolean, text)', 'leave_group(uuid)',
    'remove_member(uuid, uuid, text)', 'reinstate_member(uuid, uuid)',
    'set_member_role(uuid, uuid, public.group_role)', 'transfer_group_ownership(uuid, uuid)',
    'delete_group(uuid, text)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- --- notifications: the group kinds ----------------------------------------
alter table notifications drop constraint if exists notifications_kind_check;
alter table notifications add constraint notifications_kind_check check (kind in (
  'friend_request', 'friend_accepted',
  'group_invite', 'application_accepted', 'application_declined', 'application_withdrawn',
  'member_removed', 'match_booked', 'callup_reminder'
));

-- --- applications ----------------------------------------------------------
-- A player already in a group applies nowhere else.
-- The owner and the group's admins read applications; answering goes
-- through respond_to_application, never a bare update.
drop policy if exists "apps: read own or group creator or admin" on group_applications;
drop policy if exists "apps: read own, group managers or admin" on group_applications;
create policy "apps: read own, group managers or admin" on group_applications
  for select using (
    auth.uid() = player_id
    or public.can_manage_group(group_id)
    or public.is_admin()
  );
drop policy if exists "apps: creator updates for own group" on group_applications;

drop policy if exists "apps: player insert own" on group_applications;
create policy "apps: player insert own" on group_applications
  for insert with check (
    auth.uid() = player_id
    and public.current_user_role() = 'player'
    and not public.is_banned()
    and not exists (
      select 1 from group_members m where m.player_id = auth.uid() and m.status = 'active'
    )
  );

-- --- group_invites ---------------------------------------------------------
create table if not exists group_invites (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references groups(id) on delete cascade,
  player_id uuid not null references profiles(id) on delete cascade,
  invited_by uuid not null references profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'cancelled')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  unique (group_id, player_id)
);
create index if not exists group_invites_player_idx on group_invites (player_id, status);

alter table group_invites enable row level security;
drop policy if exists "invites: invitee or managers read" on group_invites;
create policy "invites: invitee or managers read" on group_invites
  for select using (
    (select auth.uid()) = player_id or public.can_manage_group(group_id)
  );
revoke insert, update, delete, truncate on group_invites from anon, authenticated;
grant select on group_invites to authenticated;

create or replace function public.invite_to_group(gid uuid, player uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare inv uuid;
begin
  if not public.can_manage_group(gid)
     or (select status from public.groups where id = gid) = 'deleted' then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  if not exists (select 1 from public.profiles
                  where id = player and role = 'player' and account_status = 'active') then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  if exists (select 1 from public.group_members
              where group_id = gid and player_id = player and status = 'active') then
    raise exception 'already a member' using errcode = 'check_violation';
  end if;
  if exists (select 1 from public.group_members where player_id = player and status = 'active') then
    raise exception 'already in a group' using errcode = 'check_violation';
  end if;
  if not public.is_admin() and not public.are_friends(auth.uid(), player) then
    raise exception 'not friends' using errcode = 'check_violation';
  end if;

  insert into public.group_invites (group_id, player_id, invited_by)
    values (gid, player, auth.uid())
    on conflict (group_id, player_id) do update
      set status = 'pending', invited_by = excluded.invited_by, created_at = now(), responded_at = null
    returning id into inv;

  delete from public.notifications where kind = 'group_invite' and ref_id = inv;
  insert into public.notifications (user_id, kind, actor_id, ref_id)
    values (player, 'group_invite', auth.uid(), inv);
  return inv;
end $$;

create or replace function public.respond_to_invite(invite uuid, accept boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare inv record;
begin
  select * into inv from public.group_invites where id = invite for update;
  if not found or inv.player_id <> auth.uid() or public.is_banned() then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  if inv.status <> 'pending' then
    raise exception 'invite already answered' using errcode = 'check_violation';
  end if;

  if accept then
    insert into public.group_members (group_id, player_id, role_in_group, status)
      values (inv.group_id, inv.player_id, 'player', 'active')
      on conflict (group_id, player_id) do update
        set status = 'active', role_in_group = 'player',
            removed_at = null, removed_by = null, removal_reason = null;
  end if;
  update public.group_invites
     set status = case when accept then 'accepted' else 'declined' end, responded_at = now()
   where id = invite;
end $$;

create or replace function public.cancel_invite(invite uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare inv record;
begin
  select * into inv from public.group_invites where id = invite for update;
  if not found or not public.can_manage_group(inv.group_id) then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  if inv.status <> 'pending' then
    raise exception 'invite already answered' using errcode = 'check_violation';
  end if;
  update public.group_invites set status = 'cancelled', responded_at = now() where id = invite;
  delete from public.notifications where kind = 'group_invite' and ref_id = invite;
end $$;

-- Joining one group answers everything else that was waiting: other
-- applications are withdrawn (their owners are told) and other invites
-- declined. The applicant hears the outcome of their own application.
create or replace function public.after_group_membership()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.groups g
     set current_players = (
       select count(*) from public.group_members m
        where m.group_id = g.id and m.status = 'active'
     )
   where g.id = new.group_id;

  if new.status = 'active' and (tg_op = 'INSERT' or old.status is distinct from 'active') then
    with withdrawn as (
      update public.group_applications a
         set status = 'withdrawn'
       where a.player_id = new.player_id and a.status = 'pending' and a.group_id <> new.group_id
      returning a.group_id
    )
    insert into public.notifications (user_id, kind, actor_id, ref_id)
      select m.player_id, 'application_withdrawn', new.player_id, w.group_id
        from withdrawn w
        join public.group_members m
          on m.group_id = w.group_id and m.role_in_group = 'captain' and m.status = 'active';

    update public.group_invites
       set status = 'declined', responded_at = now()
     where player_id = new.player_id and status = 'pending' and group_id <> new.group_id;
  end if;
  return new;
end $$;

-- The applicant hears the answer.
create or replace function public.notify_application_answer()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status in ('accepted', 'rejected') and old.status = 'pending' then
    insert into public.notifications (user_id, kind, actor_id, ref_id)
      values (new.player_id,
              case new.status when 'accepted' then 'application_accepted' else 'application_declined' end,
              auth.uid(), new.group_id);
  end if;
  return new;
end $$;

drop trigger if exists group_applications_notify on group_applications;
create trigger group_applications_notify
  after update of status on group_applications
  for each row execute function public.notify_application_answer();

do $$
declare f text;
begin
  foreach f in array array[
    'invite_to_group(uuid, uuid)', 'respond_to_invite(uuid, boolean)', 'cancel_invite(uuid)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- --- bookings: one live booking per slot -------------------------------------
-- Preflight: stop, changing nothing, if a slot already has two live bookings.
do $$
declare n integer;
begin
  select count(*) into n from (
    select slot_id from public.bookings
     where status in ('pending', 'approved') and slot_id is not null
     group by slot_id having count(*) > 1
  ) x;
  if n > 0 then
    raise exception '% slots have two live bookings; cancel the extra ones in the operator console, then run this file again', n;
  end if;
end $$;

create unique index if not exists bookings_one_live_per_slot
  on bookings (slot_id) where status in ('pending', 'approved');

-- A player books a slot alone; the field's operator books on their own field;
-- a group's booking only goes through book_group_match().
drop policy if exists "bookings: booker creates own" on bookings;
drop policy if exists "bookings: player books alone" on bookings;
create policy "bookings: player books alone" on bookings
  for insert with check (
    auth.uid() = booked_by
    and group_id is null
    and public.current_user_role() = 'player'
    and not public.is_banned()
    and exists (
      select 1 from field_slots s
      where s.id = bookings.slot_id and s.field_id = bookings.field_id and s.status = 'available'
    )
  );
drop policy if exists "bookings: operator books own field" on bookings;
create policy "bookings: operator books own field" on bookings
  for insert with check (
    auth.uid() = booked_by and public.operates_field(bookings.field_id)
  );

-- --- group_matches and match_responses -------------------------------------
create table if not exists group_matches (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references groups(id) on delete cascade,
  slot_id uuid not null references field_slots(id) on delete restrict,
  booking_id uuid references bookings(id) on delete set null,
  status text not null default 'scheduled' check (status in ('scheduled', 'played', 'cancelled')),
  created_by uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
-- A cancelled match frees its slot for anyone else.
create unique index if not exists group_matches_one_per_slot
  on group_matches (slot_id) where status <> 'cancelled';
create index if not exists group_matches_group_idx on group_matches (group_id, status);
create index if not exists group_matches_booking_idx on group_matches (booking_id);

create table if not exists match_responses (
  match_id uuid not null references group_matches(id) on delete cascade,
  player_id uuid not null references profiles(id) on delete cascade,
  response text not null check (response in ('in', 'out')),
  updated_at timestamptz not null default now(),
  primary key (match_id, player_id)
);

alter table group_matches enable row level security;
alter table match_responses enable row level security;

-- Members past and present read their group's matches (history keeps them),
-- as do the field's operator and admins. Writes go through the functions.
-- An operator acts for a group whose home field is theirs or that books a
-- match on one of their fields.
create or replace function public.operates_group_field(gid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_approved_operator() and exists (
    select 1 from public.fields f
     where f.operator_id = auth.uid()
       and (f.id = (select g.field_id from public.groups g where g.id = gid)
            or f.id in (select s.field_id from public.group_matches gm
                          join public.field_slots s on s.id = gm.slot_id
                         where gm.group_id = gid))
  );
$$;

create or replace function public.can_see_group(gid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_admin()
      or public.operates_group_field(gid)
      or exists (select 1 from public.group_members m where m.group_id = gid and m.player_id = auth.uid());
$$;

drop policy if exists "matches: members operator admin read" on group_matches;
create policy "matches: members operator admin read" on group_matches
  for select using (public.can_see_group(group_id));
drop policy if exists "responses: members operator admin read" on match_responses;
create policy "responses: members operator admin read" on match_responses
  for select using (
    exists (select 1 from group_matches gm where gm.id = match_responses.match_id and public.can_see_group(gm.group_id))
  );
revoke insert, update, delete, truncate on group_matches, match_responses from anon, authenticated;
grant select on group_matches, match_responses to authenticated;

-- The wall clock start and end of a slot, in Addis Ababa.
create or replace function public.slot_started(slot uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (s.date + s.start_time) <= (now() at time zone 'Africa/Addis_Ababa')
    from public.field_slots s where s.id = slot;
$$;

create or replace function public.book_group_match(gid uuid, slot uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  s record;
  b uuid;
  mid uuid;
begin
  if not public.can_manage_group(gid)
     or (select status from public.groups where id = gid) = 'deleted' then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;

  select fs.*, f.status as field_status into s
    from public.field_slots fs join public.fields f on f.id = fs.field_id
   where fs.id = slot for update of fs;
  if not found then
    raise exception 'slot not available' using errcode = 'check_violation';
  end if;
  if public.slot_started(slot) then
    raise exception 'slot in the past' using errcode = 'check_violation';
  end if;
  if s.status <> 'available' or s.field_status::text not in ('available', 'booked') then
    raise exception 'slot not available' using errcode = 'check_violation';
  end if;

  -- The booking's trigger makes the match.
  insert into public.bookings (group_id, field_id, slot_id, booked_by, status)
    values (gid, s.field_id, slot, auth.uid(), 'pending')
    returning id into b;
  select id into mid from public.group_matches where booking_id = b;
  update public.field_slots set status = 'booked' where id = slot;

  insert into public.notifications (user_id, kind, actor_id, ref_id)
    select m.player_id, 'match_booked', auth.uid(), mid
      from public.group_members m
     where m.group_id = gid and m.status = 'active' and m.player_id <> auth.uid();
  return mid;
end $$;

create or replace function public.cancel_group_match(match uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare gm record;
begin
  select * into gm from public.group_matches where id = match for update;
  if not found or not public.can_manage_group(gm.group_id) then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  if gm.status <> 'scheduled' or public.slot_started(gm.slot_id) then
    raise exception 'match started' using errcode = 'check_violation';
  end if;
  update public.group_matches set status = 'cancelled' where id = match;
  update public.bookings set status = 'cancelled' where id = gm.booking_id and status in ('pending', 'approved');
  update public.field_slots set status = 'available' where id = gm.slot_id and status = 'booked';
end $$;

create or replace function public.respond_to_match(match uuid, response text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare gm record;
begin
  select * into gm from public.group_matches where id = match;
  if not found or public.group_role_of(gm.group_id, auth.uid()) is null then
    raise exception 'not a member' using errcode = 'check_violation';
  end if;
  if response not in ('in', 'out') then
    raise exception 'not allowed' using errcode = 'check_violation';
  end if;
  if gm.status <> 'scheduled' or public.slot_started(gm.slot_id) then
    raise exception 'match started' using errcode = 'check_violation';
  end if;
  insert into public.match_responses (match_id, player_id, response)
    values (match, auth.uid(), response)
    on conflict (match_id, player_id) do update set response = excluded.response, updated_at = now();
end $$;

-- Pings the members who have not answered; returns how many.
create or replace function public.remind_callup(match uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  gm record;
  n integer;
begin
  select * into gm from public.group_matches where id = match;
  if not found or not public.can_manage_group(gm.group_id) then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  if gm.status <> 'scheduled' or public.slot_started(gm.slot_id) then
    raise exception 'match started' using errcode = 'check_violation';
  end if;
  delete from public.notifications where kind = 'callup_reminder' and ref_id = match and read_at is null;
  insert into public.notifications (user_id, kind, actor_id, ref_id)
    select m.player_id, 'callup_reminder', auth.uid(), match
      from public.group_members m
     where m.group_id = gm.group_id and m.status = 'active'
       and not exists (select 1 from public.match_responses r where r.match_id = match and r.player_id = m.player_id);
  get diagnostics n = row_count;
  return n;
end $$;

-- The operator's answer on a group booking reaches the match: a cancelled
-- booking cancels the match and frees the slot.
create or replace function public.after_booking_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'cancelled' and old.status is distinct from 'cancelled' then
    update public.group_matches set status = 'cancelled'
     where booking_id = new.id and status = 'scheduled';
    update public.field_slots set status = 'available'
     where id = new.slot_id and status = 'booked';
  end if;
  return new;
end $$;

-- Any live booking for a group is one of its matches, whoever made it (the
-- group through book_group_match, or the operator in their calendar).
create or replace function public.after_group_booking()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.group_id is not null and new.status in ('pending', 'approved')
     and not exists (select 1 from public.group_matches where booking_id = new.id) then
    insert into public.group_matches (group_id, slot_id, booking_id, created_by)
      values (new.group_id, new.slot_id, new.id, new.booked_by);
  end if;
  return new;
end $$;

drop trigger if exists bookings_after_insert on bookings;
create trigger bookings_after_insert
  after insert on bookings
  for each row execute function public.after_group_booking();

drop trigger if exists bookings_after_status on bookings;
create trigger bookings_after_status
  after update of status on bookings
  for each row execute function public.after_booking_status();

-- The sweep: applications to deleted or finished groups expire; a match
-- whose slot has ended is played when its booking was approved, cancelled
-- when it never was. Runs from pg_cron every 15 minutes and before reads.
create or replace function public.expire_stale_applications()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  n integer;
  now_addis timestamp := now() at time zone 'Africa/Addis_Ababa';
begin
  perform set_config('km.audit_source', 'system', true);
  update group_applications a
     set status = 'expired'
    from groups g
   where a.group_id = g.id
     and a.status = 'pending'
     and g.status::text in ('deleted', 'completed', 'cancelled');
  get diagnostics n = row_count;

  update group_matches gm
     set status = case when b.status in ('approved', 'completed') then 'played' else 'cancelled' end
    from field_slots s, bookings b
   where s.id = gm.slot_id and b.id = gm.booking_id
     and gm.status = 'scheduled'
     and (s.date + s.end_time) < now_addis;
  update group_matches gm
     set status = 'cancelled'
    from field_slots s
   where s.id = gm.slot_id and gm.booking_id is null
     and gm.status = 'scheduled'
     and (s.date + s.end_time) < now_addis;

  perform set_config('km.audit_source', '', true);
  return n;
end;
$$;

-- Nobody applies to a deleted or closed group, or is accepted into a deleted
-- one. The match rules now live on group_matches.
create or replace function public.guard_application_change()
returns trigger
language plpgsql
set search_path = public
as $$
declare st text;
begin
  if tg_op = 'UPDATE' and not (new.status = 'accepted' and old.status = 'pending') then
    return new;
  end if;
  select g.status::text into st from groups g where g.id = new.group_id;
  if st in ('deleted', 'completed', 'cancelled') then
    raise exception 'group deleted' using errcode = 'check_violation';
  end if;
  if tg_op = 'INSERT' and st = 'closed' then
    raise exception 'not accepting applications' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'can_see_group(uuid)', 'slot_started(uuid)', 'book_group_match(uuid, uuid)',
    'cancel_group_match(uuid)', 'respond_to_match(uuid, text)', 'remind_callup(uuid)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- --- chat: events, call ups, the pinned notice ------------------------------
-- Events and call ups are messages from no one, written only here. Their body
-- holds both languages as "English|አማርኛ"; the app shows the half it needs.
alter table messages alter column sender_id drop not null;
alter table messages add column if not exists kind text not null default 'text';
alter table messages drop constraint if exists messages_kind_check;
alter table messages add constraint messages_kind_check check (kind in ('text', 'event', 'callup'));
alter table messages add column if not exists ref_id uuid;
alter table conversations add column if not exists pinned_message_id uuid references messages(id) on delete set null;

-- People write text, in a chat they belong to, of a group that still exists.
drop policy if exists "messages: members write" on messages;
create policy "messages: members write" on messages
  for insert with check (
    auth.uid() = sender_id
    and kind = 'text'
    and public.is_conversation_member(conversation_id)
    and public.current_user_role() = 'player'
    and not public.is_banned()
    and not exists (
      select 1 from conversations c join groups g on g.id = c.group_id
      where c.id = messages.conversation_id and g.status = 'deleted'
    )
  );

create or replace function public.before_message_insert()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.sender_id is not null then
    if (select count(*) from public.messages
        where sender_id = new.sender_id and created_at > now() - interval '1 minute') >= 30 then
      raise exception 'Slow down: 30 messages a minute.';
    end if;
    update public.conversation_members set last_read_at = new.created_at
      where conversation_id = new.conversation_id and player_id = new.sender_id;
  end if;
  update public.conversations set last_message_at = new.created_at where id = new.conversation_id;
  return new;
end;
$$;

-- Posts into a group's chat, opening it (owner and active members) if this
-- is the first thing ever said there.
create or replace function public.post_group_event(gid uuid, body text, kind text default 'event', ref uuid default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  cid uuid;
  owner uuid;
  mid uuid;
begin
  select id into cid from public.conversations where group_id = gid;
  if cid is null then
    select created_by into owner from public.groups where id = gid;
    insert into public.conversations (kind, group_id, created_by)
      values ('group', gid, owner)
      on conflict (group_id) do update set group_id = excluded.group_id
      returning id into cid;
    insert into public.conversation_members (conversation_id, player_id)
      select cid, p from (
        select owner as p
        union
        select player_id from public.group_members where group_id = gid and status = 'active'
      ) x
      where p is not null
      on conflict do nothing;
  end if;
  insert into public.messages (conversation_id, sender_id, body, kind, ref_id)
    values (cid, null, body, kind, ref)
    returning id into mid;
  return mid;
end $$;
revoke all on function public.post_group_event(uuid, text, text, uuid) from public, anon, authenticated;

create or replace function public.pin_group_message(gid uuid, message uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.can_manage_group(gid) then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  update public.conversations c
     set pinned_message_id = message
   where c.group_id = gid
     and exists (select 1 from public.messages m where m.id = message and m.conversation_id = c.id);
  if not found then
    raise exception 'not allowed' using errcode = 'check_violation';
  end if;
end $$;

create or replace function public.unpin_group_message(gid uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.can_manage_group(gid) then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  update public.conversations set pinned_message_id = null where group_id = gid;
end $$;

-- Membership changes now also speak in the chat. Deleting the group posts
-- one closing line instead of everyone leaving.
create or replace function public.after_group_membership()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  who text;
  deleting boolean := coalesce(current_setting('km.group_deleting', true), '') = new.group_id::text;
begin
  update public.groups g
     set current_players = (
       select count(*) from public.group_members m
        where m.group_id = g.id and m.status = 'active'
     )
   where g.id = new.group_id;

  select full_name into who from public.profiles where id = new.player_id;

  if new.status = 'active' and (tg_op = 'INSERT' or old.status is distinct from 'active') then
    with withdrawn as (
      update public.group_applications a
         set status = 'withdrawn'
       where a.player_id = new.player_id and a.status = 'pending' and a.group_id <> new.group_id
      returning a.group_id
    )
    insert into public.notifications (user_id, kind, actor_id, ref_id)
      select m.player_id, 'application_withdrawn', new.player_id, w.group_id
        from withdrawn w
        join public.group_members m
          on m.group_id = w.group_id and m.role_in_group = 'captain' and m.status = 'active';

    update public.group_invites
       set status = 'declined', responded_at = now()
     where player_id = new.player_id and status = 'pending' and group_id <> new.group_id;

    if not (tg_op = 'INSERT' and new.role_in_group = 'captain') then
      perform public.post_group_event(new.group_id, who || ' joined|' || who || ' ተቀላቀሉ');
    end if;
  elsif tg_op = 'UPDATE' and old.status = 'active' and not deleting then
    if new.status = 'left' then
      perform public.post_group_event(new.group_id, who || ' left|' || who || ' ወጡ');
    elsif new.status = 'removed' then
      perform public.post_group_event(new.group_id, who || ' was removed|' || who || ' ተወግደዋል');
      insert into public.notifications (user_id, kind, actor_id, ref_id)
        values (new.player_id, 'member_removed', auth.uid(), new.group_id);
    end if;
  end if;
  return new;
end $$;

-- Booking posts the call up; cancelling, by the group or the operator, says so.
create or replace function public.post_callup()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(current_setting('km.carrying_over', true), '') <> 'on' then
    perform public.post_group_event(new.group_id, 'match|ጨዋታ', 'callup', new.id);
  end if;
  return new;
end $$;

drop trigger if exists group_matches_callup on group_matches;
create trigger group_matches_callup
  after insert on group_matches
  for each row execute function public.post_callup();

create or replace function public.post_match_cancelled()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'cancelled' and old.status = 'scheduled'
     and coalesce(current_setting('km.group_deleting', true), '') <> new.group_id::text then
    perform public.post_group_event(new.group_id, 'Match cancelled|ጨዋታው ተሰርዟል', 'event', new.id);
  end if;
  return new;
end $$;

drop trigger if exists group_matches_cancelled on group_matches;
create trigger group_matches_cancelled
  after update of status on group_matches
  for each row execute function public.post_match_cancelled();

-- Deleting cancels the group's future matches and says one goodbye.
create or replace function public.delete_group(gid uuid, confirm_title text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare g record;
begin
  select * into g from public.groups where id = gid for update;
  if not found or not (public.is_admin() or public.group_role_of(gid, auth.uid()) = 'captain')
     or public.is_banned() then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  if g.status = 'deleted' then
    raise exception 'group deleted' using errcode = 'check_violation';
  end if;
  if btrim(coalesce(confirm_title, '')) <> btrim(g.title) then
    raise exception 'title does not match' using errcode = 'check_violation';
  end if;

  perform set_config('km.group_deleting', gid::text, true);
  update public.groups
     set status = 'deleted', deleted_at = now(), deleted_by = auth.uid()
   where id = gid;
  update public.bookings b
     set status = 'cancelled'
    from public.group_matches gm
   where gm.booking_id = b.id and gm.group_id = gid and gm.status = 'scheduled'
     and b.status in ('pending', 'approved');
  update public.group_matches set status = 'cancelled' where group_id = gid and status = 'scheduled';
  update public.group_members
     set status = 'left', removed_at = now(), removed_by = auth.uid()
   where group_id = gid and status = 'active';
  update public.group_applications set status = 'expired'
   where group_id = gid and status = 'pending';
  update public.group_invites set status = 'cancelled', responded_at = now()
   where group_id = gid and status = 'pending';
  perform public.post_group_event(gid, 'This group was closed|ይህ ቡድን ተዘግቷል');
  perform set_config('km.group_deleting', '', true);
end $$;

-- --- ratings: once per teammate per played match -----------------------------
alter table ratings add column if not exists match_id uuid references group_matches(id) on delete set null;
drop index if exists ratings_unique_idx;
create unique index if not exists ratings_match_unique on ratings (match_id, rated_player_id, rated_by);

-- A saved rating keeps its author, subject, group and match; only the scores
-- change. Not valid: an old self rating stays readable, a new one is refused.
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'ratings_not_self') then
    alter table public.ratings add constraint ratings_not_self check (rated_player_id <> rated_by) not valid;
  end if;
end $$;

create or replace function public.freeze_rating_subject()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (new.rated_by, new.rated_player_id, new.group_id) is distinct from (old.rated_by, old.rated_player_id, old.group_id)
     or (old.match_id is not null and new.match_id is distinct from old.match_id)
     or (old.match_id is null and new.match_id is not null
         and coalesce(current_setting('km.carrying_over', true), '') <> 'on') then
    raise exception 'a rating keeps its player and match' using errcode = 'check_violation';
  end if;
  return new;
end $$;

drop trigger if exists ratings_freeze_subject on ratings;
create trigger ratings_freeze_subject
  before update on ratings
  for each row execute function public.freeze_rating_subject();

drop policy if exists "ratings: participant creates" on ratings;
create policy "ratings: participant creates" on ratings
  for insert with check (
    auth.uid() = rated_by
    and rated_player_id <> rated_by
    and not public.is_banned()
    and exists (
      select 1 from group_matches gm
       where gm.id = ratings.match_id
         and gm.group_id = ratings.group_id
         and gm.status = 'played'
         and exists (select 1 from match_responses r
                      where r.match_id = gm.id and r.player_id = ratings.rated_by and r.response = 'in')
         and exists (select 1 from match_responses r
                      where r.match_id = gm.id and r.player_id = ratings.rated_player_id and r.response = 'in')
    )
  );

do $$
declare f text;
begin
  foreach f in array array['pin_group_message(uuid, uuid)', 'unpin_group_message(uuid)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- --- another player's page reads matches ------------------------------------
-- Another player's page, over matches: a played match counts when they
-- answered In, a scheduled one shows while they are an active member. The
-- same rules as getPlayerStats in lib/data/player.ts.
create or replace function public.get_player_page(target uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
stable
as $$
declare
  viewer uuid;
  p public.profiles%rowtype;
  visible boolean;
  fstate text := 'none';
  fid uuid;
  matches jsonb;
  stories jsonb;
  ratings jsonb;
  played int;
  fields_visited int;
  groups_joined int;
  groups_created int;
begin
  select c.id into viewer from public.profiles c
    where c.id = auth.uid() and c.role = 'player' and c.account_status = 'active';
  if viewer is null then return null; end if;

  select * into p from public.profiles
    where id = target and role = 'player' and account_status = 'active';
  if p.id is null then return null; end if;

  select f.id,
         case when f.status = 'accepted' then 'friends'
              when f.requester_id = viewer then 'pending'
              else 'incoming' end
    into fid, fstate
    from public.friendships f
    where least(f.requester_id, f.addressee_id) = least(viewer, target)
      and greatest(f.requester_id, f.addressee_id) = greatest(viewer, target);
  fstate := coalesce(fstate, 'none');

  visible := viewer = target or not p.is_private or fstate = 'friends';

  with rows as (
    select gm.id as match_id, g.id as group_id, g.title,
           f.id as field_id, f.name as field_name, f.sub_city,
           s.date, s.start_time, s.end_time,
           m.role_in_group,
           case when gm.status = 'played' then 'attended' else 'upcoming' end as status
      from public.group_matches gm
      join public.groups g on g.id = gm.group_id
      join public.fields f on f.id = g.field_id
      join public.field_slots s on s.id = gm.slot_id
      join public.group_members m on m.group_id = g.id and m.player_id = target
     where (gm.status = 'played'
            and exists (select 1 from public.match_responses r
                         where r.match_id = gm.id and r.player_id = target and r.response = 'in'))
        or (gm.status = 'scheduled' and m.status = 'active' and g.status <> 'deleted')
  )
  select
    count(*) filter (where status = 'attended'),
    count(distinct field_id) filter (where status = 'attended'),
    coalesce(jsonb_agg(jsonb_build_object(
      'match_id', match_id, 'group_id', group_id, 'title', title,
      'field_id', field_id, 'field_name', field_name, 'sub_city', sub_city,
      'date', date, 'start', start_time, 'end', end_time,
      'status', status, 'captain', role_in_group = 'captain'
    ) order by date desc, start_time desc), '[]'::jsonb)
    into played, fields_visited, matches
    from rows;

  select count(*) into groups_joined from public.group_members
    where player_id = target and status = 'active';
  select count(*) into groups_created from public.groups where created_by = target;

  if not visible then
    matches := null;
  else
    select coalesce(jsonb_agg(jsonb_build_object(
        'id', s.id, 'user_id', s.user_id, 'image_url', s.image_url, 'caption', s.caption,
        'is_highlight', s.is_highlight, 'highlight_name', s.highlight_name,
        'created_at', s.created_at, 'expires_at', s.expires_at
      ) order by s.created_at), '[]'::jsonb)
      into stories
      from public.stories s
      where s.user_id = target and (s.is_highlight or s.expires_at > now());

    select jsonb_build_object(
        'count', count(*),
        'attendance', round(avg(attendance_score)::numeric, 2),
        'behavior', round(avg(behavior_score)::numeric, 2),
        'teamwork', round(avg(teamwork_score)::numeric, 2),
        'positive', count(*) filter (where behavior_score >= 4)
      )
      into ratings
      from public.ratings where rated_player_id = target;
  end if;

  return jsonb_build_object(
    'card', jsonb_build_object(
      'id', p.id, 'full_name', p.full_name, 'username', p.username,
      'avatar_url', p.avatar_url, 'cover_url', p.cover_url, 'bio', p.bio,
      'skill_level', p.skill_level::text, 'rating', p.rating, 'rating_count', p.rating_count,
      'reliability_score', p.reliability_score, 'created_at', p.created_at,
      'is_private', p.is_private,
      'friend_state', fstate, 'friendship_id', fid,
      'matches_played', played, 'fields_visited', fields_visited,
      'groups_joined', groups_joined, 'groups_created', groups_created
    ),
    'visible', visible,
    'stories', stories,
    'matches', matches,
    'ratings', ratings
  );
end;
$$;

-- --- carry over: the groups that existed before ------------------------------
-- Each old group keeps its one match as a group_matches row; nothing is posted
-- in any chat for it. Runs once in effect: a second run finds nothing to do.
do $$
declare
  now_addis timestamp := now() at time zone 'Africa/Addis_Ababa';
  gid uuid;
begin
  perform set_config('km.carrying_over', 'on', true);
  perform set_config('km.audit_source', 'system', true);

  -- The old createGroup let two groups share a slot. One live match per slot
  -- is allowed now, so the group holding a live booking (then the oldest)
  -- keeps it and the others carry over with no match. Only the matches made
  -- here get their members marked In, so a second run leaves later answers
  -- alone.
  with first_on_slot as (
    select distinct on (g.slot_id) g.id
      from public.groups g
     where g.slot_id is not null and g.status::text <> 'cancelled'
     order by g.slot_id,
              exists (select 1 from public.bookings b
                       where b.group_id = g.id and b.slot_id = g.slot_id
                         and b.status in ('pending', 'approved')) desc,
              g.created_at, g.id
  ),
  carried as (
    insert into public.group_matches (group_id, slot_id, booking_id, status, created_by, created_at)
    select g.id, g.slot_id,
           (select b.id from public.bookings b
             where b.group_id = g.id and b.slot_id = g.slot_id
             order by b.created_at desc limit 1),
           case
             when g.status::text = 'cancelled' then 'cancelled'
             when g.status::text = 'completed' or (s.date + s.end_time) < now_addis then 'played'
             else 'scheduled'
           end,
           g.created_by, g.created_at
      from public.groups g
      join public.field_slots s on s.id = g.slot_id
     where not exists (select 1 from public.group_matches gm where gm.group_id = g.id and gm.slot_id = g.slot_id)
       and (g.status::text = 'cancelled' or g.id in (select id from first_on_slot))
       and not (
         g.status::text <> 'cancelled'
         and exists (select 1 from public.group_matches gm where gm.slot_id = g.slot_id and gm.status <> 'cancelled')
       )
    returning id, group_id, status
  )
  insert into public.match_responses (match_id, player_id, response)
  select c.id, m.player_id, 'in'
    from carried c
    join public.group_members m on m.group_id = c.group_id and m.status = 'active'
   where c.status = 'played'
  on conflict do nothing;

  update public.ratings r
     set match_id = gm.id
    from public.group_matches gm
    join public.groups g on g.id = gm.group_id and g.slot_id = gm.slot_id
   where r.match_id is null and r.group_id = gm.group_id;

  -- A finished or cancelled group frees its members, or the one group rule
  -- would hold every player who ever played a one off match. Quietly: no
  -- dues check and no chat line.
  for gid in select id from public.groups where status::text in ('completed', 'cancelled') loop
    perform set_config('km.group_deleting', gid::text, true);
    update public.group_members set status = 'left' where group_id = gid and status = 'active';
  end loop;
  perform set_config('km.group_deleting', '', true);

  update public.groups set status = 'recruiting' where status = 'open';
  update public.groups set status = 'closed' where status::text in ('full', 'completed', 'cancelled');

  perform set_config('km.carrying_over', '', true);
  perform set_config('km.audit_source', '', true);
end $$;

-- ===========================================================================
-- Private contacts (supabase/migration-private-contacts.sql)
-- ---------------------------------------------------------------------------
-- Phone numbers live in profile_contacts, readable by the person, platform
-- admins, friends, and the owner and admins of their group; players never
-- read an operator's number. are_friends() is internal only.
-- ===========================================================================

create table if not exists profile_contacts (
  id uuid primary key references profiles(id) on delete cascade,
  phone_number text not null default '',
  updated_at timestamptz not null default now()
);

alter table profile_contacts enable row level security;
grant select, insert, update on profile_contacts to authenticated;

-- Carry the numbers over once, then drop the public column.
do $$
begin
  if exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'profiles' and column_name = 'phone_number') then
    insert into public.profile_contacts (id, phone_number)
    select id, btrim(phone_number) from public.profiles
     where coalesce(btrim(phone_number), '') <> ''
    on conflict (id) do nothing;
    alter table public.profiles drop column phone_number;
  end if;
end $$;

-- Who may read a phone number. Operators and admins are not players, so a
-- player never reaches an operator's number through the friend or group rule.
create or replace function public.can_see_phone(target uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null and (
    auth.uid() = target
    or public.is_admin()
    or (
      not public.is_banned()
      and exists (select 1 from public.profiles t where t.id = target and t.role = 'player')
      and exists (select 1 from public.profiles v where v.id = auth.uid() and v.role = 'player')
      and (
        public.are_friends(auth.uid(), target)
        or exists (
          select 1
            from public.group_members them
            join public.group_members me on me.group_id = them.group_id
           where them.player_id = target and them.status = 'active'
             and me.player_id = auth.uid() and me.status = 'active'
             and me.role_in_group in ('captain', 'admin')
        )
      )
    )
  );
$$;

revoke execute on function public.can_see_phone(uuid) from public, anon;
grant execute on function public.can_see_phone(uuid) to authenticated;

drop policy if exists "contacts: read when allowed" on profile_contacts;
create policy "contacts: read when allowed" on profile_contacts
  for select using (public.can_see_phone(id));

drop policy if exists "contacts: own or admin writes" on profile_contacts;
create policy "contacts: own or admin writes" on profile_contacts
  for insert with check (id = auth.uid() or public.is_admin());

drop policy if exists "contacts: own or admin updates" on profile_contacts;
create policy "contacts: own or admin updates" on profile_contacts
  for update using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- Only the database's own functions ask whether two people are friends.
revoke execute on function public.are_friends(uuid, uuid) from public, anon, authenticated;

drop policy if exists "friendships: admin reads" on friendships;
create policy "friendships: admin reads" on friendships
  for select using (public.is_admin());

-- ===========================================================================
-- Private profile details (supabase/migration-private-profile.sql)
-- ---------------------------------------------------------------------------
-- Account status, ban details and the username clock live in
-- profile_private, read by the person and platform admins, written by admins.
-- ===========================================================================

create table if not exists profile_private (
  id uuid primary key references profiles(id) on delete cascade,
  account_status account_status not null default 'active',
  ban_reason text,
  banned_at timestamptz,
  banned_by uuid references profiles(id) on delete set null,
  username_changed_at timestamptz
);

alter table profile_private enable row level security;
grant select, insert, update on profile_private to authenticated;

-- Carry the values over once, then drop the public columns.
do $$
begin
  if exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'profiles' and column_name = 'account_status') then
    insert into public.profile_private (id, account_status, ban_reason, banned_at, banned_by, username_changed_at)
    select id, account_status, ban_reason, banned_at, banned_by, username_changed_at from public.profiles
    on conflict (id) do nothing;
    alter table public.profiles
      drop column account_status,
      drop column ban_reason,
      drop column banned_at,
      drop column banned_by,
      drop column username_changed_at;
  end if;
end $$;

-- Every profile has its private row, made with it.
insert into profile_private (id) select id from profiles on conflict (id) do nothing;

create or replace function public.create_profile_private()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profile_private (id) values (new.id) on conflict (id) do nothing;
  return null;
end $$;

drop trigger if exists profiles_private_row on profiles;
create trigger profiles_private_row
  after insert on profiles
  for each row execute function public.create_profile_private();

drop policy if exists "private: own or admin reads" on profile_private;
create policy "private: own or admin reads" on profile_private
  for select using (id = auth.uid() or public.is_admin());

drop policy if exists "private: admin writes" on profile_private;
create policy "private: admin writes" on profile_private
  for insert with check (public.is_admin());

drop policy if exists "private: admin updates" on profile_private;
create policy "private: admin updates" on profile_private
  for update using (public.is_admin()) with check (public.is_admin());

-- --- the ban checks read the private row --------------------------------
create or replace function public.account_is_active(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select account_status = 'active' from public.profile_private where id = uid), true);
$$;

create or replace function public.is_banned()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.profile_private
    where id = auth.uid() and account_status = 'banned'
  );
$$;

create or replace function public.is_approved_operator()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and role = 'field_operator'
      and operator_status = 'approved'
  ) and public.account_is_active(auth.uid());
$$;

create or replace function public.enforce_profile_role()
returns trigger
language plpgsql set search_path = public
as $$
begin
  -- Admins and the service_role key may set any role. pg_trigger_depth() > 1
  -- means we were reached FROM another trigger (the rating roll-ups below),
  -- which is trusted server-side code - without this the roll-up's write to
  -- profiles.rating would be silently reverted by the freeze at the bottom.
  if public.is_admin() or public.is_service_role() or pg_trigger_depth() > 1 then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.role := 'player';
    new.operator_status := 'none';
    new.rating := 0;
    new.rating_count := 0;
    new.reliability_score := 100;
    return new;
  end if;

  -- UPDATE by a non-admin: privileged columns are frozen.
  new.role := old.role;
  new.operator_status := old.operator_status;
  new.operator_sub_city := old.operator_sub_city;
  new.rating := old.rating;
  new.rating_count := old.rating_count;
  new.reliability_score := old.reliability_score;
  return new;
end $$;

-- Load pg_trgm's code in this session first: the SQL editor is not a
-- superuser, and only then may it set the pg_trgm option search_players uses.
do $$ begin perform extensions.similarity('', ''); end $$;

create or replace function public.search_players(q text)
returns table (
  id uuid,
  full_name text,
  username text,
  avatar_url text,
  reliability_score int,
  rating numeric,
  skill_level text,
  friendship_id uuid,
  friend_state text
)
language sql
security definer
set search_path = ''
set pg_trgm.word_similarity_threshold = 0.45
stable
as $$
  with me as (
    select c.id from public.profiles c
    where c.id = auth.uid() and c.role = 'player' and public.account_is_active(c.id)
  ),
  term as (
    select
      lower(regexp_replace(btrim(q), '^@', '')) as text,
      left(btrim(q), 1) = '@' as handle_only
  ),
  hit as (
    select
      p.id, p.full_name, p.username, p.avatar_url, p.reliability_score, p.rating, p.skill_level::text,
      f.id as friendship_id,
      case
        when f.id is null then 'none'
        when f.status = 'accepted' then 'friends'
        when f.requester_id = me.id then 'pending'
        else 'incoming'
      end as friend_state,
      starts_with(lower(p.username), term.text)
        or (not term.handle_only and position(' ' || term.text in ' ' || lower(p.full_name)) > 0)
        as prefix,
      greatest(
        extensions.similarity(lower(p.username), term.text),
        case when term.handle_only then 0 else extensions.word_similarity(term.text, lower(p.full_name)) end
      ) as score
    from me cross join term cross join public.profiles p
    left join public.friendships f
      on least(f.requester_id, f.addressee_id) = least(me.id, p.id)
     and greatest(f.requester_id, f.addressee_id) = greatest(me.id, p.id)
    where length(term.text) >= 2
      and p.id <> me.id
      and p.role = 'player'
      and public.account_is_active(p.id)
      and (
        starts_with(lower(p.username), term.text)
        or lower(p.username) operator(extensions.%) term.text
        or (not term.handle_only and (
          position(' ' || term.text in ' ' || lower(p.full_name)) > 0
          or term.text operator(extensions.<%) lower(p.full_name)
        ))
      )
  )
  select id, full_name, username, avatar_url, reliability_score, rating, skill_level, friendship_id, friend_state
  from hit
  order by prefix desc, score desc, full_name
  limit 12;
$$;

create or replace function public.get_player_page(target uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
stable
as $$
declare
  viewer uuid;
  p public.profiles%rowtype;
  visible boolean;
  fstate text := 'none';
  fid uuid;
  matches jsonb;
  stories jsonb;
  ratings jsonb;
  played int;
  fields_visited int;
  groups_joined int;
  groups_created int;
begin
  select c.id into viewer from public.profiles c
    where c.id = auth.uid() and c.role = 'player' and public.account_is_active(c.id);
  if viewer is null then return null; end if;

  select * into p from public.profiles
    where id = target and role = 'player' and public.account_is_active(target);
  if p.id is null then return null; end if;

  select f.id,
         case when f.status = 'accepted' then 'friends'
              when f.requester_id = viewer then 'pending'
              else 'incoming' end
    into fid, fstate
    from public.friendships f
    where least(f.requester_id, f.addressee_id) = least(viewer, target)
      and greatest(f.requester_id, f.addressee_id) = greatest(viewer, target);
  fstate := coalesce(fstate, 'none');

  visible := viewer = target or not p.is_private or fstate = 'friends';

  with rows as (
    select gm.id as match_id, g.id as group_id, g.title,
           f.id as field_id, f.name as field_name, f.sub_city,
           s.date, s.start_time, s.end_time,
           m.role_in_group,
           case when gm.status = 'played' then 'attended' else 'upcoming' end as status
      from public.group_matches gm
      join public.groups g on g.id = gm.group_id
      join public.fields f on f.id = g.field_id
      join public.field_slots s on s.id = gm.slot_id
      join public.group_members m on m.group_id = g.id and m.player_id = target
     where (gm.status = 'played'
            and exists (select 1 from public.match_responses r
                         where r.match_id = gm.id and r.player_id = target and r.response = 'in'))
        or (gm.status = 'scheduled' and m.status = 'active' and g.status <> 'deleted')
  )
  select
    count(*) filter (where status = 'attended'),
    count(distinct field_id) filter (where status = 'attended'),
    coalesce(jsonb_agg(jsonb_build_object(
      'match_id', match_id, 'group_id', group_id, 'title', title,
      'field_id', field_id, 'field_name', field_name, 'sub_city', sub_city,
      'date', date, 'start', start_time, 'end', end_time,
      'status', status, 'captain', role_in_group = 'captain'
    ) order by date desc, start_time desc), '[]'::jsonb)
    into played, fields_visited, matches
    from rows;

  select count(*) into groups_joined from public.group_members
    where player_id = target and status = 'active';
  select count(*) into groups_created from public.groups where created_by = target;

  if not visible then
    matches := null;
  else
    select coalesce(jsonb_agg(jsonb_build_object(
        'id', s.id, 'user_id', s.user_id, 'image_url', s.image_url, 'caption', s.caption,
        'is_highlight', s.is_highlight, 'highlight_name', s.highlight_name,
        'created_at', s.created_at, 'expires_at', s.expires_at
      ) order by s.created_at), '[]'::jsonb)
      into stories
      from public.stories s
      where s.user_id = target and (s.is_highlight or s.expires_at > now());

    select jsonb_build_object(
        'count', count(*),
        'attendance', round(avg(attendance_score)::numeric, 2),
        'behavior', round(avg(behavior_score)::numeric, 2),
        'teamwork', round(avg(teamwork_score)::numeric, 2),
        'positive', count(*) filter (where behavior_score >= 4)
      )
      into ratings
      from public.ratings where rated_player_id = target;
  end if;

  return jsonb_build_object(
    'card', jsonb_build_object(
      'id', p.id, 'full_name', p.full_name, 'username', p.username,
      'avatar_url', p.avatar_url, 'cover_url', p.cover_url, 'bio', p.bio,
      'skill_level', p.skill_level::text, 'rating', p.rating, 'rating_count', p.rating_count,
      'reliability_score', p.reliability_score, 'created_at', p.created_at,
      'is_private', p.is_private,
      'friend_state', fstate, 'friendship_id', fid,
      'matches_played', played, 'fields_visited', fields_visited,
      'groups_joined', groups_joined, 'groups_created', groups_created
    ),
    'visible', visible,
    'stories', stories,
    'matches', matches,
    'ratings', ratings
  );
end;
$$;

create or replace function public.invite_to_group(gid uuid, player uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare inv uuid;
begin
  if not public.can_manage_group(gid)
     or (select status from public.groups where id = gid) = 'deleted' then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  if not exists (select 1 from public.profiles
                  where id = player and role = 'player' and public.account_is_active(player)) then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  if exists (select 1 from public.group_members
              where group_id = gid and player_id = player and status = 'active') then
    raise exception 'already a member' using errcode = 'check_violation';
  end if;
  if exists (select 1 from public.group_members where player_id = player and status = 'active') then
    raise exception 'already in a group' using errcode = 'check_violation';
  end if;
  if not public.is_admin() and not public.are_friends(auth.uid(), player) then
    raise exception 'not friends' using errcode = 'check_violation';
  end if;

  insert into public.group_invites (group_id, player_id, invited_by)
    values (gid, player, auth.uid())
    on conflict (group_id, player_id) do update
      set status = 'pending', invited_by = excluded.invited_by, created_at = now(), responded_at = null
    returning id into inv;

  delete from public.notifications where kind = 'group_invite' and ref_id = inv;
  insert into public.notifications (user_id, kind, actor_id, ref_id)
    values (player, 'group_invite', auth.uid(), inv);
  return inv;
end $$;

-- --- the username clock ----------------------------------------------------
-- Stamps the change time on the private row. Callable for yourself, or by an
-- admin or a trusted server connection for anyone; it only ever sets now().
create or replace function public.stamp_username_change(uid uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (uid = auth.uid() or auth.uid() is null or public.is_admin()) then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  update public.profile_private set username_changed_at = now() where id = uid;
end $$;

revoke execute on function public.stamp_username_change(uuid) from public, anon;
grant execute on function public.stamp_username_change(uuid) to authenticated;

-- SECURITY INVOKER on purpose, as for enforce_profile_role(): is_service_role()
-- must see the real caller. A person reads their own private row under RLS.
create or replace function public.enforce_username_clock()
returns trigger
language plpgsql
set search_path = public
as $$
declare last timestamptz;
begin
  -- Trusted server renames (the signup finish step picks the first handle)
  -- neither start nor check the clock.
  if new.username is not distinct from old.username or public.is_service_role() then
    return new;
  end if;
  if not public.is_admin() and old.username is not null then
    select username_changed_at into last from public.profile_private where id = new.id;
    if last is not null and last > now() - interval '15 days' then
      raise exception 'username cooldown' using errcode = 'check_violation';
    end if;
  end if;
  perform public.stamp_username_change(new.id);
  return new;
end $$;

drop trigger if exists profiles_username_clock on profiles;
create trigger profiles_username_clock
  before update of username on profiles
  for each row execute function public.enforce_username_clock();

-- ===========================================================================
-- The network page (supabase/migration-network.sql)
-- ---------------------------------------------------------------------------
-- suggest_players, network_groups, network_events and find_player_by_contact.
-- ===========================================================================

alter table profiles add column if not exists find_by_contact boolean not null default true;

-- Who looked up whom, only for the hourly cap. No policies: definer use only.
create table if not exists contact_lookups (
  caller uuid not null references profiles(id) on delete cascade,
  at timestamptz not null default now()
);
create index if not exists contact_lookups_caller_idx on contact_lookups (caller, at desc);
alter table contact_lookups enable row level security;
revoke all on contact_lookups from anon, authenticated;

create or replace function public.network_caller()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.id from public.profiles p
   where p.id = auth.uid() and p.role = 'player' and public.account_is_active(p.id);
$$;

create or replace function public.player_areas(uid uuid)
returns table (sub_city text)
language sql
stable
security definer
set search_path = ''
as $$
  select distinct f.sub_city::text
    from public.group_members m
    join public.groups g on g.id = m.group_id
    join public.fields f on f.id = g.field_id
   where m.player_id = uid and f.sub_city is not null
  union
  select distinct f.sub_city::text
    from public.bookings b
    join public.fields f on f.id = b.field_id
   where b.booked_by = uid and f.sub_city is not null;
$$;

create or replace function public.suggest_players(lim int default 12)
returns table (
  id uuid,
  full_name text,
  username text,
  avatar_url text,
  skill_level text,
  reliability_score int,
  mutual_friends int,
  played_together int,
  same_area boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with me as (select public.network_caller() as id),
  my_friends as (
    select case when f.requester_id = me.id then f.addressee_id else f.requester_id end as pid
      from public.friendships f, me
     where f.status = 'accepted' and me.id in (f.requester_id, f.addressee_id)
  ),
  linked as (
    select case when f.requester_id = me.id then f.addressee_id else f.requester_id end as pid
      from public.friendships f, me
     where me.id in (f.requester_id, f.addressee_id)
  ),
  mutual as (
    select case when f.requester_id = mf.pid then f.addressee_id else f.requester_id end as pid,
           count(*)::int as n
      from public.friendships f
      join my_friends mf on mf.pid in (f.requester_id, f.addressee_id)
     where f.status = 'accepted'
     group by 1
  ),
  together as (
    select other.player_id as pid, count(distinct mine.match_id)::int as n
      from me
      join public.match_responses mine on mine.player_id = me.id and mine.response = 'in'
      join public.group_matches gm on gm.id = mine.match_id and gm.status = 'played'
      join public.match_responses other on other.match_id = mine.match_id
       and other.player_id <> me.id and other.response = 'in'
     group by 1
  ),
  mates as (
    select other.player_id as pid, count(distinct mine.group_id)::int as n
      from me
      join public.group_members mine on mine.player_id = me.id
      join public.group_members other on other.group_id = mine.group_id and other.player_id <> me.id
     group by 1
  ),
  my_areas as (select a.sub_city from me, public.player_areas(me.id) a),
  area_players as (
    select distinct m.player_id as pid
      from public.group_members m
      join public.groups g on g.id = m.group_id
      join public.fields f on f.id = g.field_id
     where f.sub_city::text in (select sub_city from my_areas)
  ),
  scored as (
    select p.id, p.full_name, p.username, p.avatar_url, p.skill_level::text as skill_level,
           p.reliability_score::int as reliability_score,
           coalesce(mu.n, 0) as mutual_friends,
           coalesce(tg.n, 0) + coalesce(mt.n, 0) as played_together,
           (ap.pid is not null) as same_area
      from me
      join public.profiles p on p.id <> me.id and p.role = 'player'
      left join mutual mu on mu.pid = p.id
      left join together tg on tg.pid = p.id
      left join mates mt on mt.pid = p.id
      left join area_players ap on ap.pid = p.id
     where public.account_is_active(p.id)
       and p.id not in (select pid from linked)
       and (mu.n is not null or tg.n is not null or mt.n is not null or ap.pid is not null)
  )
  select id, full_name, username, avatar_url, skill_level, reliability_score,
         mutual_friends, played_together, same_area
    from scored
   order by mutual_friends * 3 + played_together * 2 + (case when same_area then 1 else 0 end) desc, full_name
   limit greatest(1, least(coalesce(lim, 12), 40));
$$;

create or replace function public.network_groups()
returns table (
  id uuid,
  title text,
  current_players int,
  max_players int,
  field_name text,
  sub_city text,
  reason text,
  friends_in int
)
language sql
stable
security definer
set search_path = ''
as $$
  with me as (select public.network_caller() as id),
  my_friends as (
    select case when f.requester_id = me.id then f.addressee_id else f.requester_id end as pid
      from public.friendships f, me
     where f.status = 'accepted' and me.id in (f.requester_id, f.addressee_id)
  ),
  mine as (
    select m.group_id, m.status from public.group_members m, me where m.player_id = me.id
  ),
  my_areas as (select a.sub_city from me, public.player_areas(me.id) a),
  friends_count as (
    select m.group_id, count(*)::int as n
      from public.group_members m join my_friends f on f.pid = m.player_id
     where m.status = 'active'
     group by 1
  ),
  tagged as (
    select g.id, g.title, g.current_players, g.max_players, f.name as field_name, f.sub_city::text as sub_city,
           case
             when exists (select 1 from mine where mine.group_id = g.id and mine.status in ('left', 'removed')) then 'previous'
             when fc.n is not null then 'friends'
             when g.status = 'recruiting' and f.sub_city::text in (select sub_city from my_areas) then 'area'
           end as reason,
           coalesce(fc.n, 0) as friends_in
      from me
      join public.groups g on g.status in ('recruiting', 'closed')
      left join public.fields f on f.id = g.field_id
      left join friends_count fc on fc.group_id = g.id
     where me.id is not null
       and not exists (select 1 from mine where mine.group_id = g.id and mine.status = 'active')
  )
  select id, title, current_players, max_players, field_name, sub_city, reason, friends_in
    from tagged
   where reason is not null
   order by case reason when 'friends' then 0 when 'area' then 1 else 2 end, friends_in desc, title
   limit 36;
$$;

create or replace function public.network_events()
returns table (
  match_id uuid,
  group_id uuid,
  group_title text,
  date date,
  start_time time,
  end_time time,
  field_name text,
  sub_city text,
  spots_left int,
  friends_in int
)
language sql
stable
security definer
set search_path = ''
as $$
  with me as (select public.network_caller() as id),
  my_friends as (
    select case when f.requester_id = me.id then f.addressee_id else f.requester_id end as pid
      from public.friendships f, me
     where f.status = 'accepted' and me.id in (f.requester_id, f.addressee_id)
  ),
  my_areas as (select a.sub_city from me, public.player_areas(me.id) a),
  friends_count as (
    select m.group_id, count(*)::int as n
      from public.group_members m join my_friends f on f.pid = m.player_id
     where m.status = 'active'
     group by 1
  )
  select gm.id, g.id, g.title, s.date, s.start_time, s.end_time, f.name, f.sub_city::text,
         (g.max_players - g.current_players)::int, coalesce(fc.n, 0)
    from me
    join public.group_matches gm on gm.status = 'scheduled'
    join public.groups g on g.id = gm.group_id and g.status = 'recruiting' and g.current_players < g.max_players
    join public.field_slots s on s.id = gm.slot_id
    join public.fields f on f.id = s.field_id
    left join friends_count fc on fc.group_id = g.id
   where me.id is not null
     and (s.date + s.start_time) > (now() at time zone 'Africa/Addis_Ababa')
     and not exists (select 1 from public.group_members m
                      where m.group_id = g.id and m.player_id = me.id and m.status = 'active')
     and (fc.n is not null or f.sub_city::text in (select sub_city from my_areas))
   order by s.date, s.start_time
   limit 24;
$$;

-- Digits only, with a leading local 0 turned into Ethiopia's 251.
create or replace function public.normalize_phone(raw text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when d like '0%' and length(d) = 10 then '251' || substr(d, 2)
    when length(d) = 9 and d ~ '^[79]' then '251' || d
    else d
  end
  from (select regexp_replace(coalesce(raw, ''), '\D', '', 'g') as d) x;
$$;

create or replace function public.find_player_by_contact(q text)
returns table (
  id uuid,
  full_name text,
  username text,
  avatar_url text,
  reliability_score int,
  rating numeric,
  skill_level text,
  friendship_id uuid,
  friend_state text
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  me uuid := public.network_caller();
  term text := btrim(coalesce(q, ''));
  phone text;
begin
  if me is null or term = '' then
    return;
  end if;
  if (select count(*) from public.contact_lookups l
       where l.caller = me and l.at > now() - interval '1 hour') >= 20 then
    raise exception 'too many lookups' using errcode = 'check_violation';
  end if;
  insert into public.contact_lookups (caller) values (me);

  if position('@' in term) = 0 then
    phone := public.normalize_phone(term);
    if length(phone) < 11 then
      return;
    end if;
  end if;

  return query
  select p.id, p.full_name, p.username, p.avatar_url, p.reliability_score::int, p.rating::numeric,
         p.skill_level::text, f.id,
         case
           when f.id is null then 'none'
           when f.status = 'accepted' then 'friends'
           when f.requester_id = me then 'pending'
           else 'incoming'
         end
    from public.profiles p
    left join public.friendships f
      on least(f.requester_id, f.addressee_id) = least(me, p.id)
     and greatest(f.requester_id, f.addressee_id) = greatest(me, p.id)
   where p.id <> me
     and p.role = 'player'
     and p.find_by_contact
     and public.account_is_active(p.id)
     and (
       (phone is not null and exists (
          select 1 from public.profile_contacts c
           where c.id = p.id and public.normalize_phone(c.phone_number) = phone))
       or (phone is null and exists (
          select 1 from auth.users u where u.id = p.id and lower(u.email) = lower(term)))
     )
   limit 1;
end $$;

do $$
declare fn text;
begin
  -- The helpers are internal: nobody asks where another player plays.
  foreach fn in array array['network_caller()', 'player_areas(uuid)'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', fn);
  end loop;
  foreach fn in array array['suggest_players(integer)', 'network_groups()', 'network_events()',
                            'find_player_by_contact(text)'] loop
    execute format('revoke execute on function public.%s from public, anon', fn);
    execute format('grant execute on function public.%s to authenticated', fn);
  end loop;
end $$;

-- ===========================================================================
-- Online payments (supabase/migration-payments.sql)
-- ---------------------------------------------------------------------------
-- payments, payment_events, payment_reconciliations and
-- operator_payout_accounts, with the functions that start and settle them.
-- ===========================================================================

-- Used only inside plpgsql bodies below, so it may be added in this same
-- transaction.
alter type payment_status add value if not exists 'refunded';

create table if not exists operator_payout_accounts (
  operator_id uuid primary key references profiles(id) on delete cascade,
  provider text not null default 'chapa' check (provider in ('chapa')),
  subaccount_id text not null,
  bank_label text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists payments (
  id uuid primary key default gen_random_uuid(),
  tx_ref text not null unique default ('km_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 20)),
  provider text not null default 'chapa' check (provider in ('chapa')),
  provider_ref text,
  -- Money history outlives the account and the booking.
  payer_id uuid references profiles(id) on delete set null,
  booking_id uuid references bookings(id) on delete set null,
  due_id uuid references group_dues(id) on delete set null,
  field_id uuid references fields(id) on delete set null,
  amount_santim bigint not null check (amount_santim > 0),
  paid_santim bigint,
  fee_santim bigint,
  currency text not null default 'ETB' check (currency = 'ETB'),
  status text not null default 'initiated'
    check (status in ('initiated', 'pending', 'succeeded', 'failed', 'expired', 'refund_pending', 'refunded')),
  method text,
  checkout_url text,
  note text not null default '',
  hold_expires_at timestamptz not null,
  paid_at timestamptz,
  refunded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (num_nonnulls(booking_id, due_id) <= 1)
);
create index if not exists payments_payer_idx on payments (payer_id);
create index if not exists payments_field_idx on payments (field_id);
create index if not exists payments_booking_idx on payments (booking_id);
create index if not exists payments_due_idx on payments (due_id);
create index if not exists payments_updated_idx on payments (updated_at desc);
create unique index if not exists payments_one_open_per_booking
  on payments (booking_id) where status in ('initiated', 'pending');
create unique index if not exists payments_one_open_per_due
  on payments (due_id) where status in ('initiated', 'pending');

-- Every gateway body as it arrived, kept for disputes.
create table if not exists payment_events (
  id bigint generated always as identity primary key,
  payment_id uuid references payments(id) on delete set null,
  provider text not null,
  tx_ref text,
  kind text not null check (kind in ('webhook', 'verify', 'refund', 'return')),
  signature_ok boolean,
  body jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists payment_events_tx_idx on payment_events (tx_ref);

create table if not exists payment_reconciliations (
  id bigint generated always as identity primary key,
  ran_at timestamptz not null default now(),
  checked integer not null,
  drifted integer not null,
  remaining integer not null,
  details jsonb not null default '[]'::jsonb
);

alter table operator_payout_accounts enable row level security;
alter table payments enable row level security;
alter table payment_events enable row level security;
alter table payment_reconciliations enable row level security;

revoke all on operator_payout_accounts, payments, payment_events, payment_reconciliations from anon, authenticated;
grant select on operator_payout_accounts, payments, payment_events, payment_reconciliations to authenticated;
grant insert, update, delete on operator_payout_accounts to authenticated;

drop policy if exists "payout: own or admin read" on operator_payout_accounts;
create policy "payout: own or admin read" on operator_payout_accounts
  for select using (operator_id = auth.uid() or public.is_admin());
drop policy if exists "payout: admin writes" on operator_payout_accounts;
create policy "payout: admin writes" on operator_payout_accounts
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "payments: payer, field operator or admin" on payments;
create policy "payments: payer, field operator or admin" on payments
  for select using (payer_id = auth.uid() or public.operates_field(field_id) or public.is_admin());

drop policy if exists "payment events: admin" on payment_events;
create policy "payment events: admin" on payment_events
  for select using (public.is_admin());

drop policy if exists "payment reconciliations: admin" on payment_reconciliations;
create policy "payment reconciliations: admin" on payment_reconciliations
  for select using (public.is_admin());

-- --- The transition table --------------------------------------------------
create or replace function public.payment_transition_ok(old_status text, new_status text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select old_status = new_status or (old_status, new_status) in (
    ('initiated', 'pending'), ('initiated', 'succeeded'), ('initiated', 'failed'), ('initiated', 'expired'),
    ('pending', 'succeeded'), ('pending', 'failed'), ('pending', 'expired'),
    ('failed', 'succeeded'),
    ('expired', 'succeeded'), ('expired', 'failed'),
    ('succeeded', 'refund_pending'),
    ('refund_pending', 'refunded')
  );
$$;

create or replace function public.enforce_payment_transition()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.status <> 'initiated' then
      raise exception 'payments start as initiated' using errcode = 'check_violation';
    end if;
    if num_nonnulls(new.booking_id, new.due_id) <> 1 then
      raise exception 'a payment pays one booking or one due' using errcode = 'check_violation';
    end if;
    return new;
  end if;
  if new.tx_ref is distinct from old.tx_ref or new.provider is distinct from old.provider
     or new.amount_santim is distinct from old.amount_santim or new.currency is distinct from old.currency
     or new.payer_id is distinct from old.payer_id or new.field_id is distinct from old.field_id
     or (new.booking_id is distinct from old.booking_id and new.booking_id is not null)
     or (new.due_id is distinct from old.due_id and new.due_id is not null)
     or new.created_at is distinct from old.created_at then
    raise exception 'payment is fixed' using errcode = 'check_violation';
  end if;
  if not public.payment_transition_ok(old.status, new.status) then
    raise exception 'illegal payment transition: % to %', old.status, new.status using errcode = 'check_violation';
  end if;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists payments_transition on payments;
create trigger payments_transition
  before insert or update on payments
  for each row execute function public.enforce_payment_transition();

-- --- Money that moved online is not undone by a flag ------------------------
-- The settling functions run as their owner, so they pass; a signed in user,
-- operator and admin alike, does not.
create or replace function public.guard_paid_online()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  if tg_table_name = 'bookings' then
    if new.payment_status is distinct from old.payment_status
       and exists (select 1 from public.payments p where p.booking_id = old.id
                    and p.status in ('succeeded', 'refund_pending', 'refunded')) then
      raise exception 'paid online' using errcode = 'check_violation';
    end if;
  elsif new.status is distinct from old.status
       and exists (select 1 from public.payments p where p.due_id = old.id
                    and p.status in ('succeeded', 'refund_pending', 'refunded')) then
    raise exception 'paid online' using errcode = 'check_violation';
  end if;
  return new;
end $$;

drop trigger if exists bookings_paid_online on bookings;
create trigger bookings_paid_online
  before update of payment_status on bookings
  for each row execute function public.guard_paid_online();
drop trigger if exists group_dues_paid_online on group_dues;
create trigger group_dues_paid_online
  before update of status on group_dues
  for each row execute function public.guard_paid_online();

-- A cancelled booking that was paid online is owed a refund, whoever
-- cancelled it.
create or replace function public.refund_on_cancel()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'cancelled' and old.status is distinct from 'cancelled' then
    update public.payments set status = 'refund_pending', note = 'Booking cancelled'
     where booking_id = new.id and status = 'succeeded';
  end if;
  return new;
end $$;

drop trigger if exists bookings_refund_on_cancel on bookings;
create trigger bookings_refund_on_cancel
  after update of status on bookings
  for each row execute function public.refund_on_cancel();

-- --- The player's side -----------------------------------------------------
create or replace function public.start_slot_payment(slot uuid)
returns table (payment_id uuid, tx_ref text, amount_santim bigint, checkout_url text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  s record;
  b uuid;
begin
  if me is null or public.current_user_role() <> 'player' or public.is_banned() then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;

  -- Asking again for a slot the player is already paying for returns that attempt.
  return query
    select p.id, p.tx_ref, p.amount_santim, p.checkout_url
      from public.payments p join public.bookings bk on bk.id = p.booking_id
     where bk.slot_id = slot and bk.booked_by = me and bk.status = 'pending'
       and p.status in ('initiated', 'pending') and p.hold_expires_at > now();
  if found then return; end if;

  select fs.*, f.status as field_status, f.operator_id into s
    from public.field_slots fs join public.fields f on f.id = fs.field_id
   where fs.id = slot for update of fs;
  if not found or s.status <> 'available' or s.field_status::text <> 'available' then
    raise exception 'slot not available' using errcode = 'check_violation';
  end if;
  if public.slot_started(slot) then
    raise exception 'slot in the past' using errcode = 'check_violation';
  end if;
  if s.price <= 0 then
    raise exception 'nothing to pay' using errcode = 'check_violation';
  end if;
  if not exists (select 1 from public.operator_payout_accounts a where a.operator_id = s.operator_id and a.active) then
    raise exception 'online payment unavailable' using errcode = 'check_violation';
  end if;

  begin
    insert into public.bookings (field_id, slot_id, booked_by, status, payment_status)
      values (s.field_id, slot, me, 'pending', 'unpaid')
      returning id into b;
  exception when unique_violation then
    raise exception 'slot not available' using errcode = 'check_violation';
  end;

  return query
    insert into public.payments (payer_id, booking_id, field_id, amount_santim, hold_expires_at)
      values (me, b, s.field_id, round(s.price * 100)::bigint, now() + interval '15 minutes')
      returning id, payments.tx_ref, payments.amount_santim, payments.checkout_url;
end $$;

create or replace function public.start_due_payment(due uuid)
returns table (payment_id uuid, tx_ref text, amount_santim bigint, checkout_url text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  d record;
begin
  select gd.*, f.operator_id into d
    from public.group_dues gd join public.fields f on f.id = gd.field_id
   where gd.id = due for update of gd;
  if me is null or not found or d.player_id <> me or public.is_banned() then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  if d.status <> 'unpaid' or d.amount <= 0 then
    raise exception 'nothing to pay' using errcode = 'check_violation';
  end if;

  return query
    select p.id, p.tx_ref, p.amount_santim, p.checkout_url
      from public.payments p
     where p.due_id = due and p.status in ('initiated', 'pending') and p.hold_expires_at > now();
  if found then return; end if;

  if not exists (select 1 from public.operator_payout_accounts a where a.operator_id = d.operator_id and a.active) then
    raise exception 'online payment unavailable' using errcode = 'check_violation';
  end if;
  -- An attempt left open past its hold gives way to a new one.
  update public.payments set status = 'expired'
   where due_id = due and status in ('initiated', 'pending');

  return query
    insert into public.payments (payer_id, due_id, field_id, amount_santim, hold_expires_at)
      values (me, due, d.field_id, round(d.amount * 100)::bigint, now() + interval '15 minutes')
      returning id, payments.tx_ref, payments.amount_santim, payments.checkout_url;
end $$;

-- Whether a field's page offers Pay and book. The payout account itself
-- stays private to its operator and admins.
create or replace function public.takes_online_payment(fid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.fields f
      join public.operator_payout_accounts a on a.operator_id = f.operator_id and a.active
     where f.id = fid
  );
$$;

-- --- The server's side (service role only) ---------------------------------
-- An unpaid hold lets its slot go.
create or replace function public.release_payment_hold(p_booking uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.bookings set status = 'cancelled'
   where id = p_booking and status = 'pending' and payment_status = 'unpaid';
end $$;

create or replace function public.payment_opened(p_tx_ref text, p_checkout_url text, p_provider_ref text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.payments
     set status = 'pending', checkout_url = p_checkout_url,
         provider_ref = coalesce(p_provider_ref, provider_ref)
   where tx_ref = p_tx_ref and status = 'initiated';
end $$;

-- Applies the gateway's own answer (from its verify call, never from a
-- webhook body). Returns 'refund' when money is owed back.
create or replace function public.settle_payment(
  p_tx_ref text, p_result text, p_paid_santim bigint, p_currency text,
  p_provider_ref text, p_method text, p_fee_santim bigint)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.payments;
begin
  select * into p from public.payments where tx_ref = p_tx_ref for update;
  if not found then
    raise exception 'unknown payment' using errcode = 'no_data_found';
  end if;

  if p_result = 'pending' then
    update public.payments set status = 'pending' where id = p.id and status = 'initiated';
    return 'none';
  end if;

  if p_result in ('failed', 'expired') then
    if p.status in ('initiated', 'pending') or (p.status = 'expired' and p_result = 'failed') then
      update public.payments set status = p_result where id = p.id;
      perform public.release_payment_hold(p.booking_id);
    end if;
    return 'none';
  end if;

  if p_result <> 'success' then
    raise exception 'unknown result %', p_result using errcode = 'check_violation';
  end if;
  if p.status = 'refund_pending' then
    return 'refund';
  end if;
  if p.status in ('succeeded', 'refunded') then
    return 'none';
  end if;

  update public.payments
     set status = 'succeeded', paid_santim = p_paid_santim, fee_santim = p_fee_santim,
         method = p_method, provider_ref = coalesce(p_provider_ref, provider_ref), paid_at = now()
   where id = p.id;

  if p_paid_santim is distinct from p.amount_santim or upper(coalesce(p_currency, '')) <> 'ETB' then
    update public.payments
       set status = 'refund_pending',
           note = format('Paid %s %s, expected %s ETB', coalesce(p_paid_santim::numeric / 100, 0), coalesce(p_currency, '?'), p.amount_santim::numeric / 100)
     where id = p.id;
    return 'refund';
  end if;

  if p.booking_id is not null then
    update public.bookings set payment_status = 'paid'
     where id = p.booking_id and status in ('pending', 'approved');
    if not found then
      update public.payments set status = 'refund_pending', note = 'Booking no longer live' where id = p.id;
      return 'refund';
    end if;
  elsif p.due_id is not null then
    update public.group_dues
       set status = 'paid', marked_by = p.payer_id, marked_at = now(), note = 'Paid online'
     where id = p.due_id and status = 'unpaid';
    if not found then
      update public.payments set status = 'refund_pending', note = 'Due already settled' where id = p.id;
      return 'refund';
    end if;
  else
    update public.payments set status = 'refund_pending', note = 'Nothing left to pay for' where id = p.id;
    return 'refund';
  end if;
  return 'none';
end $$;

create or replace function public.refund_settled(p_tx_ref text, p_ok boolean, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare p public.payments;
begin
  select * into p from public.payments where tx_ref = p_tx_ref for update;
  if not found or p.status <> 'refund_pending' then
    return;
  end if;
  if not p_ok then
    update public.payments set note = coalesce(p_note, note) where id = p.id;
    return;
  end if;
  update public.payments set status = 'refunded', refunded_at = now(), note = coalesce(p_note, note) where id = p.id;
  update public.bookings set payment_status = 'refunded'
   where id = p.booking_id and payment_status = 'paid';
end $$;

-- The backstop when nothing asked the gateway: an attempt still open 45
-- minutes past its hold is given up and its slot let go.
create or replace function public.expire_stale_payments()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  p record;
  n integer := 0;
begin
  for p in
    select id, booking_id from public.payments
     where status in ('initiated', 'pending') and hold_expires_at < now() - interval '45 minutes'
     for update skip locked
  loop
    update public.payments set status = 'expired' where id = p.id;
    perform public.release_payment_hold(p.booking_id);
    n := n + 1;
  end loop;
  return n;
end $$;

create or replace function public.log_payment_event(
  p_provider text, p_tx_ref text, p_kind text, p_signature_ok boolean, p_body jsonb)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.payment_events (payment_id, provider, tx_ref, kind, signature_ok, body)
    select (select id from public.payments where tx_ref = p_tx_ref), p_provider, p_tx_ref, p_kind, p_signature_ok, coalesce(p_body, '{}'::jsonb);
$$;

create or replace function public.record_reconciliation(
  p_checked integer, p_drifted integer, p_remaining integer, p_details jsonb)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.payment_reconciliations (checked, drifted, remaining, details)
    values (p_checked, p_drifted, p_remaining, coalesce(p_details, '[]'::jsonb));
$$;

do $$
declare fn text;
begin
  foreach fn in array array['start_slot_payment(uuid)', 'start_due_payment(uuid)', 'takes_online_payment(uuid)'] loop
    execute format('revoke execute on function public.%s from public, anon', fn);
    execute format('grant execute on function public.%s to authenticated', fn);
  end loop;
  foreach fn in array array['release_payment_hold(uuid)', 'payment_opened(text, text, text)',
                            'settle_payment(text, text, bigint, text, text, text, bigint)',
                            'refund_settled(text, boolean, text)', 'expire_stale_payments()',
                            'log_payment_event(text, text, text, boolean, jsonb)',
                            'record_reconciliation(integer, integer, integer, jsonb)'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', fn);
    execute format('grant execute on function public.%s to service_role', fn);
  end loop;
end $$;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    if exists (select 1 from cron.job where jobname = 'expire-stale-payments') then
      perform cron.unschedule('expire-stale-payments');
    end if;
    perform cron.schedule('expire-stale-payments', '*/15 * * * *', 'select public.expire_stale_payments()');
  end if;
end $$;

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

-- ---------------------------------------------------------------------------
-- Booking from the phone app (supabase/migration-mobile-booking.sql)
-- ---------------------------------------------------------------------------
create or replace function public.book_slot(slot uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  s record;
  b uuid;
begin
  if me is null or public.current_user_role() <> 'player' or public.is_banned() then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;

  select fs.*, f.status as field_status into s
    from public.field_slots fs join public.fields f on f.id = fs.field_id
   where fs.id = slot for update of fs;
  if not found or s.status <> 'available' then
    raise exception 'slot not available' using errcode = 'check_violation';
  end if;
  if s.field_status::text <> 'available' then
    raise exception 'field not open' using errcode = 'check_violation';
  end if;
  if public.slot_started(slot) then
    raise exception 'slot in the past' using errcode = 'check_violation';
  end if;

  begin
    insert into public.bookings (field_id, slot_id, booked_by, status, payment_status)
      values (s.field_id, slot, me, 'pending', 'unpaid')
      returning id into b;
  exception when unique_violation then
    raise exception 'slot not available' using errcode = 'check_violation';
  end;
  return b;
end $$;

create or replace function public.cancel_my_booking(booking uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  bk record;
begin
  if me is null then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;

  select * into bk from public.bookings where id = booking for update;
  if not found or bk.booked_by <> me then
    raise exception 'not your booking' using errcode = 'insufficient_privilege';
  end if;
  if bk.status <> 'pending' or bk.payment_status <> 'unpaid' or bk.group_id is not null then
    raise exception 'only a pending request can be withdrawn' using errcode = 'check_violation';
  end if;
  if exists (select 1 from public.payments p
              where p.booking_id = booking and p.status in ('initiated', 'pending')) then
    raise exception 'only a pending request can be withdrawn: a payment is in progress' using errcode = 'check_violation';
  end if;

  update public.bookings set status = 'cancelled' where id = booking;
end $$;

revoke all on function public.book_slot(uuid) from public, anon;
revoke all on function public.cancel_my_booking(uuid) from public, anon;
grant execute on function public.book_slot(uuid) to authenticated;
grant execute on function public.cancel_my_booking(uuid) to authenticated;

drop policy if exists "bookings: player books alone" on public.bookings;
create policy "bookings: player books alone" on public.bookings
  for insert with check (
    auth.uid() = booked_by
    and group_id is null
    and public.current_user_role() = 'player'
    and not public.is_banned()
    and exists (
      select 1 from public.field_slots s
        join public.fields f on f.id = s.field_id
      where s.id = bookings.slot_id and s.field_id = bookings.field_id
        and s.status = 'available' and f.status = 'available'
    )
  );

-- ---------------------------------------------------------------------------
-- Operator booking steps and reliability (supabase/migration-operator-bookings.sql)
-- ---------------------------------------------------------------------------
alter type public.booking_status add value if not exists 'no_show';

create or replace function public.bookings_transition()
returns trigger
language plpgsql
as $$
begin
  if new.status = old.status then
    return new;
  end if;
  -- Database functions run as their owner and keep their own rules.
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  if (old.status::text, new.status::text) in (
    ('pending', 'approved'), ('pending', 'cancelled'),
    ('approved', 'completed'), ('approved', 'no_show'), ('approved', 'cancelled')
  ) then
    return new;
  end if;
  raise exception 'booking cannot go from % to %', old.status, new.status using errcode = 'check_violation';
end $$;

drop trigger if exists bookings_transition on public.bookings;
create trigger bookings_transition
  before update of status on public.bookings
  for each row execute function public.bookings_transition();

create or replace function public.set_booking_status(booking uuid, next text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  bk record;
  admin boolean := public.is_admin();
  started boolean;
begin
  if auth.uid() is null or public.is_banned() then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;

  select * into bk from public.bookings where id = booking for update;
  if not found then
    raise exception 'booking not found' using errcode = 'no_data_found';
  end if;
  if not admin and not (public.current_user_role() = 'field_operator' and public.operates_field(bk.field_id)) then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;

  if bk.status::text = next then
    return;
  end if;
  if not (
    (bk.status::text, next) in (
      ('pending', 'approved'), ('pending', 'cancelled'),
      ('approved', 'completed'), ('approved', 'no_show'), ('approved', 'cancelled'))
    or (admin and (bk.status::text, next) in (('no_show', 'completed'), ('completed', 'no_show')))
  ) then
    raise exception 'booking cannot go from % to %', bk.status, next using errcode = 'check_violation';
  end if;

  started := bk.slot_id is not null and coalesce(public.slot_started(bk.slot_id), false);
  if next in ('completed', 'no_show') and not started then
    raise exception 'match not started' using errcode = 'check_violation';
  end if;
  if next = 'approved' and started then
    raise exception 'slot in the past' using errcode = 'check_violation';
  end if;

  update public.bookings set status = next::public.booking_status where id = booking;

  if bk.slot_id is not null then
    if next = 'approved' then
      update public.field_slots set status = 'booked' where id = bk.slot_id;
    elsif next = 'cancelled' and not started then
      update public.field_slots set status = 'available' where id = bk.slot_id and status = 'booked';
    end if;
  end if;
end $$;

revoke all on function public.set_booking_status(uuid, text) from public, anon;
grant execute on function public.set_booking_status(uuid, text) to authenticated;

create or replace function public.bookings_reliability()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  done int;
  missed int;
begin
  if new.group_id is not null or new.status = old.status
     or not (new.status::text in ('completed', 'no_show') or old.status::text in ('completed', 'no_show')) then
    return null;
  end if;
  select count(*) filter (where status::text = 'completed'), count(*) filter (where status::text = 'no_show')
    into done, missed
    from public.bookings
   where booked_by = new.booked_by and group_id is null;
  update public.profiles
     set reliability_score = case when done + missed = 0 then 100 else round(100.0 * done / (done + missed)) end
   where id = new.booked_by;
  return null;
end $$;

revoke all on function public.bookings_reliability() from public, anon, authenticated;

drop trigger if exists bookings_reliability on public.bookings;
create trigger bookings_reliability
  after update of status on public.bookings
  for each row execute function public.bookings_reliability();

-- Online payments through Payo (supabase/migration-payments-payo-1.sql and -2.sql)
-- ---------------------------------------------------------------------------
-- ===========================================================================
-- Payments for Payo, file 1 of 2: the new booking state only.
--
-- A booking a player is paying for online is 'held': it keeps the slot for
-- the length of the checkout but is not yet a request the operator answers.
-- The SQL editor runs a script as one transaction, and a new enum value
-- cannot be used in the transaction that adds it, so this runs first and
-- supabase/migration-payments-payo-2.sql after it. Idempotent.
-- ===========================================================================

alter type booking_status add value if not exists 'held';

-- ===========================================================================
-- Payments for Payo, file 2 of 2. Run supabase/migration-payments-payo-1.sql
-- first.
--
-- A payment is now one obligation (a booking or a monthly due) and each
-- provider checkout is an attempt under it, so a player who retries still has
-- one payment. Statuses are the app's own (created, pending, under_review,
-- paid, failed, expired, cancelled, refunded, partially_refunded); each
-- provider adapter maps its states onto them. Payo sends money to one
-- merchant account and has no refund API, so refunds are recorded by an admin
-- in payment_refunds, and a field takes online payment when its operator has
-- agreed how they are paid out (operator_payout_accounts, provider payo or
-- chapa).
--
-- A slot being paid for is held: its booking is 'held' and the slot reads
-- booked, so nobody else sees it open and the operator cannot approve it. A
-- receipt waiting for Payo's human review keeps the hold for up to 24 hours.
--
-- Signed in users (operators and admins included) cannot change a booking's
-- or a due's payment state while a payment is open, nor once money arrived
-- online, nor set a booking refunded; only the functions below do that.
-- Idempotent: safe to run again.
-- ===========================================================================

do $$
begin
  if not exists (select 1 from pg_enum e join pg_type t on t.oid = e.enumtypid
                  where t.typname = 'booking_status' and e.enumlabel = 'held') then
    raise exception 'run supabase/migration-payments-payo-1.sql first';
  end if;
  -- bookings_transition is what keeps a held booking from being approved.
  if to_regprocedure('public.bookings_transition()') is null then
    raise exception 'run supabase/migration-operator-bookings.sql first';
  end if;
end $$;

-- --- The old one row per attempt table goes, while it is still empty -------
do $$
begin
  if exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'payments' and column_name = 'tx_ref') then
    if exists (select 1 from public.payments) then
      raise exception 'payments still holds rows in the old shape; move them by hand before running this file';
    end if;
    drop table public.payments cascade;
  end if;
end $$;

drop function if exists public.start_slot_payment(uuid);
drop function if exists public.start_due_payment(uuid);
drop function if exists public.payment_opened(text, text, text);
drop function if exists public.settle_payment(text, text, bigint, text, text, text, bigint);
drop function if exists public.refund_settled(text, boolean, text);
drop function if exists public.log_payment_event(text, text, text, boolean, jsonb);

-- --- Tables ------------------------------------------------------------------
create table if not exists payments (
  id uuid primary key default gen_random_uuid(),
  -- Money history outlives the account, the booking and the due.
  payer_id uuid references profiles(id) on delete set null,
  booking_id uuid references bookings(id) on delete set null,
  due_id uuid references group_dues(id) on delete set null,
  field_id uuid references fields(id) on delete set null,
  amount_santim bigint not null check (amount_santim > 0),
  currency text not null default 'ETB' check (currency = 'ETB'),
  status text not null default 'created' check (status in
    ('created', 'pending', 'under_review', 'paid', 'failed', 'expired', 'cancelled', 'refunded', 'partially_refunded')),
  description text not null default '',
  paid_santim bigint,
  method text,
  -- True once this payment marked its booking or due paid.
  applied boolean not null default false,
  -- Money owed back to the payer (cancelled after paying, wrong amount, paid
  -- twice, paid after the hold ended). Refunds recorded against it are in
  -- payment_refunds.
  refund_due_santim bigint not null default 0 check (refund_due_santim >= 0),
  failure_reason text,
  metadata jsonb not null default '{}'::jsonb,
  expires_at timestamptz not null,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (num_nonnulls(booking_id, due_id) <= 1)
);
create index if not exists payments_payer_idx on payments (payer_id);
create index if not exists payments_field_idx on payments (field_id);
create index if not exists payments_booking_idx on payments (booking_id);
create index if not exists payments_due_idx on payments (due_id);
create index if not exists payments_updated_idx on payments (updated_at desc);
create index if not exists payments_open_expiry_idx on payments (expires_at)
  where status in ('created', 'pending', 'under_review');
create unique index if not exists payments_one_open_per_booking
  on payments (booking_id) where status in ('created', 'pending', 'under_review');
create unique index if not exists payments_one_open_per_due
  on payments (due_id) where status in ('created', 'pending', 'under_review');

create table if not exists payment_attempts (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references payments(id) on delete cascade,
  provider text not null check (provider in ('payo', 'chapa')),
  -- Kuas Meda's own reference, sent to the provider (Chapa's tx_ref).
  reference text not null unique default ('km_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 20)),
  provider_order_id text,
  status text not null default 'created' check (status in
    ('created', 'pending', 'under_review', 'paid', 'failed', 'expired', 'cancelled')),
  checkout_url text,
  expires_at timestamptz,
  raw_response jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider, provider_order_id)
);
create index if not exists payment_attempts_payment_idx on payment_attempts (payment_id);
create unique index if not exists payment_attempts_one_open
  on payment_attempts (payment_id) where status in ('created', 'pending', 'under_review');

create table if not exists payment_refunds (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references payments(id) on delete restrict,
  amount_santim bigint not null check (amount_santim > 0),
  reason text not null check (length(btrim(reason)) >= 3),
  -- The bank transfer's own reference, so the payer can find it.
  reference text not null default '',
  recorded_by uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists payment_refunds_payment_idx on payment_refunds (payment_id);

-- payment_events keeps every verified provider body; a retried webhook finds
-- its first copy through dedupe_key and is processed once.
do $$
begin
  if exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'payment_events' and column_name = 'tx_ref') then
    alter table public.payment_events rename column tx_ref to reference;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'payment_events_payment_id_fkey') then
    alter table public.payment_events
      add constraint payment_events_payment_id_fkey foreign key (payment_id) references public.payments(id) on delete set null;
  end if;
end $$;
alter table payment_events add column if not exists attempt_id uuid references payment_attempts(id) on delete set null;
alter table payment_events add column if not exists provider_event_id text;
alter table payment_events add column if not exists provider_order_id text;
alter table payment_events add column if not exists dedupe_key text;
alter table payment_events add column if not exists processed_at timestamptz;
alter table payment_events add column if not exists processing_error text;
create unique index if not exists payment_events_dedupe on payment_events (provider, dedupe_key)
  where dedupe_key is not null;
create index if not exists payment_events_order_idx on payment_events (provider, provider_order_id);

-- A payout account now says how an operator is paid out: through a Chapa
-- subaccount at payment time, or by Kuas Meda from the Payo merchant account.
alter table operator_payout_accounts alter column subaccount_id drop not null;
alter table operator_payout_accounts alter column provider set default 'payo';
alter table operator_payout_accounts drop constraint if exists operator_payout_accounts_provider_check;
alter table operator_payout_accounts add constraint operator_payout_accounts_provider_check
  check (provider in ('payo', 'chapa'));
alter table operator_payout_accounts drop constraint if exists operator_payout_accounts_chapa_subaccount;
alter table operator_payout_accounts add constraint operator_payout_accounts_chapa_subaccount
  check (provider <> 'chapa' or subaccount_id is not null);

-- A held booking keeps its slot like a request does.
drop index if exists bookings_one_live_per_slot;
create unique index bookings_one_live_per_slot
  on bookings (slot_id) where status in ('held', 'pending', 'approved');

-- --- Access ------------------------------------------------------------------
alter table payments enable row level security;
alter table payment_attempts enable row level security;
alter table payment_refunds enable row level security;

revoke all on payments, payment_attempts, payment_refunds from anon, authenticated;
grant select on payments, payment_attempts, payment_refunds to authenticated;

drop policy if exists "payments: payer, field operator or admin" on payments;
create policy "payments: payer, field operator or admin" on payments
  for select using (payer_id = auth.uid() or public.operates_field(field_id) or public.is_admin());

-- Checkout links and provider bodies stay with the payer and admins.
drop policy if exists "payment attempts: payer or admin" on payment_attempts;
create policy "payment attempts: payer or admin" on payment_attempts
  for select using (
    public.is_admin()
    or exists (select 1 from public.payments p where p.id = payment_attempts.payment_id and p.payer_id = auth.uid())
  );

drop policy if exists "payment refunds: payer, field operator or admin" on payment_refunds;
create policy "payment refunds: payer, field operator or admin" on payment_refunds
  for select using (
    public.is_admin()
    or exists (select 1 from public.payments p where p.id = payment_refunds.payment_id
                and (p.payer_id = auth.uid() or public.operates_field(p.field_id)))
  );

-- --- Transitions -------------------------------------------------------------
create or replace function public.payment_transition_ok(old_status text, new_status text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select old_status = new_status or (old_status, new_status) in (
    ('created', 'pending'), ('created', 'under_review'), ('created', 'paid'),
    ('created', 'failed'), ('created', 'expired'), ('created', 'cancelled'),
    ('pending', 'under_review'), ('pending', 'paid'), ('pending', 'failed'),
    ('pending', 'expired'), ('pending', 'cancelled'),
    ('under_review', 'paid'), ('under_review', 'failed'), ('under_review', 'expired'),
    -- Money can still arrive after we gave up; it is then owed back.
    ('failed', 'paid'), ('expired', 'paid'), ('expired', 'failed'), ('cancelled', 'paid'),
    ('paid', 'partially_refunded'), ('paid', 'refunded'), ('partially_refunded', 'refunded')
  );
$$;

create or replace function public.enforce_payment_transition()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.status <> 'created' then
      raise exception 'payments start as created' using errcode = 'check_violation';
    end if;
    if num_nonnulls(new.booking_id, new.due_id) <> 1 then
      raise exception 'a payment pays one booking or one due' using errcode = 'check_violation';
    end if;
    return new;
  end if;
  if new.amount_santim is distinct from old.amount_santim or new.currency is distinct from old.currency
     or new.payer_id is distinct from old.payer_id or new.field_id is distinct from old.field_id
     or (new.booking_id is distinct from old.booking_id and new.booking_id is not null)
     or (new.due_id is distinct from old.due_id and new.due_id is not null)
     or new.created_at is distinct from old.created_at then
    raise exception 'payment is fixed' using errcode = 'check_violation';
  end if;
  if not public.payment_transition_ok(old.status, new.status) then
    raise exception 'illegal payment transition: % to %', old.status, new.status using errcode = 'check_violation';
  end if;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists payments_transition on payments;
create trigger payments_transition
  before insert or update on payments
  for each row execute function public.enforce_payment_transition();

create or replace function public.enforce_attempt_transition()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.status <> 'created' then
      raise exception 'attempts start as created' using errcode = 'check_violation';
    end if;
    return new;
  end if;
  if new.payment_id is distinct from old.payment_id or new.provider is distinct from old.provider
     or new.reference is distinct from old.reference or new.created_at is distinct from old.created_at
     or (old.provider_order_id is not null and new.provider_order_id is distinct from old.provider_order_id) then
    raise exception 'attempt is fixed' using errcode = 'check_violation';
  end if;
  if not (public.payment_transition_ok(old.status, new.status) or (old.status, new.status) = ('expired', 'under_review')) then
    raise exception 'illegal attempt transition: % to %', old.status, new.status using errcode = 'check_violation';
  end if;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists payment_attempts_transition on payment_attempts;
create trigger payment_attempts_transition
  before insert or update on payment_attempts
  for each row execute function public.enforce_attempt_transition();

-- --- What a signed in user may change on a booking or a due ------------------
-- The functions in this file run as their owner and pass; a signed in user,
-- operator and admin alike, goes through these checks.
create or replace function public.guard_paid_online()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  if tg_table_name = 'bookings' then
    if new.field_id is distinct from old.field_id or new.slot_id is distinct from old.slot_id
       or new.booked_by is distinct from old.booked_by or new.group_id is distinct from old.group_id
       or new.created_at is distinct from old.created_at then
      raise exception 'booking is fixed' using errcode = 'check_violation';
    end if;
    -- Status steps, held included, are bookings_transition's
    -- (supabase/migration-operator-bookings.sql).
    if new.payment_status is distinct from old.payment_status then
      if new.payment_status = 'refunded' then
        raise exception 'refunds are recorded' using errcode = 'check_violation';
      end if;
      if exists (select 1 from public.payments p where p.booking_id = old.id
                  and (p.status in ('created', 'pending', 'under_review')
                       or (p.applied and p.status in ('paid', 'partially_refunded')))) then
        raise exception 'paid online' using errcode = 'check_violation';
      end if;
    end if;
  elsif (new.status is distinct from old.status or new.amount is distinct from old.amount)
        and exists (select 1 from public.payments p where p.due_id = old.id
                     and (p.status in ('created', 'pending', 'under_review')
                          or (p.applied and p.status in ('paid', 'partially_refunded')))) then
    raise exception 'paid online' using errcode = 'check_violation';
  end if;
  return new;
end $$;

drop trigger if exists bookings_paid_online on bookings;
create trigger bookings_paid_online
  before update on bookings
  for each row execute function public.guard_paid_online();

-- A booking a signed in user writes starts as an unpaid request; only the
-- field's operator may enter one already approved. Holds and payments come
-- from the functions below.
create or replace function public.guard_new_booking()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  if new.status = 'held' or new.payment_status not in ('unpaid')
     or (new.status <> 'pending' and not (new.status = 'approved' and public.operates_field(new.field_id))) then
    raise exception 'a new booking starts as an unpaid request' using errcode = 'check_violation';
  end if;
  return new;
end $$;

drop trigger if exists bookings_new_guard on bookings;
create trigger bookings_new_guard
  before insert on bookings
  for each row execute function public.guard_new_booking();
drop trigger if exists group_dues_paid_online on group_dues;
create trigger group_dues_paid_online
  before update of status, amount on group_dues
  for each row execute function public.guard_paid_online();

-- A cancelled booking that was paid online is owed its money back, whoever
-- cancelled it.
create or replace function public.refund_on_cancel()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'cancelled' and old.status is distinct from 'cancelled' then
    update public.payments
       set refund_due_santim = paid_santim, failure_reason = 'Booking cancelled'
     where booking_id = new.id and applied and status = 'paid' and refund_due_santim = 0;
  end if;
  return new;
end $$;

drop trigger if exists bookings_refund_on_cancel on bookings;
create trigger bookings_refund_on_cancel
  after update of status on bookings
  for each row execute function public.refund_on_cancel();

-- --- The player's side ---------------------------------------------------------
-- Holds the slot with a 'held' booking for 15 minutes (Payo's link lasts
-- about 10) and opens the payment. Asking again returns the open payment.
create or replace function public.start_slot_payment(slot uuid)
returns table (payment_id uuid, amount_santim bigint, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  s record;
  b uuid;
begin
  if me is null or public.current_user_role() <> 'player' or public.is_banned() then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;

  return query
    select p.id, p.amount_santim, p.expires_at
      from public.payments p join public.bookings bk on bk.id = p.booking_id
     where bk.slot_id = slot and bk.booked_by = me and bk.status = 'held'
       and p.status in ('created', 'pending', 'under_review') and p.expires_at > now();
  if found then return; end if;

  select fs.*, f.status as field_status, f.operator_id, f.name as field_name into s
    from public.field_slots fs join public.fields f on f.id = fs.field_id
   where fs.id = slot for update of fs;
  if not found or s.status <> 'available' or s.field_status::text <> 'available' then
    raise exception 'slot not available' using errcode = 'check_violation';
  end if;
  if public.slot_started(slot) then
    raise exception 'slot in the past' using errcode = 'check_violation';
  end if;
  if s.price <= 0 then
    raise exception 'nothing to pay' using errcode = 'check_violation';
  end if;
  if not exists (select 1 from public.operator_payout_accounts a where a.operator_id = s.operator_id and a.active) then
    raise exception 'online payment unavailable' using errcode = 'check_violation';
  end if;

  begin
    insert into public.bookings (field_id, slot_id, booked_by, status, payment_status)
      values (s.field_id, slot, me, 'held', 'unpaid')
      returning id into b;
  exception when unique_violation then
    raise exception 'slot not available' using errcode = 'check_violation';
  end;
  update public.field_slots set status = 'booked' where id = slot;

  return query
    insert into public.payments (payer_id, booking_id, field_id, amount_santim, description, expires_at)
      values (me, b, s.field_id, round(s.price * 100)::bigint,
              format('%s, %s %s', s.field_name, to_char(s.date, 'Dy DD Mon'), to_char(s.start_time, 'HH24:MI')),
              now() + interval '15 minutes')
      returning payments.id, payments.amount_santim, payments.expires_at;
end $$;

create or replace function public.start_due_payment(due uuid)
returns table (payment_id uuid, amount_santim bigint, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  d record;
begin
  select gd.*, f.operator_id, g.title as group_title into d
    from public.group_dues gd
    join public.fields f on f.id = gd.field_id
    left join public.groups g on g.id = gd.group_id
   where gd.id = due for update of gd;
  if me is null or not found or d.player_id <> me or public.is_banned() then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  if d.status <> 'unpaid' or d.amount <= 0 then
    raise exception 'nothing to pay' using errcode = 'check_violation';
  end if;

  return query
    select p.id, p.amount_santim, p.expires_at
      from public.payments p
     where p.due_id = due and p.status in ('created', 'pending', 'under_review') and p.expires_at > now();
  if found then return; end if;

  if not exists (select 1 from public.operator_payout_accounts a where a.operator_id = d.operator_id and a.active) then
    raise exception 'online payment unavailable' using errcode = 'check_violation';
  end if;
  -- An open payment past its time gives way to a new one.
  update public.payments set status = 'expired'
   where due_id = due and status in ('created', 'pending', 'under_review');
  update public.payment_attempts a set status = 'expired'
    from public.payments p
   where a.payment_id = p.id and p.due_id = due and a.status in ('created', 'pending', 'under_review');

  return query
    insert into public.payments (payer_id, due_id, field_id, amount_santim, description, expires_at)
      values (me, due, d.field_id, round(d.amount * 100)::bigint,
              format('Dues, %s, %s', coalesce(d.group_title, 'group'), to_char(d.period_month, 'Mon YYYY')),
              now() + interval '15 minutes')
      returning payments.id, payments.amount_santim, payments.expires_at;
end $$;

-- The payer gives up before paying; the slot is let go at once. A receipt
-- already under review cannot be withdrawn.
create or replace function public.cancel_payment(payment uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare p public.payments;
begin
  select * into p from public.payments where id = payment for update;
  if not found or p.payer_id is distinct from auth.uid() then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  if p.status not in ('created', 'pending') then
    raise exception 'payment cannot be cancelled' using errcode = 'check_violation';
  end if;
  update public.payments set status = 'cancelled' where id = p.id;
  update public.payment_attempts set status = 'cancelled'
   where payment_id = p.id and status in ('created', 'pending');
  perform public.release_payment_hold(p.booking_id);
end $$;

-- Whether a field's page offers Pay and book. The payout account itself
-- stays private to its operator and admins.
create or replace function public.takes_online_payment(fid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.fields f
      join public.operator_payout_accounts a on a.operator_id = f.operator_id and a.active
     where f.id = fid
  );
$$;

-- --- The server's side (service role only) -------------------------------------
create or replace function public.release_payment_hold(p_booking uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Cancelling frees the slot through after_booking_status.
  update public.bookings set status = 'cancelled'
   where id = p_booking and status = 'held';
end $$;

-- An attempt for the provider, made before calling it. An open attempt with
-- the same provider is returned rather than a second order being created.
create or replace function public.open_payment_attempt(p_payment uuid, p_provider text)
returns table (attempt_id uuid, reference text, checkout_url text)
language plpgsql
security definer
set search_path = ''
as $$
declare p public.payments;
begin
  select * into p from public.payments where id = p_payment for update;
  if not found or p.status not in ('created', 'pending') or p.expires_at <= now() then
    raise exception 'payment closed' using errcode = 'check_violation';
  end if;

  return query
    select a.id, a.reference, a.checkout_url from public.payment_attempts a
     where a.payment_id = p.id and a.provider = p_provider and a.status in ('created', 'pending')
       and (a.expires_at is null or a.expires_at > now());
  if found then return; end if;

  update public.payment_attempts set status = 'expired'
   where payment_id = p.id and status in ('created', 'pending');
  return query
    insert into public.payment_attempts (payment_id, provider) values (p.id, p_provider)
      returning payment_attempts.id, payment_attempts.reference, payment_attempts.checkout_url;
end $$;

create or replace function public.attempt_opened(
  p_attempt uuid, p_provider_order_id text, p_checkout_url text, p_expires_at timestamptz, p_raw jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare a public.payment_attempts;
begin
  select * into a from public.payment_attempts where id = p_attempt for update;
  if not found or a.status <> 'created' then
    return;
  end if;
  update public.payment_attempts
     set status = 'pending', provider_order_id = p_provider_order_id, checkout_url = p_checkout_url,
         expires_at = p_expires_at, raw_response = coalesce(p_raw, '{}'::jsonb)
   where id = a.id;
  update public.payments set status = 'pending' where id = a.payment_id and status = 'created';
end $$;

-- The provider refused to open a checkout. The payment stays open, so the
-- player can try again while the hold lasts.
create or replace function public.attempt_failed(p_attempt uuid, p_reason text, p_raw jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.payment_attempts
     set status = 'failed', raw_response = coalesce(p_raw, '{}'::jsonb)
   where id = p_attempt and status = 'created';
  update public.payments set failure_reason = p_reason
   where id = (select payment_id from public.payment_attempts where id = p_attempt);
end $$;

-- Applies one provider result that the caller has already authenticated (a
-- webhook with a valid signature, or the provider's own lookup). p_result is
-- the app's status: pending, under_review, paid, failed, expired, cancelled.
-- Returns 'refund_due' when the money has to go back, else 'none'.
create or replace function public.apply_payment_result(
  p_provider text, p_provider_order_id text, p_reference text, p_result text,
  p_paid_santim bigint, p_currency text, p_method text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.payment_attempts;
  p public.payments;
  owe text;
begin
  select * into a from public.payment_attempts
   where provider = p_provider
     and ((p_provider_order_id is not null and provider_order_id = p_provider_order_id)
          or (p_reference is not null and reference = p_reference))
   for update;
  if not found then
    raise exception 'unknown payment' using errcode = 'no_data_found';
  end if;
  select * into p from public.payments where id = a.payment_id for update;

  if p_result = 'pending' then
    update public.payment_attempts set status = 'pending' where id = a.id and status = 'created';
    update public.payments set status = 'pending' where id = p.id and status = 'created';
    return 'none';
  end if;

  if p_result = 'under_review' then
    update public.payment_attempts set status = 'under_review'
     where id = a.id and status in ('created', 'pending', 'expired');
    if p.status in ('created', 'pending') then
      update public.payments
         set status = 'under_review', expires_at = greatest(expires_at, now() + interval '24 hours')
       where id = p.id;
    end if;
    return 'none';
  end if;

  if p_result in ('failed', 'expired', 'cancelled') then
    update public.payment_attempts set status = p_result
     where id = a.id and status in ('created', 'pending', 'under_review');
    -- A rejected receipt ends the payment. A link that lapsed or was closed
    -- leaves it open until its own time runs out, so the player can retry.
    if p_result = 'failed' and p.status in ('created', 'pending', 'under_review') then
      update public.payments set status = 'failed', failure_reason = 'The provider could not verify the payment'
       where id = p.id;
      perform public.release_payment_hold(p.booking_id);
    end if;
    return 'none';
  end if;

  if p_result <> 'paid' then
    raise exception 'unknown result %', p_result using errcode = 'check_violation';
  end if;

  -- The same answer again changes nothing.
  if a.status = 'paid' then
    return 'none';
  end if;
  update public.payment_attempts set status = 'paid' where id = a.id;

  if p.status in ('paid', 'partially_refunded', 'refunded') then
    update public.payments
       set refund_due_santim = refund_due_santim + coalesce(p_paid_santim, 0),
           failure_reason = 'Paid twice'
     where id = p.id;
    return 'refund_due';
  end if;

  update public.payments
     set status = 'paid', paid_santim = p_paid_santim, method = p_method, paid_at = now()
   where id = p.id;

  owe := case
    when p_paid_santim is distinct from p.amount_santim or upper(coalesce(p_currency, '')) <> 'ETB' then
      format('Paid %s %s, expected %s ETB', coalesce(p_paid_santim::numeric / 100, 0), coalesce(p_currency, '?'), p.amount_santim::numeric / 100)
    when p.status in ('failed', 'expired', 'cancelled') then 'Paid after the hold ended'
  end;

  if owe is null and p.booking_id is not null then
    update public.bookings set status = 'pending', payment_status = 'paid'
     where id = p.booking_id and status = 'held';
    if not found then owe := 'Booking no longer held'; end if;
  elsif owe is null and p.due_id is not null then
    update public.group_dues
       set status = 'paid', marked_by = p.payer_id, marked_at = now(), note = 'Paid online'
     where id = p.due_id and status = 'unpaid';
    if not found then owe := 'Due already settled'; end if;
  elsif owe is null then
    owe := 'Nothing left to pay for';
  end if;

  if owe is not null then
    update public.payments set refund_due_santim = coalesce(p_paid_santim, 0), failure_reason = owe where id = p.id;
    return 'refund_due';
  end if;
  update public.payments set applied = true where id = p.id;
  return 'none';
end $$;

-- The backstop: a payment still open past its time ends and lets its slot go.
create or replace function public.expire_stale_payments()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  p record;
  n integer := 0;
begin
  for p in
    select id, booking_id from public.payments
     where status in ('created', 'pending', 'under_review') and expires_at < now()
     for update skip locked
  loop
    update public.payments set status = 'expired' where id = p.id;
    update public.payment_attempts set status = 'expired'
     where payment_id = p.id and status in ('created', 'pending', 'under_review');
    perform public.release_payment_hold(p.booking_id);
    n := n + 1;
  end loop;
  return n;
end $$;

-- Stores one verified provider body. A webhook sent again returns its first
-- copy, with processed true once it was applied.
create or replace function public.record_payment_event(
  p_provider text, p_kind text, p_provider_event_id text, p_provider_order_id text,
  p_reference text, p_signature_ok boolean, p_body jsonb)
returns table (event_id bigint, processed boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  dkey text := case when p_kind = 'webhook'
                   then coalesce(p_provider_event_id, md5(coalesce(p_body, '{}'::jsonb)::text)) end;
  a public.payment_attempts;
  id_ bigint;
begin
  select * into a from public.payment_attempts
   where provider = p_provider
     and ((p_provider_order_id is not null and provider_order_id = p_provider_order_id)
          or (p_reference is not null and reference = p_reference));

  insert into public.payment_events
    (payment_id, attempt_id, provider, reference, provider_event_id, provider_order_id,
     kind, signature_ok, body, dedupe_key)
  values (a.payment_id, a.id, p_provider, coalesce(p_reference, a.reference), p_provider_event_id,
          coalesce(p_provider_order_id, a.provider_order_id), p_kind, p_signature_ok,
          coalesce(p_body, '{}'::jsonb), dkey)
  on conflict (provider, dedupe_key) where dedupe_key is not null do nothing
  returning id into id_;

  if id_ is not null then
    return query select id_, false;
  else
    return query select e.id, e.processed_at is not null from public.payment_events e
                  where e.provider = p_provider and e.dedupe_key = dkey;
  end if;
end $$;

create or replace function public.finish_payment_event(p_event bigint, p_error text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.payment_events
     set processed_at = case when p_error is null then now() end, processing_error = p_error
   where id = p_event;
$$;

create or replace function public.record_reconciliation(
  p_checked integer, p_drifted integer, p_remaining integer, p_details jsonb)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.payment_reconciliations (checked, drifted, remaining, details)
    values (p_checked, p_drifted, p_remaining, coalesce(p_details, '[]'::jsonb));
$$;

-- --- The admin's side -----------------------------------------------------------
-- Records money sent back by hand (Payo has no refund API). A full refund of
-- a booking payment marks the booking refunded.
create or replace function public.record_refund(
  p_payment uuid, p_amount_santim bigint, p_reason text, p_reference text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.payments;
  total bigint;
  next_status text;
begin
  if not public.is_admin() then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  select * into p from public.payments where id = p_payment for update;
  if not found or p.status not in ('paid', 'partially_refunded') or coalesce(p.paid_santim, 0) <= 0 then
    raise exception 'nothing to refund' using errcode = 'check_violation';
  end if;
  select coalesce(sum(amount_santim), 0) + p_amount_santim into total
    from public.payment_refunds where payment_id = p.id;
  if p_amount_santim is null or p_amount_santim <= 0 or total > p.paid_santim then
    raise exception 'refund exceeds payment' using errcode = 'check_violation';
  end if;

  insert into public.payment_refunds (payment_id, amount_santim, reason, reference, recorded_by)
    values (p.id, p_amount_santim, p_reason, coalesce(p_reference, ''), auth.uid());
  next_status := case when total = p.paid_santim then 'refunded' else 'partially_refunded' end;
  update public.payments set status = next_status where id = p.id;
  if next_status = 'refunded' and p.applied and p.booking_id is not null then
    update public.bookings set payment_status = 'refunded'
     where id = p.booking_id and payment_status = 'paid';
  end if;
  return next_status;
end $$;

-- --- Grants ----------------------------------------------------------------------
do $$
declare fn text;
begin
  foreach fn in array array['start_slot_payment(uuid)', 'start_due_payment(uuid)', 'cancel_payment(uuid)',
                            'takes_online_payment(uuid)', 'record_refund(uuid, bigint, text, text)'] loop
    execute format('revoke execute on function public.%s from public, anon', fn);
    execute format('grant execute on function public.%s to authenticated', fn);
  end loop;
  foreach fn in array array['open_payment_attempt(uuid, text)',
                            'attempt_opened(uuid, text, text, timestamptz, jsonb)',
                            'attempt_failed(uuid, text, jsonb)',
                            'apply_payment_result(text, text, text, text, bigint, text, text)',
                            'expire_stale_payments()',
                            'record_payment_event(text, text, text, text, text, boolean, jsonb)',
                            'finish_payment_event(bigint, text)',
                            'record_reconciliation(integer, integer, integer, jsonb)'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', fn);
    execute format('grant execute on function public.%s to service_role', fn);
  end loop;
  execute 'revoke execute on function public.release_payment_hold(uuid) from public, anon, authenticated, service_role';
end $$;

-- --- Audit and the sweep -------------------------------------------------------------
do $$
declare t text;
begin
  if to_regprocedure('public.audit_row()') is null then
    return;
  end if;
  foreach t in array array['payments', 'payment_attempts', 'payment_refunds', 'operator_payout_accounts'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_audit', t);
    execute format(
      'create trigger %I after insert or update or delete on public.%I for each row execute function public.audit_row(%s)',
      t || '_audit', t, case when t = 'payment_attempts' then quote_literal('raw_response') else '' end);
  end loop;
end $$;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    if exists (select 1 from cron.job where jobname = 'expire-stale-payments') then
      perform cron.unschedule('expire-stale-payments');
    end if;
    perform cron.schedule('expire-stale-payments', '*/5 * * * *', 'select public.expire_stale_payments()');
  end if;
end $$;

-- Bank transfers checked against the bank's receipt (supabase/migration-payments-transfer.sql)

do $$
begin
  if to_regprocedure('public.apply_payment_result(text, text, text, text, bigint, text, text)') is null then
    raise exception 'run supabase/migration-payments-payo-2.sql first';
  end if;
end $$;

alter table payment_attempts drop constraint if exists payment_attempts_provider_check;
alter table payment_attempts add constraint payment_attempts_provider_check
  check (provider in ('payo', 'chapa', 'transfer'));

create table if not exists payment_receipts (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references payments(id) on delete restrict,
  attempt_id uuid not null references payment_attempts(id) on delete restrict,
  submitted_by uuid references profiles(id) on delete set null,
  bank text not null check (bank in ('cbe', 'telebirr')),
  -- What the player handed in: CBE's receipt id, an FT number, or Telebirr's
  -- transaction number.
  receipt_ref text not null check (length(receipt_ref) between 6 and 128),
  -- The transaction the bank's record names, when it was read.
  transaction_ref text,
  status text not null check (status in ('verified', 'under_review', 'rejected')),
  amount_santim bigint check (amount_santim is null or amount_santim > 0),
  payer_name text,
  receiver_name text,
  receiver_account text,
  paid_at timestamptz,
  -- Why it waits for an admin or was refused.
  note text not null default '',
  details jsonb not null default '{}'::jsonb,
  reviewed_by uuid references profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists payment_receipts_payment_idx on payment_receipts (payment_id);
create index if not exists payment_receipts_review_idx on payment_receipts (created_at) where status = 'under_review';
-- A refused receipt is kept for the record but does not use the transaction up.
create unique index if not exists payment_receipts_one_use_ref
  on payment_receipts (bank, receipt_ref) where status <> 'rejected';
create unique index if not exists payment_receipts_one_use_tx
  on payment_receipts (bank, transaction_ref) where status <> 'rejected' and transaction_ref is not null;

alter table payment_receipts enable row level security;
revoke all on payment_receipts from anon, authenticated;
grant select on payment_receipts to authenticated;
drop policy if exists "payment receipts: payer or admin" on payment_receipts;
create policy "payment receipts: payer or admin" on payment_receipts
  for select using (submitted_by = auth.uid() or public.is_admin());

-- Pays a payment from a receipt that is verified. Money above the price is
-- kept as owed back, so a player who sent too much still gets the booking.
create or replace function public.settle_transfer_receipt(p_receipt uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.payment_receipts;
  p public.payments;
  a public.payment_attempts;
  outcome text;
begin
  select * into r from public.payment_receipts where id = p_receipt;
  select * into p from public.payments where id = r.payment_id;
  select * into a from public.payment_attempts where id = r.attempt_id;
  if r.status <> 'verified' or r.amount_santim is null then
    raise exception 'receipt not verified' using errcode = 'check_violation';
  end if;

  outcome := public.apply_payment_result(
    'transfer', null, a.reference, 'paid',
    case when r.amount_santim > p.amount_santim then p.amount_santim else r.amount_santim end,
    'ETB', case r.bank when 'cbe' then 'CBE' else 'telebirr' end);

  if outcome = 'none' and r.amount_santim > p.amount_santim then
    update public.payments
       set paid_santim = r.amount_santim,
           refund_due_santim = refund_due_santim + (r.amount_santim - p.amount_santim),
           failure_reason = format('Paid %s Br more than the price', round((r.amount_santim - p.amount_santim)::numeric / 100, 2))
     where id = p.id;
    return 'refund_due';
  end if;
  return outcome;
end $$;

-- Records what the bank said about one receipt (service role). p_status is
-- verified (pays now), under_review (an admin decides) or rejected (kept for
-- the record; the player can hand in another). Returns paid, refund_due,
-- under_review or rejected.
create or replace function public.record_transfer_receipt(
  p_reference text, p_submitted_by uuid, p_bank text, p_receipt_ref text, p_transaction_ref text,
  p_status text, p_amount_santim bigint, p_payer_name text, p_receiver_name text,
  p_receiver_account text, p_paid_at timestamptz, p_note text, p_details jsonb)
returns table (receipt_id uuid, outcome text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.payment_attempts;
  p public.payments;
  rid uuid;
  result text;
begin
  select * into a from public.payment_attempts
   where reference = p_reference and provider = 'transfer' for update;
  if not found then
    raise exception 'unknown payment' using errcode = 'no_data_found';
  end if;
  select * into p from public.payments where id = a.payment_id for update;
  if p.payer_id is distinct from p_submitted_by then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  if a.status = 'paid' then
    raise exception 'already paid' using errcode = 'check_violation';
  end if;
  if exists (select 1 from public.payment_receipts where attempt_id = a.id and status = 'under_review') then
    raise exception 'receipt under review' using errcode = 'check_violation';
  end if;
  if (select count(*) from public.payment_receipts where attempt_id = a.id) >= 5 then
    raise exception 'too many receipts' using errcode = 'check_violation';
  end if;

  begin
    insert into public.payment_receipts
      (payment_id, attempt_id, submitted_by, bank, receipt_ref, transaction_ref, status, amount_santim,
       payer_name, receiver_name, receiver_account, paid_at, note, details)
    values
      (p.id, a.id, p_submitted_by, p_bank, p_receipt_ref, nullif(p_transaction_ref, ''), p_status, p_amount_santim,
       p_payer_name, p_receiver_name, p_receiver_account, p_paid_at, coalesce(p_note, ''), coalesce(p_details, '{}'::jsonb))
    returning id into rid;
  exception when unique_violation then
    raise exception 'receipt already used' using errcode = 'unique_violation';
  end;

  if p_status = 'verified' then
    result := public.settle_transfer_receipt(rid);
    return query select rid, case when result = 'none' then 'paid' else result end;
  elsif p_status = 'under_review' then
    perform public.apply_payment_result('transfer', null, a.reference, 'under_review', null, null, null);
    return query select rid, 'under_review'::text;
  else
    return query select rid, 'rejected'::text;
  end if;
end $$;

-- An admin settles a receipt the server could not check: approving pays the
-- payment with the amount the admin read on the bank's own page, refusing
-- ends the payment and lets its slot go.
create or replace function public.review_transfer_receipt(
  p_receipt uuid, p_approve boolean, p_amount_santim bigint, p_note text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.payment_receipts;
  a public.payment_attempts;
  result text;
begin
  if not public.is_admin() then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;
  select * into r from public.payment_receipts where id = p_receipt for update;
  if not found or r.status <> 'under_review' then
    raise exception 'receipt not under review' using errcode = 'check_violation';
  end if;
  select * into a from public.payment_attempts where id = r.attempt_id;

  if p_approve then
    if coalesce(p_amount_santim, 0) <= 0 then
      raise exception 'amount required' using errcode = 'check_violation';
    end if;
    update public.payment_receipts
       set status = 'verified', amount_santim = p_amount_santim, reviewed_by = auth.uid(), reviewed_at = now(),
           note = coalesce(nullif(btrim(p_note), ''), note)
     where id = r.id;
    result := public.settle_transfer_receipt(r.id);
    return case when result = 'none' then 'paid' else result end;
  end if;

  if length(btrim(coalesce(p_note, ''))) < 3 then
    raise exception 'reason required' using errcode = 'check_violation';
  end if;
  update public.payment_receipts
     set status = 'rejected', reviewed_by = auth.uid(), reviewed_at = now(), note = btrim(p_note)
   where id = r.id;
  perform public.apply_payment_result('transfer', null, a.reference, 'failed', null, null, null);
  return 'rejected';
end $$;

do $$
begin
  execute 'revoke execute on function public.settle_transfer_receipt(uuid) from public, anon, authenticated, service_role';
  execute 'revoke execute on function public.record_transfer_receipt(text, uuid, text, text, text, text, bigint, text, text, text, timestamptz, text, jsonb) from public, anon, authenticated';
  execute 'grant execute on function public.record_transfer_receipt(text, uuid, text, text, text, text, bigint, text, text, text, timestamptz, text, jsonb) to service_role';
  execute 'revoke execute on function public.review_transfer_receipt(uuid, boolean, bigint, text) from public, anon';
  execute 'grant execute on function public.review_transfer_receipt(uuid, boolean, bigint, text) to authenticated';
end $$;

do $$
begin
  if to_regprocedure('public.audit_row()') is null then
    return;
  end if;
  drop trigger if exists payment_receipts_audit on public.payment_receipts;
  create trigger payment_receipts_audit after insert or update or delete on public.payment_receipts
    for each row execute function public.audit_row('details');
end $$;

-- Bookings paid online are confirmed at once (supabase/migration-payments-confirm.sql)

do $$
begin
  if to_regclass('public.payment_receipts') is null then
    raise exception 'run supabase/migration-payments-transfer.sql first';
  end if;
end $$;

create or replace function public.apply_payment_result(
  p_provider text, p_provider_order_id text, p_reference text, p_result text,
  p_paid_santim bigint, p_currency text, p_method text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.payment_attempts;
  p public.payments;
  owe text;
begin
  select * into a from public.payment_attempts
   where provider = p_provider
     and ((p_provider_order_id is not null and provider_order_id = p_provider_order_id)
          or (p_reference is not null and reference = p_reference))
   for update;
  if not found then
    raise exception 'unknown payment' using errcode = 'no_data_found';
  end if;
  select * into p from public.payments where id = a.payment_id for update;

  if p_result = 'pending' then
    update public.payment_attempts set status = 'pending' where id = a.id and status = 'created';
    update public.payments set status = 'pending' where id = p.id and status = 'created';
    return 'none';
  end if;

  if p_result = 'under_review' then
    update public.payment_attempts set status = 'under_review'
     where id = a.id and status in ('created', 'pending', 'expired');
    if p.status in ('created', 'pending') then
      update public.payments
         set status = 'under_review', expires_at = greatest(expires_at, now() + interval '24 hours')
       where id = p.id;
    end if;
    return 'none';
  end if;

  if p_result in ('failed', 'expired', 'cancelled') then
    update public.payment_attempts set status = p_result
     where id = a.id and status in ('created', 'pending', 'under_review');
    -- A rejected receipt ends the payment. A link that lapsed or was closed
    -- leaves it open until its own time runs out, so the player can retry.
    if p_result = 'failed' and p.status in ('created', 'pending', 'under_review') then
      update public.payments set status = 'failed', failure_reason = 'The provider could not verify the payment'
       where id = p.id;
      perform public.release_payment_hold(p.booking_id);
    end if;
    return 'none';
  end if;

  if p_result <> 'paid' then
    raise exception 'unknown result %', p_result using errcode = 'check_violation';
  end if;

  -- The same answer again changes nothing.
  if a.status = 'paid' then
    return 'none';
  end if;
  update public.payment_attempts set status = 'paid' where id = a.id;

  if p.status in ('paid', 'partially_refunded', 'refunded') then
    update public.payments
       set refund_due_santim = refund_due_santim + coalesce(p_paid_santim, 0),
           failure_reason = 'Paid twice'
     where id = p.id;
    return 'refund_due';
  end if;

  update public.payments
     set status = 'paid', paid_santim = p_paid_santim, method = p_method, paid_at = now()
   where id = p.id;

  owe := case
    when p_paid_santim is distinct from p.amount_santim or upper(coalesce(p_currency, '')) <> 'ETB' then
      format('Paid %s %s, expected %s ETB', coalesce(p_paid_santim::numeric / 100, 0), coalesce(p_currency, '?'), p.amount_santim::numeric / 100)
    when p.status in ('failed', 'expired', 'cancelled') then 'Paid after the hold ended'
  end;

  if owe is null and p.booking_id is not null then
    update public.bookings set status = 'approved', payment_status = 'paid'
     where id = p.booking_id and status = 'held';
    if not found then owe := 'Booking no longer held'; end if;
  elsif owe is null and p.due_id is not null then
    update public.group_dues
       set status = 'paid', marked_by = p.payer_id, marked_at = now(), note = 'Paid online'
     where id = p.due_id and status = 'unpaid';
    if not found then owe := 'Due already settled'; end if;
  elsif owe is null then
    owe := 'Nothing left to pay for';
  end if;

  if owe is not null then
    update public.payments set refund_due_santim = coalesce(p_paid_santim, 0), failure_reason = owe where id = p.id;
    return 'refund_due';
  end if;
  update public.payments set applied = true where id = p.id;
  return 'none';
end $$;

-- Bookings already paid online and still waiting on their operator.
update public.bookings b set status = 'approved'
 where b.status = 'pending' and b.payment_status = 'paid'
   and exists (select 1 from public.payments p where p.booking_id = b.id and p.applied and p.status = 'paid');

-- Field areas (2026-12-05): the neighbourhood a field is in, from lib/locations.
alter table public.fields add column if not exists area text;

alter table public.fields drop constraint if exists fields_area_slug;
alter table public.fields add constraint fields_area_slug
  check (area is null or area ~ '^[a-z0-9]+(-[a-z0-9]+)*$');

create index if not exists fields_area_idx on public.fields(area);

-- An operator cannot move their field to another neighbourhood, as with sub_city.
create or replace function public.enforce_field_area()
returns trigger
language plpgsql set search_path = public
as $$
begin
  if not (public.is_admin() or public.is_service_role() or pg_trigger_depth() > 1) then
    new.area := old.area;
  end if;
  return new;
end $$;

drop trigger if exists fields_area_guard on public.fields;
create trigger fields_area_guard
  before update of area on public.fields
  for each row execute function public.enforce_field_area();

-- Player events (supabase/migration-player-events.sql)
create table if not exists public.player_events (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 80),
  date date not null,
  start_time time not null,
  end_time time not null,
  note text not null default '' check (char_length(note) <= 280),
  created_at timestamptz not null default now(),
  -- 00:00 as the end means midnight, the close of the day.
  constraint player_events_times check (end_time > start_time or end_time = '00:00')
);

create index if not exists player_events_player_date on public.player_events (player_id, date);

alter table public.player_events enable row level security;

drop policy if exists "player events: own read" on public.player_events;
create policy "player events: own read" on public.player_events
  for select using (auth.uid() = player_id);
drop policy if exists "player events: own insert" on public.player_events;
create policy "player events: own insert" on public.player_events
  for insert with check (auth.uid() = player_id);
drop policy if exists "player events: own update" on public.player_events;
create policy "player events: own update" on public.player_events
  for update using (auth.uid() = player_id) with check (auth.uid() = player_id);
drop policy if exists "player events: own delete" on public.player_events;
create policy "player events: own delete" on public.player_events
  for delete using (auth.uid() = player_id);

revoke all on public.player_events from anon;
grant select, insert, update, delete on public.player_events to authenticated;

-- A field's week for the app's hour grid (supabase/migration-field-week.sql)
create or replace function public.field_week(field uuid)
returns table (id uuid, date date, start_time time, end_time time, price numeric, status text)
language sql
stable
security definer
set search_path = public
as $$
  -- Which hours are open, taken or blocked; never who took them.
  select s.id, s.date, s.start_time, s.end_time, s.price, s.status::text
  from field_slots s
  join fields f on f.id = s.field_id
  where s.field_id = field_week.field
    and f.status <> 'unavailable'
    and s.date between (now() at time zone 'Africa/Addis_Ababa')::date
                   and (now() at time zone 'Africa/Addis_Ababa')::date + 6
  order by s.date, s.start_time;
$$;

revoke all on function public.field_week(uuid) from public;
grant execute on function public.field_week(uuid) to anon, authenticated;
