  -- ---------------------------------------------------------------------------
  -- Application expiry, applied once. Every statement is idempotent.
  --
  -- A pending application to a group whose match has already been played (or
  -- whose group was completed or cancelled) is dead: nobody can be seated for
  -- a game that is over. Until now such rows stayed "pending" forever when the
  -- organizer never answered. This adds an `expired` status, a sweep that
  -- moves stale rows onto it, a trigger that refuses to seat or accept anyone
  -- for a played match, and a pg_cron job so the sweep also runs when nobody
  -- is looking. The app calls the sweep before it reads applications, so a
  -- database without pg_cron still expires them on the next visit.
  --
  -- The same statements live in supabase/schema.sql, so a database created from
  -- the schema already has all of this.
  -- ---------------------------------------------------------------------------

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
