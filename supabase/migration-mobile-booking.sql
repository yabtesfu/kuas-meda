-- Booking from the phone app (2026-11-28). Run in the Supabase SQL editor
-- after migration-payments.sql; safe to run again.
--
-- The website booked by inserting a pending row, with the field's status
-- checked only in TypeScript. The app talks to the database directly, so the
-- rule moves here:
--   * book_slot(slot): a player requests a slot alone. The slot is locked, the
--     slot and its field must be open, the slot must not have started, and a
--     second live request for it fails as "slot not available".
--   * cancel_my_booking(booking): the player withdraws their own request while
--     it is still pending, unpaid and has no payment in flight. An approved or
--     paid booking goes through the operator.
--   * the insert policy "bookings: player books alone" also requires an open
--     field, so a direct insert cannot skip the check.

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
