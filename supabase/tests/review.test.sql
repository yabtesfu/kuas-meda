\set ON_ERROR_STOP on
-- Findings from the final review: group admins read applications, operators
-- follow the fields a group plays on, nobody removes an owner who still has
-- members, and a saved rating cannot be pointed elsewhere.

select test.player('Rev Owner') as o \gset
select test.player('Rev Admin') as a \gset
select test.player('Rev Member') as m \gset
select test.player('Rev Applicant') as ap \gset
select test.operator('Rev Home Op') as ph \gset
select test.operator('Rev Away Op') as pa \gset
select test.admin('Rev Platform') as k \gset

insert into fields (name, location_name, sub_city, operator_id)
  values ('Rev Home', 'Home road', 'Bole', :'ph') returning id as fh \gset
insert into fields (name, location_name, sub_city, operator_id)
  values ('Rev Away', 'Away road', 'Yeka', :'pa') returning id as fa \gset
insert into field_slots (field_id, date, start_time, end_time)
  values (:'fa', current_date + 9, '18:00', '19:00') returning id as sa \gset
insert into field_slots (field_id, date, start_time, end_time, status)
  values (:'fh', current_date - 3, '18:00', '19:00', 'booked') returning id as sp \gset

insert into groups (field_id, created_by, title, max_players, status)
  values (:'fh', :'o', 'Rev group', 10, 'recruiting') returning id as g \gset
insert into group_members (group_id, player_id, role_in_group) values
  (:'g', :'o', 'captain'), (:'g', :'a', 'admin'), (:'g', :'m', 'player');
insert into group_applications (group_id, player_id) values (:'g', :'ap') returning id as app \gset

-- A group admin sees the applications they are meant to answer.
select set_config('request.jwt.claim.sub', :'a', false);
set role authenticated;
select test.ok((select count(*) from group_applications where group_id = :'g') = 1, 'a group admin reads the group''s applications');
reset role;

-- The owner answers through respond_to_application, not a bare update.
select set_config('request.jwt.claim.sub', :'o', false);
set role authenticated;
update group_applications set status = 'accepted' where id = :'app';
reset role;
select test.ok((select status from group_applications where id = :'app') = 'pending', 'a direct status update by the owner changes nothing');

-- The group books on another operator's field: that operator sees it.
select set_config('request.jwt.claim.sub', :'o', false);
set role authenticated;
select public.book_group_match(:'g', :'sa') as mid \gset
reset role;
select set_config('request.jwt.claim.sub', :'pa', false);
set role authenticated;
select test.ok((select count(*) from groups where id = :'g') = 1, 'the away field''s operator reads the group');
select test.ok((select count(*) from group_matches where id = :'mid') = 1, 'the away field''s operator reads the match');
reset role;

-- An operator reinstates only the players they removed themselves.
select set_config('request.jwt.claim.sub', :'o', false);
set role authenticated;
select public.remove_member(:'g', :'m', 'no show twice');
reset role;
select set_config('request.jwt.claim.sub', :'ph', false);
set role authenticated;
select test.fails(format('select public.reinstate_member(%L, %L)', :'g', :'m'), 'not allowed', 'an operator cannot undo the owner''s removal');
reset role;
select set_config('request.jwt.claim.sub', :'pa', false);
set role authenticated;
select public.remove_member(:'g', :'a', 'unpaid at the pitch');
select public.reinstate_member(:'g', :'a');
reset role;
select test.ok((select status from group_members where group_id = :'g' and player_id = :'a') = 'active', 'an operator undoes their own removal');

-- Nobody removes the owner while the group still has members.
select set_config('request.jwt.claim.sub', :'k', false);
set role authenticated;
select test.fails(format('select public.remove_member(%L, %L, %L)', :'g', :'o', 'ruling'), 'close the group instead', 'a platform admin cannot leave a group without an owner');
reset role;

-- A saved rating keeps who it is about and which match it is for.
insert into group_matches (group_id, slot_id, status, created_by) values (:'g', :'sp', 'played', :'o') returning id as pm \gset
insert into match_responses (match_id, player_id, response) values (:'pm', :'o', 'in'), (:'pm', :'a', 'in');
select set_config('request.jwt.claim.sub', :'a', false);
set role authenticated;
insert into ratings (group_id, match_id, rated_player_id, rated_by, attendance_score, behavior_score, teamwork_score, payment_score)
  values (:'g', :'pm', :'o', :'a', 4, 4, 4, 4);
select test.fails(format('update ratings set rated_player_id = %L where rated_by = %L', :'a', :'a'), 'rating', 'a rating cannot be turned on its author');
select test.fails(format('update ratings set rated_player_id = %L where rated_by = %L', :'m', :'a'), 'rating', 'a rating cannot be moved to another player');
update ratings set behavior_score = 5 where rated_by = :'a';
reset role;
select test.ok((select behavior_score from ratings where rated_by = :'a') = 5, 'the author can still change the scores');
