\set ON_ERROR_STOP on

select test.player('Event Self') as me \gset
select test.player('Event Other') as other \gset

select set_config('request.jwt.claim.sub', :'me', false);
set role authenticated;
insert into player_events (title, date, start_time, end_time) values ('Training run', current_date, '18:00', '19:00');
insert into player_events (title, date, start_time, end_time) values ('Late game', current_date, '23:00', '00:00');
select test.ok((select count(*) from player_events where player_id = :'me') = 2, 'a player adds and reads their own events');
select test.fails(format('insert into player_events (player_id, title, date, start_time, end_time) values (%L, %L, current_date, %L, %L)', :'other', 'Sneaky', '10:00', '11:00'), 'row-level security', 'a player cannot add an event for someone else');
select test.fails(format('insert into player_events (title, date, start_time, end_time) values (%L, current_date, %L, %L)', 'Backwards', '19:00', '18:00'), 'player_events_times', 'an event cannot end before it starts');
select test.fails(format('insert into player_events (title, date, start_time, end_time) values (%L, current_date, %L, %L)', '  ', '10:00', '11:00'), 'check', 'an empty title is refused');
reset role;

select set_config('request.jwt.claim.sub', :'other', false);
set role authenticated;
select test.ok((select count(*) from player_events where player_id = :'me') = 0, 'nobody else reads them');
delete from player_events where player_id = :'me';
reset role;
select test.ok((select count(*) from player_events where player_id = :'me') = 2, 'nobody else deletes them');

select set_config('request.jwt.claim.sub', :'me', false);
set role authenticated;
delete from player_events where title = 'Late game';
select test.ok((select count(*) from player_events where player_id = :'me') = 1, 'a player deletes their own event');
reset role;
