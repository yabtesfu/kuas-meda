\set ON_ERROR_STOP on
-- The group chat: events and call ups written by the database, the pinned
-- notice, a deleted group's chat, and ratings per played match.

select test.player('Cy Owner') as o \gset
select test.player('Cleo Admin') as a \gset
select test.player('Cal Member') as m \gset
select test.player('Cora Joiner') as j \gset
select test.operator('Chip Operator') as p \gset

insert into fields (name, location_name, sub_city, operator_id)
  values ('Chat Court', 'Arada road', 'Arada', :'p') returning id as f \gset
insert into groups (field_id, created_by, title, max_players, status)
  values (:'f', :'o', 'Chat group', 10, 'recruiting') returning id as g \gset
insert into group_members (group_id, player_id, role_in_group) values
  (:'g', :'o', 'captain'), (:'g', :'a', 'admin'), (:'g', :'m', 'player');

select id as cid from conversations where group_id = :'g' \gset
select test.ok(:'cid' is not null, 'the group has a conversation once members join');
select test.ok((select count(*) from messages where conversation_id = :'cid' and kind = 'event') = 2, 'two join events (the owner is not announced)');

-- Accepting a member posts one event.
insert into group_applications (group_id, player_id) values (:'g', :'j') returning id as app \gset
select set_config('request.jwt.claim.sub', :'o', false);
set role authenticated;
select public.respond_to_application(:'app', true);
reset role;
select test.ok((select count(*) from messages where conversation_id = :'cid' and kind = 'event') = 3, 'accepting posts one more event');
select test.ok((select body from messages where conversation_id = :'cid' and kind = 'event' order by created_at desc limit 1) = 'Cora Joiner joined|Cora Joiner ተቀላቀሉ', 'the event names the player in both languages');
select test.ok((select count(*) from conversation_members where conversation_id = :'cid' and player_id = :'j') = 1, 'the new member is in the chat');

-- Booking posts a call up card.
select (now() at time zone 'Africa/Addis_Ababa')::date as today \gset
insert into field_slots (field_id, date, start_time, end_time) values (:'f', :'today'::date + 2, '18:00', '19:00') returning id as s1 \gset
insert into field_slots (field_id, date, start_time, end_time) values (:'f', :'today'::date + 3, '18:00', '19:00') returning id as s2 \gset
select set_config('request.jwt.claim.sub', :'a', false);
set role authenticated;
select public.book_group_match(:'g', :'s1') as mt \gset
reset role;
select test.ok((select count(*) from messages where conversation_id = :'cid' and kind = 'callup' and ref_id = :'mt') = 1, 'booking posts one call up card');

-- Clients write text only.
select set_config('request.jwt.claim.sub', :'m', false);
set role authenticated;
select test.fails(format('insert into messages (conversation_id, sender_id, body, kind) values (%L, %L, %L, %L)', :'cid', :'m', 'fake', 'event'), 'row-level security', 'a member cannot post an event');
insert into messages (conversation_id, sender_id, body) values (:'cid', :'m', 'See you Saturday') returning id as msg \gset
select test.fails(format('select public.pin_group_message(%L::uuid, %L::uuid)', :'g', :'msg'), 'not allowed', 'a plain member cannot pin');
reset role;

-- Owners and admins pin.
select set_config('request.jwt.claim.sub', :'a', false);
set role authenticated;
select public.pin_group_message(:'g', :'msg');
reset role;
select test.ok((select pinned_message_id from conversations where id = :'cid') = :'msg'::uuid, 'an admin pinned the message');
select set_config('request.jwt.claim.sub', :'o', false);
set role authenticated;
select public.unpin_group_message(:'g');
reset role;
select test.ok((select pinned_message_id from conversations where id = :'cid') is null, 'the owner unpinned it');

-- A cancelled match says so in the chat.
select set_config('request.jwt.claim.sub', :'o', false);
set role authenticated;
select public.book_group_match(:'g', :'s2') as mt2 \gset
select public.cancel_group_match(:'mt2');
reset role;
select test.ok((select count(*) from messages where conversation_id = :'cid' and kind = 'event' and ref_id = :'mt2') = 1, 'cancelling posts one event about the match');

-- Ratings: only between two players who were In for a played match, once.
select set_config('request.jwt.claim.sub', :'o', false);
set role authenticated;
select public.respond_to_match(:'mt', 'in');
reset role;
select set_config('request.jwt.claim.sub', :'m', false);
set role authenticated;
select public.respond_to_match(:'mt', 'in');
reset role;
select set_config('request.jwt.claim.sub', :'a', false);
set role authenticated;
select public.respond_to_match(:'mt', 'out');
reset role;

select set_config('request.jwt.claim.sub', :'o', false);
set role authenticated;
select test.fails(format('insert into ratings (group_id, match_id, rated_player_id, rated_by, attendance_score, behavior_score) values (%L, %L, %L, %L, 5, 5)', :'g', :'mt', :'m', :'o'), 'row-level security', 'nobody rates before the match is played');
reset role;

update bookings set status = 'approved' where id = (select booking_id from group_matches where id = :'mt');
update field_slots set date = :'today'::date - 1 where id = :'s1';
select public.expire_stale_applications();

select set_config('request.jwt.claim.sub', :'o', false);
set role authenticated;
insert into ratings (group_id, match_id, rated_player_id, rated_by, attendance_score, behavior_score)
  values (:'g', :'mt', :'m', :'o', 5, 4);
select test.fails(format('insert into ratings (group_id, match_id, rated_player_id, rated_by, attendance_score, behavior_score) values (%L, %L, %L, %L, 5, 5)', :'g', :'mt', :'m', :'o'), 'ratings_match_unique', 'a second rating for the same match is refused');
select test.fails(format('insert into ratings (group_id, match_id, rated_player_id, rated_by, attendance_score, behavior_score) values (%L, %L, %L, %L, 5, 5)', :'g', :'mt', :'o', :'o'), 'row-level security', 'nobody rates themselves');
reset role;
select set_config('request.jwt.claim.sub', :'a', false);
set role authenticated;
select test.fails(format('insert into ratings (group_id, match_id, rated_player_id, rated_by, attendance_score, behavior_score) values (%L, %L, %L, %L, 5, 5)', :'g', :'mt', :'m', :'a'), 'row-level security', 'a player who was Out cannot rate');
reset role;
select test.ok((select count(*) from ratings where match_id = :'mt') = 1, 'one rating stands');

-- A deleted group's chat refuses new messages, even from its owner.
select set_config('request.jwt.claim.sub', :'o', false);
set role authenticated;
select public.delete_group(:'g', 'Chat group');
select test.fails(format('insert into messages (conversation_id, sender_id, body) values (%L, %L, %L)', :'cid', :'o', 'Anyone?'), 'row-level security', 'a deleted group''s chat is read only');
reset role;
select test.ok((select count(*) from messages where conversation_id = :'cid' and kind = 'event' and body like 'This group was closed%') = 1, 'deleting posts one closing event');
select test.ok((select count(*) from messages where conversation_id = :'cid' and kind = 'event' and body like '% left|%') = 0, 'deleting does not announce everyone leaving');
