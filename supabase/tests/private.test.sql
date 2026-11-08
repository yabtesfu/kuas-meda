\set ON_ERROR_STOP on
-- Ban details, account status and the username change date are read only by
-- the person and platform admins, written only by admins, and still drive
-- every ban check.

select test.ok(not exists (select 1 from information_schema.columns
  where table_schema = 'public' and table_name = 'profiles'
    and column_name in ('account_status', 'ban_reason', 'banned_at', 'banned_by', 'username_changed_at')),
  'profiles carries none of the private columns');

select id as banned from profiles where full_name = 'Priv Banned' \gset
select id as renamed from profiles where full_name = 'Priv Renamed' \gset
select id as judge from profiles where full_name = 'Priv Judge' \gset
select test.ok((select account_status = 'banned' and ban_reason = 'Fights at the pitch' and banned_by = :'judge'
  from profile_private where id = :'banned'), 'an existing ban moved over intact');
select test.ok((select username_changed_at is not null from profile_private where id = :'renamed'), 'an existing username date moved over');

select test.player('Priv Self') as me \gset
select test.player('Priv Other') as other \gset
select test.admin('Priv Admin') as k \gset
select test.ok((select account_status from profile_private where id = :'me') = 'active', 'a new profile gets an active private row');

-- Reading
select set_config('request.jwt.claim.sub', :'other', false);
set role authenticated;
select test.ok((select count(*) from profile_private where id = :'banned') = 0, 'another player cannot read someone''s ban');
select test.ok((select count(*) from profile_private where id = :'other') = 1, 'a player reads their own private row');
reset role;
select set_config('request.jwt.claim.sub', :'k', false);
set role authenticated;
select test.ok((select count(*) from profile_private where id = :'banned') = 1, 'a platform admin reads it');
reset role;

-- Writing: never your own status.
select set_config('request.jwt.claim.sub', :'banned', false);
set role authenticated;
update profile_private set account_status = 'active', ban_reason = null where id = :'banned';
select test.ok(public.is_banned(), 'a banned player stays banned and is_banned() still sees it');
reset role;
select test.ok((select account_status from profile_private where id = :'banned') = 'banned', 'a player cannot unban themselves');

-- An admin bans, and the ban takes effect everywhere.
select set_config('request.jwt.claim.sub', :'k', false);
set role authenticated;
update profile_private set account_status = 'banned', ban_reason = 'Abuse', banned_at = now(), banned_by = :'k' where id = :'other';
reset role;
select set_config('request.jwt.claim.sub', :'other', false);
set role authenticated;
select test.ok(public.is_banned(), 'an admin''s ban is seen by is_banned()');
select test.fails(format('insert into groups (created_by, title, max_players, status) values (%L, %L, 10, %L)', :'other', 'Nope', 'recruiting'), 'row-level security', 'a banned player cannot create a group');
reset role;

select set_config('request.jwt.claim.sub', :'me', false);
set role authenticated;
select test.ok((select count(*) from public.search_players('Priv')) >= 1, 'search still works');
select test.ok(not exists (select 1 from public.search_players('Priv Other') r where r.id = :'other'), 'search leaves banned players out');
reset role;

-- The username clock is kept by the database.
select set_config('request.jwt.claim.sub', :'me', false);
set role authenticated;
update profiles set username = 'priv_self_two' where id = :'me';
select test.ok((select username_changed_at > now() - interval '1 minute' from profile_private where id = :'me'), 'changing a username starts the clock');
select test.fails(format('update profiles set username = %L where id = %L', 'priv_self_three', :'me'), 'username cooldown', 'a second change within 15 days is refused');
reset role;
