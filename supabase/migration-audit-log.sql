-- ---------------------------------------------------------------------------
-- Audit log. Idempotent: run it in the Supabase SQL editor on the live
-- project; schema.sql carries the same block for fresh databases.
--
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
-- ---------------------------------------------------------------------------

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

-- The app runs the expiry sweep while a player is reading, so its writes are
-- marked as the system's rather than that player's. Otherwise unchanged from
-- migration-application-expiry.sql.
create or replace function public.expire_stale_applications()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  n integer;
begin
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
