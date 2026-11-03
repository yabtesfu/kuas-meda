\set ON_ERROR_STOP on
-- Invites, and what an acceptance does to a player's other applications and
-- invites.

select test.player('Iris Owner') as o \gset
select test.player('Ivan Friend') as fr \gset
select test.player('Ines Nofriend') as nf \gset
select test.player('Pia Picky') as pp \gset
select test.player('Otto Two') as o2 \gset
select test.player('Olga Three') as o3 \gset
select test.player('Omar Four') as o4 \gset
select test.player('Sid Stranger') as s \gset
select test.player('Ray Rejected') as rj \gset
select test.operator('Ike Operator') as p \gset

insert into fields (name, location_name, sub_city, operator_id)
  values ('Invite Court', 'Yeka road', 'Yeka', :'p') returning id as f \gset
insert into groups (field_id, created_by, title, max_players, status) values (:'f', :'o', 'Invite one', 10, 'recruiting') returning id as g1 \gset
insert into groups (field_id, created_by, title, max_players, status) values (:'f', :'o2', 'Invite two', 10, 'recruiting') returning id as g2 \gset
insert into groups (field_id, created_by, title, max_players, status) values (:'f', :'o3', 'Invite three', 10, 'recruiting') returning id as g3 \gset
insert into groups (field_id, created_by, title, max_players, status) values (:'f', :'o4', 'Invite four', 10, 'recruiting') returning id as g4 \gset
insert into group_members (group_id, player_id, role_in_group) values
  (:'g1', :'o', 'captain'), (:'g2', :'o2', 'captain'), (:'g3', :'o3', 'captain'), (:'g4', :'o4', 'captain');

insert into friendships (requester_id, addressee_id, status) values
  (:'o', :'fr', 'accepted'), (:'o4', :'pp', 'accepted'), (:'o', :'o2', 'accepted');

-- Invites need a friendship and a groupless player.
select set_config('request.jwt.claim.sub', :'o', false);
set role authenticated;
select test.fails(format('select public.invite_to_group(%L::uuid, %L::uuid)', :'g1', :'nf'), 'not friends', 'a non friend cannot be invited');
select test.fails(format('select public.invite_to_group(%L::uuid, %L::uuid)', :'g1', :'o2'), 'already in a group', 'a player with a group cannot be invited');
select public.invite_to_group(:'g1', :'fr') as inv1 \gset
reset role;
select test.ok((select status from group_invites where id = :'inv1') = 'pending', 'the invite is pending');
select test.ok((select count(*) from notifications where user_id = :'fr' and kind = 'group_invite' and ref_id = :'inv1') = 1, 'the invitee is notified once');

select set_config('request.jwt.claim.sub', :'s', false);
set role authenticated;
select test.ok((select count(*) from group_invites where id = :'inv1') = 0, 'a stranger cannot read the invite');
select test.fails(format('select public.respond_to_invite(%L::uuid, true)', :'inv1'), 'not allowed', 'only the invitee answers');
reset role;

select set_config('request.jwt.claim.sub', :'fr', false);
set role authenticated;
select test.ok((select count(*) from group_invites where id = :'inv1') = 1, 'the invitee can read the invite');
select public.respond_to_invite(:'inv1', true);
reset role;
select test.ok((select status from group_members where group_id = :'g1' and player_id = :'fr') = 'active', 'accepting the invite joins the group');
select test.ok((select status from group_invites where id = :'inv1') = 'accepted', 'the invite is accepted');

select set_config('request.jwt.claim.sub', :'o', false);
set role authenticated;
select test.fails(format('select public.invite_to_group(%L::uuid, %L::uuid)', :'g1', :'fr'), 'already a member', 'a member cannot be invited again');
reset role;

-- One acceptance withdraws the rest.
insert into group_applications (group_id, player_id) values (:'g1', :'pp') returning id as a1 \gset
insert into group_applications (group_id, player_id) values (:'g2', :'pp') returning id as a2 \gset
insert into group_applications (group_id, player_id) values (:'g3', :'pp') returning id as a3 \gset
select set_config('request.jwt.claim.sub', :'o4', false);
set role authenticated;
select public.invite_to_group(:'g4', :'pp') as inv4 \gset
reset role;
select set_config('request.jwt.claim.sub', :'o', false);
set role authenticated;
select public.respond_to_application(:'a1', true);
reset role;
select test.ok((select status from group_applications where id = :'a2') = 'withdrawn', 'the second application is withdrawn');
select test.ok((select status from group_applications where id = :'a3') = 'withdrawn', 'the third application is withdrawn');
select test.ok((select status from group_invites where id = :'inv4') = 'declined', 'the other invite is declined');
select test.ok((select count(*) from notifications where user_id = :'o2' and kind = 'application_withdrawn' and ref_id = :'g2') = 1, 'the second owner is told');
select test.ok((select count(*) from notifications where user_id = :'o3' and kind = 'application_withdrawn' and ref_id = :'g3') = 1, 'the third owner is told');
select test.ok((select count(*) from notifications where user_id = :'pp' and kind = 'application_accepted' and ref_id = :'g1') = 1, 'the player is told they are in');

-- A player in a group cannot apply elsewhere.
select set_config('request.jwt.claim.sub', :'pp', false);
set role authenticated;
select test.fails(format('insert into group_applications (group_id, player_id) values (%L, %L)', :'g2', :'pp'), 'row-level security', 'a member cannot apply to another group');
select test.fails(format('select public.respond_to_invite(%L::uuid, true)', :'inv4'), 'invite already answered', 'a declined invite cannot be accepted');
reset role;

-- A declined applicant is told.
insert into group_applications (group_id, player_id) values (:'g1', :'rj') returning id as a5 \gset
select set_config('request.jwt.claim.sub', :'o', false);
set role authenticated;
select public.respond_to_application(:'a5', false);
reset role;
select test.ok((select count(*) from notifications where user_id = :'rj' and kind = 'application_declined' and ref_id = :'g1') = 1, 'a declined applicant is told');

-- Re-inviting a declined player resets the invite; cancelling withdraws it.
update group_members set status = 'left' where group_id = :'g1' and player_id = :'pp';
select set_config('request.jwt.claim.sub', :'o4', false);
set role authenticated;
select public.invite_to_group(:'g4', :'pp') as inv4b \gset
reset role;
select test.ok(:'inv4b'::uuid = :'inv4'::uuid and (select status from group_invites where id = :'inv4') = 'pending', 're-inviting resets the same invite to pending');
select set_config('request.jwt.claim.sub', :'o4', false);
set role authenticated;
select public.cancel_invite(:'inv4');
reset role;
select test.ok((select status from group_invites where id = :'inv4') = 'cancelled', 'the owner cancelled the invite');
select test.ok((select count(*) from notifications where kind = 'group_invite' and ref_id = :'inv4') = 0, 'a cancelled invite leaves no bell row');
