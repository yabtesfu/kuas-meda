\set ON_ERROR_STOP on
-- A banned player and a recent username change, saved on profiles before
-- these details moved to profile_private.
do $$
declare
  banned uuid := test.player('Priv Banned');
  renamed uuid := test.player('Priv Renamed');
  judge uuid := test.admin('Priv Judge');
begin
  update public.profiles
     set account_status = 'banned', ban_reason = 'Fights at the pitch',
         banned_at = now() - interval '2 days', banned_by = judge
   where id = banned;
  update public.profiles set username_changed_at = now() - interval '3 days' where id = renamed;
end $$;
