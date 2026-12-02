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
