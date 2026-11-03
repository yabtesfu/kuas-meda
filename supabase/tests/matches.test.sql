\set ON_ERROR_STOP on
-- Booking a group's matches, the call up, and what the operator's answer
-- does to the match and the slot.

select test.player('Mo Owner') as o \gset
select test.player('Meg Admin') as a \gset
select test.player('Mel Member') as m \gset
select test.player('Moe Quiet') as q \gset
select test.player('Sol Stranger') as s \gset
select test.player('Lone Booker') as lone \gset
select test.operator('Opal Operator') as p \gset

insert into fields (name, location_name, sub_city, operator_id)
  values ('Match Court', 'Kirkos road', 'Kirkos', :'p') returning id as f \gset
insert into groups (field_id, created_by, title, max_players, status)
  values (:'f', :'o', 'Match group', 10, 'recruiting') returning id as g \gset
insert into group_members (group_id, player_id, role_in_group) values
  (:'g', :'o', 'captain'), (:'g', :'a', 'admin'), (:'g', :'m', 'player'), (:'g', :'q', 'player');

-- Slot dates are Addis Ababa wall clock.
select (now() at time zone 'Africa/Addis_Ababa')::date as today \gset
insert into field_slots (field_id, date, start_time, end_time) values (:'f', :'today'::date + 3, '18:00', '19:00') returning id as s1 \gset
insert into field_slots (field_id, date, start_time, end_time) values (:'f', :'today'::date + 4, '18:00', '19:00') returning id as s2 \gset
insert into field_slots (field_id, date, start_time, end_time) values (:'f', :'today'::date - 2, '18:00', '19:00') returning id as past \gset
insert into field_slots (field_id, date, start_time, end_time, status) values (:'f', :'today'::date + 5, '18:00', '19:00', 'blocked') returning id as blocked \gset
insert into field_slots (field_id, date, start_time, end_time) values (:'f', :'today'::date + 6, '18:00', '19:00') returning id as s3 \gset
insert into field_slots (field_id, date, start_time, end_time) values (:'f', :'today'::date + 7, '18:00', '19:00') returning id as s4 \gset
insert into field_slots (field_id, date, start_time, end_time) values (:'f', :'today'::date + 8, '18:00', '19:00') returning id as s5 \gset

-- An admin books; the slot is held and the booking waits for the operator.
select set_config('request.jwt.claim.sub', :'a', false);
set role authenticated;
select public.book_group_match(:'g', :'s1') as m1 \gset
select test.fails(format('select public.book_group_match(%L::uuid, %L::uuid)', :'g', :'s1'), 'slot not available', 'the same slot cannot be booked twice');
select test.fails(format('select public.book_group_match(%L::uuid, %L::uuid)', :'g', :'past'), 'slot in the past', 'a past slot cannot be booked');
select test.fails(format('select public.book_group_match(%L::uuid, %L::uuid)', :'g', :'blocked'), 'slot not available', 'a blocked slot cannot be booked');
reset role;
select test.ok((select status from group_matches where id = :'m1') = 'scheduled', 'the match is scheduled');
select test.ok((select b.status = 'pending' and b.group_id = :'g'::uuid from group_matches gm join bookings b on b.id = gm.booking_id where gm.id = :'m1'), 'a pending group booking backs it');
select test.ok((select status from field_slots where id = :'s1') = 'booked', 'the slot is held');
select test.ok((select count(*) from notifications where kind = 'match_booked' and ref_id = :'m1') = 3, 'the other three members are told');

select set_config('request.jwt.claim.sub', :'m', false);
set role authenticated;
select test.fails(format('select public.book_group_match(%L::uuid, %L::uuid)', :'g', :'s2'), 'not allowed', 'a plain member cannot book');
reset role;

-- The call up.
select set_config('request.jwt.claim.sub', :'m', false);
set role authenticated;
select public.respond_to_match(:'m1', 'in');
select public.respond_to_match(:'m1', 'out');
reset role;
select test.ok((select count(*) from match_responses where match_id = :'m1' and player_id = :'m') = 1, 'one answer per member');
select test.ok((select response from match_responses where match_id = :'m1' and player_id = :'m') = 'out', 'the latest answer stands');
select set_config('request.jwt.claim.sub', :'s', false);
set role authenticated;
select test.fails(format('select public.respond_to_match(%L::uuid, %L)', :'m1', 'in'), 'not a member', 'a stranger cannot answer');
select test.ok((select count(*) from group_matches where id = :'m1') = 0, 'a stranger cannot read the match');
reset role;

select set_config('request.jwt.claim.sub', :'o', false);
set role authenticated;
select public.respond_to_match(:'m1', 'in');
select test.ok(public.remind_callup(:'m1') = 2, 'the reminder reaches the two who have not answered');
reset role;
select test.ok((select count(*) from notifications where kind = 'callup_reminder' and ref_id = :'m1') = 2, 'two reminder rows');

-- The operator rejecting the booking cancels the match and frees the slot.
select set_config('request.jwt.claim.sub', :'a', false);
set role authenticated;
select public.book_group_match(:'g', :'s2') as m2 \gset
reset role;
select set_config('request.jwt.claim.sub', :'p', false);
set role authenticated;
update bookings set status = 'cancelled' where id = (select booking_id from group_matches where id = :'m2');
reset role;
select test.ok((select status from group_matches where id = :'m2') = 'cancelled', 'a rejected booking cancels the match');
select test.ok((select status from field_slots where id = :'s2') = 'available', 'a rejected booking frees the slot');
select set_config('request.jwt.claim.sub', :'a', false);
set role authenticated;
select public.book_group_match(:'g', :'s2') as m2b \gset
reset role;
select test.ok((select status from group_matches where id = :'m2b') = 'scheduled', 'a freed slot can be booked again');

-- Cancelling before the start frees the slot.
select set_config('request.jwt.claim.sub', :'o', false);
set role authenticated;
select public.book_group_match(:'g', :'s3') as m3 \gset
select public.cancel_group_match(:'m3');
reset role;
select test.ok((select status from group_matches where id = :'m3') = 'cancelled', 'the owner cancelled the match');
select test.ok((select status from field_slots where id = :'s3') = 'available', 'cancelling frees the slot');
select test.ok((select b.status from group_matches gm join bookings b on b.id = gm.booking_id where gm.id = :'m3') = 'cancelled', 'cancelling cancels the booking');

-- After the slot ends with an approved booking, the sweep marks it played.
select set_config('request.jwt.claim.sub', :'o', false);
set role authenticated;
select public.book_group_match(:'g', :'s4') as m4 \gset
reset role;
update bookings set status = 'approved' where id = (select booking_id from group_matches where id = :'m4');
update field_slots set date = :'today'::date - 1 where id = :'s4';
select set_config('request.jwt.claim.sub', :'m', false);
set role authenticated;
select test.fails(format('select public.respond_to_match(%L::uuid, %L)', :'m4', 'in'), 'match started', 'nobody answers after the start');
select test.fails(format('select public.cancel_group_match(%L::uuid)', :'m4'), 'not allowed', 'a member cannot cancel');
reset role;
select public.expire_stale_applications();
select test.ok((select status from group_matches where id = :'m4') = 'played', 'the sweep marks the match played');

-- A match never approved by the time it ends does not count as played.
select set_config('request.jwt.claim.sub', :'o', false);
set role authenticated;
select public.book_group_match(:'g', :'s5') as m5 \gset
reset role;
update field_slots set date = :'today'::date - 1 where id = :'s5';
select public.expire_stale_applications();
select test.ok((select status from group_matches where id = :'m5') = 'cancelled', 'an unapproved match that ended is cancelled');

-- Bookings outside a group: a player alone and the operator on their own field.
insert into field_slots (field_id, date, start_time, end_time) values (:'f', :'today'::date + 9, '18:00', '19:00') returning id as s6 \gset
insert into field_slots (field_id, date, start_time, end_time) values (:'f', :'today'::date + 10, '18:00', '19:00') returning id as s7 \gset
select set_config('request.jwt.claim.sub', :'lone', false);
set role authenticated;
insert into bookings (field_id, slot_id, booked_by) values (:'f', :'s6', :'lone');
select test.fails(format('insert into bookings (field_id, slot_id, booked_by) values (%L, %L, %L)', :'f', :'s6', :'lone'), 'bookings_one_live_per_slot', 'a slot with a live booking cannot be booked again');
select test.fails(format('insert into bookings (group_id, field_id, slot_id, booked_by) values (%L, %L, %L, %L)', :'g', :'f', :'s7', :'lone'), 'row-level security', 'a group booking only goes through book_group_match');
reset role;
select set_config('request.jwt.claim.sub', :'p', false);
set role authenticated;
insert into bookings (group_id, field_id, slot_id, booked_by, status) values (:'g', :'f', :'s7', :'p', 'approved');
reset role;
select test.ok((select count(*) from bookings where slot_id = :'s7') = 1, 'the operator booked on their own field');
select test.ok((select count(*) from group_matches gm join bookings b on b.id = gm.booking_id where b.slot_id = :'s7' and gm.group_id = :'g' and gm.status = 'scheduled') = 1, 'an operator''s group booking becomes the group''s match');
select test.ok((select count(*) from group_matches where slot_id = :'s1') = 1, 'book_group_match still makes exactly one match');

-- Applications: nothing new to a deleted or closed group.
select test.player('App Late') as late \gset
update groups set status = 'closed' where id = :'g';
select set_config('request.jwt.claim.sub', :'late', false);
set role authenticated;
select test.fails(format('insert into group_applications (group_id, player_id) values (%L, %L)', :'g', :'late'), 'not accepting applications', 'a closed group takes no applications');
reset role;
