\set ON_ERROR_STOP on
-- Football preferences are the player's own: only they read or write them.
-- Positions take known values only, and a group's positions needed are
-- known positions with whole counts.

select test.player('Pref Self') as me \gset
select test.player('Pref Other') as other \gset

-- Writing and reading your own.
select set_config('request.jwt.claim.sub', :'me', false);
set role authenticated;
insert into player_preferences (player_id, field_size, sub_cities, play_times, max_distance_km)
  values (:'me', '7v7', array['Bole', 'Yeka'], array['evening'], 5);
update profiles set preferred_position = 'midfielder', secondary_position = 'forward' where id = :'me';
select test.ok((select count(*) from player_preferences where player_id = :'me') = 1, 'a player reads their own preferences');
select test.fails(format('insert into player_preferences (player_id) values (%L)', :'other'), 'row-level security', 'a player cannot write another player''s preferences');
select test.fails(format('update profiles set preferred_position = %L where id = %L', 'striker', :'me'), 'profiles_positions_check', 'an unknown position is refused');
select test.fails(format('update player_preferences set play_times = array[%L] where player_id = %L', 'midnight', :'me'), 'check', 'an unknown play time is refused');
select test.fails(format('update player_preferences set max_distance_km = 99 where player_id = %L', :'me'), 'check', 'a travel distance past 30 km is refused');
reset role;

-- Nobody else reads them.
select set_config('request.jwt.claim.sub', :'other', false);
set role authenticated;
select test.ok((select count(*) from player_preferences where player_id = :'me') = 0, 'another player cannot read someone''s preferences');
update player_preferences set max_distance_km = 30 where player_id = :'me';
reset role;
select test.ok((select max_distance_km from player_preferences where player_id = :'me') = 5, 'another player cannot change them');

-- Positions are public on the profile.
select set_config('request.jwt.claim.sub', :'other', false);
set role authenticated;
select test.ok((select preferred_position from profiles where id = :'me') = 'midfielder', 'positions show to other players');
reset role;

-- A group's positions needed.
select test.ok(public.valid_positions_needed('{"goalkeeper": 1, "defender": 2}'::jsonb), 'known positions with whole counts pass');
select test.ok(not public.valid_positions_needed('{"striker": 1}'::jsonb), 'an unknown position fails');
select test.ok(not public.valid_positions_needed('{"goalkeeper": 1.5}'::jsonb), 'a fraction fails');
select test.ok(not public.valid_positions_needed('{"goalkeeper": "one"}'::jsonb), 'a word fails');
select test.ok(not public.valid_positions_needed('[1]'::jsonb), 'a list fails');
