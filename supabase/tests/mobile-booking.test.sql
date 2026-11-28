\set ON_ERROR_STOP on
-- A player books a slot alone through book_slot(), which checks the slot and
-- its field under a lock, and withdraws a request with cancel_my_booking()
-- while it is still pending and unpaid. Writing the row directly is held to
-- the same field check.

select test.operator('Book Operator') as op \gset
select test.player('Book Alice') as alice \gset
select test.player('Book Bob') as bob \gset
select test.player('Book Banned') as banned \gset
update profile_private set account_status = 'banned' where id = :'banned';

insert into fields (operator_id, name, location_name, sub_city, price_per_hour)
  values (:'op', 'Book Pitch', 'Bole', 'Bole', 1200) returning id as field \gset
insert into fields (operator_id, name, location_name, sub_city, price_per_hour, status)
  values (:'op', 'Closed Pitch', 'Yeka', 'Yeka', 900, 'out_of_service') returning id as closed \gset

insert into field_slots (field_id, date, start_time, end_time, price)
  values (:'field', current_date + 3, '17:00', '18:00', 1200) returning id as s1 \gset
insert into field_slots (field_id, date, start_time, end_time, price)
  values (:'field', current_date + 3, '18:00', '19:00', 1200) returning id as s2 \gset
insert into field_slots (field_id, date, start_time, end_time, price, status)
  values (:'field', current_date + 3, '19:00', '20:00', 1200, 'blocked') returning id as blocked \gset
insert into field_slots (field_id, date, start_time, end_time, price)
  values (:'field', current_date - 1, '17:00', '18:00', 1200) returning id as past \gset
insert into field_slots (field_id, date, start_time, end_time, price)
  values (:'closed', current_date + 3, '17:00', '18:00', 900) returning id as closedslot \gset

-- Booking
select set_config('request.jwt.claim.sub', :'alice', false);
set role authenticated;
select public.book_slot(:'s1') as b1 \gset
select test.ok((select status = 'pending' and payment_status = 'unpaid' and booked_by = :'alice' and field_id = :'field'
  from bookings where id = :'b1'), 'book_slot makes a pending unpaid booking for the caller');
select test.fails(format('select public.book_slot(%L)', :'s1'), 'slot not available', 'a slot already requested cannot be booked again');
select test.fails(format('select public.book_slot(%L)', :'blocked'), 'slot not available', 'a blocked slot cannot be booked');
select test.fails(format('select public.book_slot(%L)', :'past'), 'slot in the past', 'a slot that started cannot be booked');
select test.fails(format('select public.book_slot(%L)', :'closedslot'), 'field not open', 'a slot on a closed field cannot be booked');
select test.fails(format('insert into bookings (field_id, slot_id, booked_by) values (%L, %L, %L)', :'closed', :'closedslot', :'alice'),
  'row-level security', 'a direct insert cannot book a closed field either');
reset role;

select set_config('request.jwt.claim.sub', :'bob', false);
set role authenticated;
select test.fails(format('select public.book_slot(%L)', :'s1'), 'slot not available', 'another player cannot take a requested slot');
select test.fails(format('select public.cancel_my_booking(%L)', :'b1'), 'not your booking', 'another player cannot cancel the request');
reset role;

select set_config('request.jwt.claim.sub', :'banned', false);
set role authenticated;
select test.fails(format('select public.book_slot(%L)', :'s2'), 'not allowed', 'a suspended player cannot book');
reset role;

select set_config('request.jwt.claim.sub', :'op', false);
set role authenticated;
select test.fails(format('select public.book_slot(%L)', :'s2'), 'not allowed', 'an operator does not book through the player function');
reset role;

-- Withdrawing
select set_config('request.jwt.claim.sub', :'alice', false);
set role authenticated;
select public.cancel_my_booking(:'b1');
select test.ok((select status = 'cancelled' from bookings where id = :'b1'), 'the player withdraws their pending request');
select public.book_slot(:'s1') as b2 \gset
select test.ok(:'b2' <> :'b1', 'the slot can be requested again once withdrawn');
reset role;

update bookings set status = 'approved' where id = :'b2';
select set_config('request.jwt.claim.sub', :'alice', false);
set role authenticated;
select test.fails(format('select public.cancel_my_booking(%L)', :'b2'), 'only a pending request', 'an approved booking is not withdrawn from the app');
reset role;

update bookings set status = 'pending', payment_status = 'paid' where id = :'b2';
select set_config('request.jwt.claim.sub', :'alice', false);
set role authenticated;
select test.fails(format('select public.cancel_my_booking(%L)', :'b2'), 'only a pending request', 'a paid request is not withdrawn from the app');
reset role;

select test.ok(not has_function_privilege('anon', 'public.book_slot(uuid)', 'execute'), 'a guest cannot call book_slot');
select test.ok(not has_function_privilege('anon', 'public.cancel_my_booking(uuid)', 'execute'), 'a guest cannot call cancel_my_booking');

select 'mobile-booking: ok';
