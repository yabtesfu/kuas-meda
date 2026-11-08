\set ON_ERROR_STOP on
-- The network page's reads: people you may know, groups around you, open
-- matches nearby, and finding someone by their exact phone or email.

select test.player('Net Me') as me \gset
select test.player('Net Friend') as f1 \gset
select test.player('Net Friend Of Friend') as fof \gset
select test.player('Net Mate') as mate \gset
select test.player('Net Area') as area \gset
select test.player('Net Stranger') as stranger \gset
select test.player('Net Nobody') as nobody \gset
select test.player('Net Pending') as pend \gset
select test.player('Net Banned') as banned \gset
select test.player('Net Hidden') as hidden \gset
select test.operator('Net Operator') as op \gset

update profile_private set account_status = 'banned' where id = :'banned';
update profiles set find_by_contact = false where id = :'hidden';
update auth.users set email = 'mate@example.com' where id = :'mate';
insert into profile_contacts (id, phone_number) values (:'mate', '+251911223344'), (:'hidden', '+251922000000'), (:'op', '+251933000000');

insert into fields (name, location_name, sub_city, operator_id) values ('Net Bole', 'r', 'Bole', :'op') returning id as fa \gset
insert into fields (name, location_name, sub_city, operator_id) values ('Net Yeka', 'r', 'Yeka', :'op') returning id as fb \gset
insert into field_slots (field_id, date, start_time, end_time, status) values (:'fa', current_date - 4, '18:00', '19:00', 'booked') returning id as played_slot \gset
insert into field_slots (field_id, date, start_time, end_time, status) values (:'fa', current_date + 4, '18:00', '19:00', 'booked') returning id as area_slot \gset
insert into field_slots (field_id, date, start_time, end_time, status) values (:'fb', current_date + 5, '18:00', '19:00', 'booked') returning id as friend_slot \gset
insert into field_slots (field_id, date, start_time, end_time, status) values (:'fa', current_date + 6, '18:00', '19:00', 'booked') returning id as mine_slot \gset

insert into groups (field_id, created_by, title, max_players, status) values (:'fa', :'me', 'Net Mine', 10, 'recruiting') returning id as g_mine \gset
insert into groups (field_id, created_by, title, max_players, status) values (:'fa', :'area', 'Net Area Group', 10, 'recruiting') returning id as g_area \gset
insert into groups (field_id, created_by, title, max_players, status) values (:'fb', :'f1', 'Net Friend Group', 10, 'recruiting') returning id as g_friend \gset
insert into groups (field_id, created_by, title, max_players, status) values (:'fb', :'stranger', 'Net Old Group', 10, 'recruiting') returning id as g_old \gset
insert into group_members (group_id, player_id, role_in_group) values
  (:'g_mine', :'me', 'captain'), (:'g_mine', :'mate', 'player'),
  (:'g_area', :'area', 'captain'), (:'g_friend', :'f1', 'captain'), (:'g_old', :'stranger', 'captain');
alter table group_members disable trigger group_members_guard;
insert into group_members (group_id, player_id, role_in_group, status) values (:'g_old', :'me', 'player', 'left');
alter table group_members enable trigger group_members_guard;

insert into group_matches (group_id, slot_id, status, created_by) values (:'g_mine', :'played_slot', 'played', :'me') returning id as m_played \gset
insert into match_responses (match_id, player_id, response) values (:'m_played', :'me', 'in'), (:'m_played', :'mate', 'in');
insert into group_matches (group_id, slot_id, status, created_by) values (:'g_area', :'area_slot', 'scheduled', :'area') returning id as m_area \gset
insert into group_matches (group_id, slot_id, status, created_by) values (:'g_friend', :'friend_slot', 'scheduled', :'f1') returning id as m_friend \gset
insert into group_matches (group_id, slot_id, status, created_by) values (:'g_mine', :'mine_slot', 'scheduled', :'me') returning id as m_mine \gset

insert into friendships (requester_id, addressee_id, status) values
  (:'me', :'f1', 'accepted'), (:'f1', :'fof', 'accepted'), (:'pend', :'me', 'pending');

select set_config('request.jwt.claim.sub', :'me', false);
set role authenticated;
create temp table s as select * from public.suggest_players(20);
create temp table g as select * from public.network_groups();
create temp table e as select * from public.network_events();
reset role;

select test.ok((select mutual_friends from s where id = :'fof') = 1, 'a friend of a friend is suggested with one mutual friend');
select test.ok((select played_together from s where id = :'mate') >= 1, 'someone you played with is suggested');
select test.ok((select same_area from s where id = :'area'), 'someone who plays in your area is suggested');
select test.ok(not exists (select 1 from s where id in (:'f1', :'pend', :'me')), 'friends, pending requests and yourself are not suggested');
select test.ok(not exists (select 1 from s where id in (:'banned', :'op')), 'banned players and operators are not suggested');
select test.ok(not exists (select 1 from s where id = :'nobody'), 'a player with nothing in common is not suggested');
select test.ok(exists (select 1 from s where id = :'stranger'), 'the owner of a group you were in is suggested');

select test.ok((select reason from g where id = :'g_friend') = 'friends', 'a friend''s group shows as a friends'' group');
select test.ok((select reason from g where id = :'g_area') = 'area', 'a recruiting group on a field in your area shows');
select test.ok((select reason from g where id = :'g_old') = 'previous', 'a group you left shows as previous');
select test.ok(not exists (select 1 from g where id = :'g_mine'), 'your own group is not listed');

select test.ok(exists (select 1 from e where match_id = :'m_area'), 'an open match in your area is an event');
select test.ok(exists (select 1 from e where match_id = :'m_friend'), 'a friend''s group''s match is an event');
select test.ok(not exists (select 1 from e where match_id = :'m_mine'), 'your own group''s match is not');

-- Exact phone or email lookup.
select set_config('request.jwt.claim.sub', :'me', false);
set role authenticated;
select test.ok((select id from public.find_player_by_contact('0911 22 33 44')) = :'mate', 'a local number finds the player');
select test.ok((select id from public.find_player_by_contact('+251911223344')) = :'mate', 'an international number finds the player');
select test.ok((select id from public.find_player_by_contact('Mate@Example.com')) = :'mate', 'an email finds the player, any case');
select test.ok(not exists (select 1 from public.find_player_by_contact('+251922000000')), 'a player who turned lookup off is not found');
select test.ok(not exists (select 1 from public.find_player_by_contact('+251933000000')), 'an operator is never found by number');
select test.ok(not exists (select 1 from public.find_player_by_contact('0911')), 'a partial number finds nobody');
reset role;

-- Nobody can walk through numbers.
select set_config('request.jwt.claim.sub', :'stranger', false);
set role authenticated;
do $$ begin for i in 1..20 loop perform public.find_player_by_contact('+25190000' || lpad(i::text, 4, '0')); end loop; end $$;
select test.fails('select public.find_player_by_contact(''+251911223344'')', 'too many lookups', 'lookups are capped at 20 an hour');
reset role;

select set_config('request.jwt.claim.sub', :'op', false);
set role authenticated;
select test.ok(not exists (select 1 from public.suggest_players(20)), 'an operator gets no suggestions');
reset role;
