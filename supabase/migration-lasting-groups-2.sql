-- ---------------------------------------------------------------------------
-- Groups that last, part 2 of 2. Run supabase/migration-lasting-groups-1.sql
-- first. Idempotent: safe to run again. schema.sql carries the same blocks
-- for fresh databases.
--
--   * a group keeps its members, admins and chat across many matches until
--     its owner deletes it
--   * one active group per player; capacity is checked under a lock, so two
--     accepts cannot fill the last spot twice
--   * a member cannot leave while they owe an unpaid due in that group
--   * membership changes go through the functions below, which check the
--     caller's role in the group themselves
-- ---------------------------------------------------------------------------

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
