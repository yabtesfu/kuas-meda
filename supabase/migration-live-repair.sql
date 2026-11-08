-- ===========================================================================
-- Kuas Meda: bring the live database in line with schema.sql (2026-11-08)
-- ---------------------------------------------------------------------------
-- A check of the live catalog against schema.sql found what never reached
-- it: migration-rls-hardening.sql (c048e18) did not finish there, and the
-- stories highlight column from migration-profile-stories.sql is missing.
-- Rerunning those old files would overwrite newer rules from the lasting
-- groups migration, so this file applies only the missing pieces.
-- Idempotent: safe to run again.
-- ===========================================================================

-- Players no longer seat themselves in a group; joining goes through an
-- accepted application or invite (respond_to_application, respond_to_invite).
drop policy if exists "members: player joins self" on group_members;
drop policy if exists "members: removal by self, captain, operator or admin" on group_members;

-- A membership row keeps its group, player and join time, and only the
-- group creator changes a member's role.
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

-- A group keeps its creator and creation time, and its player count is
-- always recounted (enforce_group_columns is the lasting groups version).
drop trigger if exists groups_column_guard on groups;
create trigger groups_column_guard
  before update on groups
  for each row execute function public.enforce_group_columns();

-- Stories saved into a named highlight.
alter table stories add column if not exists highlight_name text;
