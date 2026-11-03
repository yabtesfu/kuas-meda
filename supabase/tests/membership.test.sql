\set ON_ERROR_STOP on
-- Membership in a lasting group: capacity, one group at a time, leaving with
-- a due, roles, ownership, deleting. Seeds run as the superuser; each act
-- switches to the authenticated role with a player's id.

select test.player('Owen Owner') as o \gset
select test.player('Ada Admin') as a \gset
select test.player('Abe Admin') as a2 \gset
select test.player('Mia Member') as m1 \gset
select test.player('Max Member') as m2 \gset
select test.player('Sam Stranger') as s \gset
select test.player('Xavi Other') as x \gset
select test.player('Cara Carried') as c \gset
select test.player('Gus Fourth') as y \gset
select test.operator('Pat Operator') as p \gset
select test.admin('Kim Platform') as k \gset

insert into fields (name, location_name, sub_city, operator_id)
  values ('Bole Court', 'Bole road', 'Bole', :'p') returning id as f \gset

insert into groups (field_id, created_by, title, max_players, status)
  values (:'f', :'o', 'Friday five', 4, 'recruiting') returning id as g \gset
insert into groups (field_id, created_by, title, max_players, status)
  values (:'f', :'x', 'Other group', 10, 'recruiting') returning id as g2 \gset
insert into groups (field_id, created_by, title, max_players, status)
  values (:'f', :'s', 'Third group', 10, 'recruiting') returning id as g3 \gset
insert into groups (field_id, created_by, title, max_players, status)
  values (:'f', :'y', 'Fourth group', 10, 'recruiting') returning id as g4 \gset

insert into group_members (group_id, player_id, role_in_group) values
  (:'g', :'o', 'captain'), (:'g', :'a', 'admin'), (:'g', :'a2', 'admin'),
  (:'g2', :'x', 'captain'), (:'g3', :'s', 'captain'), (:'g4', :'y', 'captain');

insert into group_applications (group_id, player_id) values (:'g', :'m1') returning id as app1 \gset
insert into group_applications (group_id, player_id) values (:'g', :'m2') returning id as app2 \gset

-- A player carried over in two groups from before the rule existed.
alter table group_members disable trigger group_members_guard;
insert into group_members (group_id, player_id) values (:'g2', :'c'), (:'g3', :'c');
alter table group_members enable trigger group_members_guard;
insert into group_applications (group_id, player_id) values (:'g4', :'c') returning id as app4 \gset

select test.ok((select current_players from groups where id = :'g') = 3, 'seeded count is 3');

-- Accepting fills the group and recounts it.
select set_config('request.jwt.claim.sub', :'o', false);
set role authenticated;
select public.respond_to_application(:'app1', true);
reset role;
select test.ok((select status from group_members where group_id = :'g' and player_id = :'m1') = 'active', 'accepted member is active');
select test.ok((select current_players from groups where id = :'g') = 4, 'count is 4 after accepting');
select test.ok((select status from group_applications where id = :'app1') = 'accepted', 'application marked accepted');

select set_config('request.jwt.claim.sub', :'o', false);
set role authenticated;
select test.fails(format('select public.respond_to_application(%L::uuid, true)', :'app2'), 'group full', 'accepting into a full group is refused');
select public.respond_to_application(:'app2', false);
reset role;
select test.ok((select status from group_applications where id = :'app2') = 'rejected', 'declined application marked rejected');

-- One group at a time. (Made by the superuser: the insert policy already
-- refuses a member applying, and joining withdraws earlier applications.)
insert into group_applications (group_id, player_id) values (:'g2', :'m1') returning id as app3 \gset
select set_config('request.jwt.claim.sub', :'x', false);
set role authenticated;
select test.fails(format('select public.respond_to_application(%L::uuid, true)', :'app3'), 'already in a group', 'a member of another group cannot be accepted');
reset role;

select set_config('request.jwt.claim.sub', :'y', false);
set role authenticated;
select test.fails(format('select public.respond_to_application(%L::uuid, true)', :'app4'), 'already in a group', 'a carried over player in two groups cannot join a third');
reset role;
update group_members set removal_reason = 'touched' where group_id = :'g2' and player_id = :'c';
select test.ok((select count(*) from group_members where player_id = :'c' and status = 'active') = 2, 'carried over player keeps both groups');

-- Only the owner and admins decide applications.
insert into group_applications (group_id, player_id) values (:'g', :'s') returning id as app5 \gset
select set_config('request.jwt.claim.sub', :'m1', false);
set role authenticated;
select test.fails(format('select public.respond_to_application(%L::uuid, false)', :'app5'), 'not allowed', 'a plain member cannot decide applications');
reset role;

-- What an admin can and cannot do.
select set_config('request.jwt.claim.sub', :'a', false);
set role authenticated;
select test.fails(format('select public.remove_member(%L::uuid, %L::uuid, %L)', :'g', :'o', 'x'), 'not allowed', 'an admin cannot remove the owner');
select test.fails(format('select public.remove_member(%L::uuid, %L::uuid, %L)', :'g', :'a2', 'x'), 'not allowed', 'an admin cannot remove another admin');
select public.remove_member(:'g', :'m1', 'Late twice');
select test.fails(format('select public.set_member_role(%L::uuid, %L::uuid, %L)', :'g', :'a2', 'player'), 'not allowed', 'an admin cannot change roles');
reset role;
select test.ok((select status from group_members where group_id = :'g' and player_id = :'m1') = 'removed', 'admin removed a member');
select test.ok((select removal_reason from group_members where group_id = :'g' and player_id = :'m1') = 'Late twice', 'the removal reason is kept');
select test.ok((select current_players from groups where id = :'g') = 3, 'count is 3 after the removal');

select set_config('request.jwt.claim.sub', :'o', false);
set role authenticated;
select test.fails(format('select public.remove_member(%L::uuid, %L::uuid, %L)', :'g', :'a', ''), 'reason', 'a removal needs a reason');
select public.set_member_role(:'g', :'a2', 'player');
reset role;
select test.ok((select role_in_group from group_members where group_id = :'g' and player_id = :'a2') = 'player', 'the owner demoted an admin');

-- Leaving: refused with an unpaid due, allowed once it is paid.
insert into group_dues (group_id, field_id, player_id, period_month, amount, status)
  values (:'g', :'f', :'a2', '2026-11-01', 1334, 'unpaid');
select set_config('request.jwt.claim.sub', :'a2', false);
set role authenticated;
select test.fails(format('select public.leave_group(%L::uuid)', :'g'), 'unpaid due: 1334 2026-11', 'leaving with an unpaid due is refused');
reset role;
update group_dues set status = 'paid' where group_id = :'g' and player_id = :'a2';
select set_config('request.jwt.claim.sub', :'a2', false);
set role authenticated;
select public.leave_group(:'g');
select test.fails(format('select public.leave_group(%L::uuid)', :'g'), 'not a member', 'leaving twice is refused');
reset role;
select test.ok((select status from group_members where group_id = :'g' and player_id = :'a2') = 'left', 'a paid up member left');
select test.ok((select current_players from groups where id = :'g') = 2, 'count is 2 after leaving');

-- The owner hands over before leaving.
select set_config('request.jwt.claim.sub', :'o', false);
set role authenticated;
select test.fails(format('select public.leave_group(%L::uuid)', :'g'), 'owner must hand over first', 'the owner cannot leave with members');
reset role;

-- A platform admin reinstates; a stranger and the field's operator cannot
-- undo a group admin's removal.
select set_config('request.jwt.claim.sub', :'s', false);
set role authenticated;
select test.fails(format('select public.reinstate_member(%L::uuid, %L::uuid)', :'g', :'m1'), 'not allowed', 'a stranger cannot reinstate');
reset role;
select set_config('request.jwt.claim.sub', :'p', false);
set role authenticated;
select test.fails(format('select public.reinstate_member(%L::uuid, %L::uuid)', :'g', :'m1'), 'not allowed', 'the operator cannot undo a group admin''s removal');
reset role;
select set_config('request.jwt.claim.sub', :'k', false);
set role authenticated;
select public.reinstate_member(:'g', :'m1');
reset role;
select test.ok((select status from group_members where group_id = :'g' and player_id = :'m1') = 'active', 'a platform admin reinstated a member');
select test.ok((select current_players from groups where id = :'g') = 3, 'count is 3 after reinstating');

-- Ownership goes to an admin only.
select set_config('request.jwt.claim.sub', :'o', false);
set role authenticated;
select test.fails(format('select public.transfer_group_ownership(%L::uuid, %L::uuid)', :'g', :'m1'), 'not allowed', 'ownership only goes to an admin');
select public.transfer_group_ownership(:'g', :'a');
reset role;
select test.ok((select role_in_group from group_members where group_id = :'g' and player_id = :'a') = 'captain', 'the admin is now the owner');
select test.ok((select role_in_group from group_members where group_id = :'g' and player_id = :'o') = 'admin', 'the old owner is now an admin');
select test.ok((select created_by from groups where id = :'g') = :'a'::uuid, 'groups.created_by follows the owner');

-- A platform admin can act on any group.
select set_config('request.jwt.claim.sub', :'k', false);
set role authenticated;
select public.remove_member(:'g', :'m1', 'Platform review');
reset role;
select test.ok((select status from group_members where group_id = :'g' and player_id = :'m1') = 'removed', 'a platform admin removed a member');

-- Deleting needs the exact title, then frees everyone.
select set_config('request.jwt.claim.sub', :'o', false);
set role authenticated;
select test.fails(format('select public.delete_group(%L::uuid, %L)', :'g', 'Friday five'), 'not allowed', 'an admin who is not the owner cannot delete');
reset role;
select set_config('request.jwt.claim.sub', :'a', false);
set role authenticated;
select test.fails(format('select public.delete_group(%L::uuid, %L)', :'g', 'friday 5'), 'title does not match', 'a wrong title is refused');
select public.delete_group(:'g', 'Friday five');
reset role;
select test.ok((select status from groups where id = :'g') = 'deleted', 'the group is deleted');
select test.ok((select deleted_at is not null and deleted_by = :'a'::uuid from groups where id = :'g'), 'deleted_at and deleted_by are set');
select test.ok((select count(*) from group_members where group_id = :'g' and status = 'active') = 0, 'no active members remain');
select test.fails(format('insert into group_members (group_id, player_id) values (%L, %L)', :'g', :'m2'), 'group deleted', 'nobody joins a deleted group');

-- Direct writes stay closed to players.
select set_config('request.jwt.claim.sub', :'m2', false);
set role authenticated;
select test.fails(format('insert into group_members (group_id, player_id) values (%L, %L)', :'g2', :'m2'), 'row-level security', 'a player cannot insert a membership directly');
reset role;
