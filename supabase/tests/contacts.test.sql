\set ON_ERROR_STOP on
-- Who reads a phone number: the person, platform admins, friends, and the
-- owner and admins of a group the person plays in. Never an operator's
-- number for players, and nobody learns who is friends with whom.

select test.ok(not exists (select 1 from information_schema.columns
  where table_schema = 'public' and table_name = 'profiles' and column_name = 'phone_number'),
  'profiles no longer carries a phone number');
select test.ok((select c.phone_number from profile_contacts c join profiles p on p.id = c.id
  where p.full_name = 'Phone Keeper') = '+251911000001', 'an existing phone moved to contacts');

select test.player('Con Owner') as o \gset
select test.player('Con Admin') as a \gset
select test.player('Con Member') as m \gset
select test.player('Con Friend') as f \gset
select test.player('Con Stranger') as s \gset
select test.operator('Con Operator') as p \gset
select test.admin('Con Platform') as k \gset

insert into fields (name, location_name, sub_city, operator_id)
  values ('Con Court', 'Con road', 'Bole', :'p') returning id as fld \gset
insert into groups (field_id, created_by, title, max_players, status)
  values (:'fld', :'o', 'Con group', 10, 'recruiting') returning id as g \gset
insert into group_members (group_id, player_id, role_in_group) values
  (:'g', :'o', 'captain'), (:'g', :'a', 'admin'), (:'g', :'m', 'player'), (:'g', :'s', 'player');
insert into friendships (requester_id, addressee_id, status) values (:'f', :'m', 'accepted');
insert into profile_contacts (id, phone_number) values (:'m', '+251911000002'), (:'p', '+251911000003');

create or replace function test.sees(viewer uuid, target uuid) returns boolean
language plpgsql as $$
declare n int;
begin
  perform set_config('request.jwt.claim.sub', viewer::text, true);
  set local role authenticated;
  select count(*) into n from public.profile_contacts where id = target;
  reset role;
  return n = 1;
end $$;

begin;
select test.ok(test.sees(:'m', :'m'), 'a player reads their own phone');
select test.ok(test.sees(:'o', :'m'), 'the group owner reads a member''s phone');
select test.ok(test.sees(:'a', :'m'), 'a group admin reads a member''s phone');
select test.ok(test.sees(:'f', :'m'), 'a friend reads the phone');
select test.ok(test.sees(:'k', :'m'), 'a platform admin reads the phone');
select test.ok(not test.sees(:'s', :'m'), 'a plain member who is not a friend does not');
select test.ok(not test.sees(:'p', :'m'), 'the field''s operator does not');
select test.ok(not test.sees(:'m', :'p'), 'a player never reads an operator''s phone');
select test.ok(not test.sees(:'o', :'p'), 'not even a group owner on the operator''s field');
select test.ok(test.sees(:'p', :'p'), 'the operator reads their own phone');
select test.ok(test.sees(:'k', :'p'), 'a platform admin reads the operator''s phone');
commit;

-- Writing: your own number only.
select set_config('request.jwt.claim.sub', :'s', false);
set role authenticated;
insert into profile_contacts (id, phone_number) values (:'s', '+251911000004');
update profile_contacts set phone_number = '+251900000000' where id = :'m';
select test.fails(format('insert into profile_contacts (id, phone_number) values (%L, %L)', :'o', '+1'), 'row-level security', 'nobody writes another player''s phone');
reset role;
select test.ok((select phone_number from profile_contacts where id = :'s') = '+251911000004', 'a player saves their own phone');
select test.ok((select phone_number from profile_contacts where id = :'m') = '+251911000002', 'an update to someone else''s phone changes nothing');

-- Friendships stay between the two players, and admins.
select set_config('request.jwt.claim.sub', :'s', false);
set role authenticated;
select test.ok((select count(*) from friendships where :'m' in (requester_id, addressee_id)) = 0, 'a stranger cannot list someone''s friends');
select test.fails(format('select public.are_friends(%L, %L)', :'f', :'m'), 'permission denied', 'nobody can ask whether two others are friends');
reset role;
select set_config('request.jwt.claim.sub', :'k', false);
set role authenticated;
select test.ok((select count(*) from friendships where :'m' in (requester_id, addressee_id)) = 1, 'a platform admin reads friendships');
reset role;
