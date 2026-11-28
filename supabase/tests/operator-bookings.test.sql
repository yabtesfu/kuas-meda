\set ON_ERROR_STOP on
-- An operator moves a booking on their own field through set_booking_status(),
-- along a fixed set of steps; a direct update is held to the same steps, a
-- played or no show mark waits for the hour to start, and a player's
-- reliability is the share of their finished solo bookings they showed up for.

select test.ok(exists (select 1 from pg_enum e join pg_type t on t.oid = e.enumtypid
  where t.typname = 'booking_status' and e.enumlabel = 'no_show'), 'booking_status has no_show');

select test.operator('Desk Operator') as op \gset
select test.operator('Desk Other Operator') as op2 \gset
select test.player('Desk Alice') as alice \gset
select test.admin('Desk Admin') as boss \gset

insert into fields (operator_id, name, location_name, sub_city, price_per_hour)
  values (:'op', 'Desk Pitch', 'Bole', 'Bole', 1200) returning id as field \gset

insert into field_slots (field_id, date, start_time, end_time, price)
  values (:'field', current_date + 3, '17:00', '18:00', 1200) returning id as s1 \gset
insert into field_slots (field_id, date, start_time, end_time, price)
  values (:'field', current_date + 3, '18:00', '19:00', 1200) returning id as s2 \gset
insert into field_slots (field_id, date, start_time, end_time, price, status)
  values (:'field', current_date - 1, '17:00', '18:00', 1200, 'booked') returning id as p1 \gset
insert into field_slots (field_id, date, start_time, end_time, price, status)
  values (:'field', current_date - 1, '18:00', '19:00', 1200, 'booked') returning id as p2 \gset

insert into bookings (field_id, slot_id, booked_by, status) values (:'field', :'s1', :'alice', 'pending') returning id as b1 \gset
insert into bookings (field_id, slot_id, booked_by, status) values (:'field', :'s2', :'alice', 'pending') returning id as b2 \gset
insert into bookings (field_id, slot_id, booked_by, status) values (:'field', :'p1', :'alice', 'approved') returning id as b3 \gset
insert into bookings (field_id, slot_id, booked_by, status) values (:'field', :'p2', :'alice', 'approved') returning id as b4 \gset

-- The operator's steps
select set_config('request.jwt.claim.sub', :'op', false);
set role authenticated;
select public.set_booking_status(:'b1', 'approved');
select test.ok((select status = 'approved' from bookings where id = :'b1'), 'the operator approves a request');
select test.ok((select status = 'booked' from field_slots where id = :'s1'), 'approving marks the slot booked');
select test.fails(format('select public.set_booking_status(%L, %L)', :'b1', 'pending'), 'cannot go from approved to pending', 'an approved booking does not go back to pending');
select test.fails(format('select public.set_booking_status(%L, %L)', :'b1', 'completed'), 'match not started', 'a booking is not marked played before its hour');
select test.fails(format('select public.set_booking_status(%L, %L)', :'b1', 'no_show'), 'match not started', 'a no show is not marked before the hour');
select public.set_booking_status(:'b2', 'cancelled');
select test.ok((select status = 'cancelled' from bookings where id = :'b2'), 'the operator declines a request');
select test.ok((select status = 'available' from field_slots where id = :'s2'), 'declining leaves the slot open');
select test.fails(format('select public.set_booking_status(%L, %L)', :'b2', 'approved'), 'cannot go from cancelled to approved', 'a cancelled booking stays cancelled');
select test.fails(format('update bookings set status = %L where id = %L', 'pending', :'b1'), 'cannot go from approved to pending', 'a direct update is held to the same steps');

select public.set_booking_status(:'b3', 'no_show');
select test.ok((select status = 'no_show' from bookings where id = :'b3'), 'the operator marks a no show once the hour started');
reset role;
select test.ok((select reliability_score = 0 from profiles where id = :'alice'), 'one no show out of one finished booking is 0 percent');

select set_config('request.jwt.claim.sub', :'op', false);
set role authenticated;
select public.set_booking_status(:'b4', 'completed');
reset role;
select test.ok((select reliability_score = 50 from profiles where id = :'alice'), 'one played and one no show is 50 percent');

select set_config('request.jwt.claim.sub', :'op', false);
set role authenticated;
select test.fails(format('select public.set_booking_status(%L, %L)', :'b3', 'completed'), 'cannot go from no_show to completed', 'an operator cannot rewrite a no show');
reset role;

-- Who may
select set_config('request.jwt.claim.sub', :'op2', false);
set role authenticated;
select test.fails(format('select public.set_booking_status(%L, %L)', :'b1', 'cancelled'), 'not allowed', 'another operator cannot touch the booking');
reset role;
select set_config('request.jwt.claim.sub', :'alice', false);
set role authenticated;
select test.fails(format('select public.set_booking_status(%L, %L)', :'b1', 'cancelled'), 'not allowed', 'a player cannot use the operator function');
reset role;

select set_config('request.jwt.claim.sub', :'boss', false);
set role authenticated;
select public.set_booking_status(:'b3', 'completed');
reset role;
select test.ok((select status = 'completed' from bookings where id = :'b3'), 'an admin corrects a no show to played');
select test.ok((select reliability_score = 100 from profiles where id = :'alice'), 'the correction puts reliability back');

select test.ok(not has_function_privilege('anon', 'public.set_booking_status(uuid, text)', 'execute'), 'a guest cannot call set_booking_status');

select 'operator-bookings: ok';
