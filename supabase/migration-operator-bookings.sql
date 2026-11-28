-- Operator booking steps (2026-11-28). Run in the Supabase SQL editor after
-- migration-mobile-booking.sql; safe to run again.
--
-- A booking's status changed by plain update with no rules, and a no show
-- could not be recorded at all. This file:
--   * adds the no_show booking status;
--   * holds every direct update (website or app) to the allowed steps:
--     pending to approved or cancelled, approved to completed, no_show or
--     cancelled. Database functions are trusted and pass;
--   * adds set_booking_status(booking, next) for the field's operator or an
--     admin: approving books the slot, cancelling frees it if the hour has not
--     started, completed and no_show wait for the hour to start, and only an
--     admin turns a no show into played or back;
--   * keeps profiles.reliability_score in step: the share of the player's
--     finished solo bookings (completed or no_show) they showed up for, 100
--     while there are none.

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
