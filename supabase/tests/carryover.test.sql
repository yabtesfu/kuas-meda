\set ON_ERROR_STOP on
-- What the migration made of the old style data in carryover.before.sql
-- (after running twice).

select id as g_open from groups where title = 'Old open' \gset
select id as g_done from groups where title = 'Old done' \gset
select id as g_cancel from groups where title = 'Old cancelled' \gset
select id as twice from profiles where full_name = 'Old Twice' \gset

select test.ok((select status from groups where id = :'g_open') = 'recruiting', 'open becomes recruiting');
select test.ok((select status from groups where id = :'g_done') = 'closed', 'completed becomes closed');
select test.ok((select status from groups where id = :'g_cancel') = 'closed', 'cancelled becomes closed');

select test.ok((select count(*) from group_matches where group_id = :'g_open') = 1, 'the open group has exactly one match after two runs');
select test.ok((select status from group_matches where group_id = :'g_open') = 'scheduled', 'its future match is scheduled');
select test.ok((select gm.booking_id = b.id from group_matches gm join bookings b on b.group_id = gm.group_id where gm.group_id = :'g_open'), 'the match is linked to its booking');
select test.ok((select status from group_matches where group_id = :'g_done') = 'played', 'the completed group''s match is played');
select test.ok((select status from group_matches where group_id = :'g_cancel') = 'cancelled', 'the cancelled group''s match is cancelled');

select test.ok((select count(*) from match_responses r join group_matches gm on gm.id = r.match_id where gm.group_id = :'g_done' and r.response = 'in') = 3, 'everyone in the played match is marked In');
select test.ok((select r.match_id = gm.id from ratings r join group_matches gm on gm.group_id = r.group_id where r.group_id = :'g_done'), 'the old rating carries its match');
select test.ok((select count(*) from group_members where player_id = :'twice' and status = 'active') = 1, 'the player stays only in the group that is still going');
select id as rater from profiles where full_name = 'Old Rater' \gset
select test.ok((select count(*) from group_members where player_id = :'rater' and status = 'active') = 0, 'a finished group frees its members');
select test.ok((select count(*) from group_members m join groups g on g.id = m.group_id where g.title = 'Old done' and m.status = 'left') = 3, 'all of the finished group''s members are marked left');
select test.ok((select count(*) from messages where kind = 'event' and body like '%left|%') = 0, 'freeing them posts nothing in the chat');
select test.ok((select gm.status from group_matches gm join groups g on g.id = gm.group_id where g.title = 'Old shared A') = 'scheduled', 'the booked group keeps the shared slot');
select test.ok((select count(*) from group_matches gm join groups g on g.id = gm.group_id where g.title = 'Old shared B') = 0, 'the other group on that slot gets no match');
select test.ok((select count(*) from messages where kind = 'callup' and ref_id in (select id from group_matches where group_id in (:'g_open', :'g_done', :'g_cancel'))) = 0, 'carrying over posts no call ups');

-- Another player's page reads matches, not memberships.
select test.player('Page Viewer') as viewer \gset
select set_config('request.jwt.claim.sub', :'viewer', false);
set role authenticated;
select public.get_player_page(:'twice') as page \gset
reset role;
select test.ok((:'page'::jsonb -> 'card' ->> 'matches_played')::int = 1, 'the page counts one played match');
select test.ok((select count(*) from jsonb_array_elements(:'page'::jsonb -> 'matches') e where e ->> 'status' = 'upcoming') = 1, 'the page lists one upcoming match');
select test.ok((select count(*) from jsonb_array_elements(:'page'::jsonb -> 'matches') e where e ->> 'status' = 'attended') = 1, 'the page lists one attended match');
select test.ok((select bool_and(e ? 'match_id') from jsonb_array_elements(:'page'::jsonb -> 'matches') e), 'each row names its match');
