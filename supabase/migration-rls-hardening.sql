-- ===========================================================================
-- Kuas Meda - RLS hardening for groups, members, bookings, and ratings
--
-- Apply this migration to databases that already run supabase/schema.sql.
-- The same functions, triggers, and policies also live in schema.sql so fresh
-- databases receive the hardened rules without applying this file separately.
-- Every object below is replaced idempotently.
-- ===========================================================================

-- --- Guard immutable group-member columns ---------------------------------
-- SECURITY INVOKER on purpose: is_service_role() must inspect the real caller.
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

drop trigger if exists group_members_column_guard on public.group_members;
create trigger group_members_column_guard
  before update on public.group_members
  for each row execute function public.enforce_member_columns();

-- --- Guard immutable group columns and derive the active member count ------
-- SECURITY INVOKER for the same reason as enforce_member_columns().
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

drop trigger if exists groups_column_guard on public.groups;
create trigger groups_column_guard
  before update on public.groups
  for each row execute function public.enforce_group_columns();

-- --- group_members insert/update ------------------------------------------
-- Players cannot seat themselves; the existing creator-insert policy remains.
drop policy if exists "members: player joins self" on public.group_members;

drop policy if exists "members: removal by self, captain, operator or admin"
  on public.group_members;

drop policy if exists "members: self removes own membership"
  on public.group_members;
create policy "members: self removes own membership" on public.group_members
  for update using (auth.uid() = player_id)
  with check (auth.uid() = player_id and status = 'removed');

drop policy if exists "members: creator operator or admin updates"
  on public.group_members;
create policy "members: creator operator or admin updates" on public.group_members
  for update using (
    exists (
      select 1 from public.groups g
      where g.id = group_members.group_id and g.created_by = auth.uid()
    )
    or public.operates_group_field(group_members.group_id)
    or public.is_admin()
  );

-- --- bookings insert ------------------------------------------------------
drop policy if exists "bookings: booker creates own" on public.bookings;
create policy "bookings: booker creates own" on public.bookings
  for insert with check (
    auth.uid() = booked_by
    and not public.is_banned()
    and exists (
      select 1 from public.groups g
      where g.id = bookings.group_id and g.created_by = auth.uid()
    )
    and exists (
      select 1 from public.field_slots s
      where s.id = bookings.slot_id
        and s.field_id = bookings.field_id
        and s.status = 'available'
    )
  );

-- --- ratings insert -------------------------------------------------------
drop policy if exists "ratings: participant creates" on public.ratings;
create policy "ratings: participant creates" on public.ratings
  for insert with check (
    auth.uid() = rated_by
    and rated_player_id <> rated_by
    and not public.is_banned()
    and exists (
      select 1 from public.group_members rater
      where rater.group_id = ratings.group_id
        and rater.player_id = auth.uid()
        and rater.status = 'active'
    )
    and exists (
      select 1 from public.group_members rated
      where rated.group_id = ratings.group_id
        and rated.player_id = ratings.rated_player_id
        and rated.status = 'active'
    )
  );
