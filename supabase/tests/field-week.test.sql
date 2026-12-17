\set ON_ERROR_STOP on

select test.operator('Week Operator') as op \gset
select test.player('Week Player') as pl \gset

insert into fields (operator_id, name, location_name, sub_city, price_per_hour)
  values (:'op', 'Week Pitch', 'Bole', 'Bole', 1000) returning id as field \gset
insert into fields (operator_id, name, location_name, sub_city, price_per_hour, status)
  values (:'op', 'Hidden Pitch', 'Yeka', 'Yeka', 900, 'unavailable') returning id as hidden \gset

insert into field_slots (field_id, date, start_time, end_time, price, status) values
  (:'field', current_date + 2, '17:00', '18:00', 1000, 'available'),
  (:'field', current_date + 2, '18:00', '19:00', 1000, 'booked'),
  (:'field', current_date + 2, '19:00', '20:00', 1000, 'blocked'),
  (:'field', current_date - 2, '17:00', '18:00', 1000, 'available'),
  (:'field', current_date + 9, '17:00', '18:00', 1000, 'available'),
  (:'hidden', current_date + 2, '17:00', '18:00', 900, 'available');

set role anon;
select test.ok((select count(*) = 3 from public.field_week(:'field')), 'a guest sees the three hours of the coming week');
select test.ok((select array_agg(status order by start_time) = array['available', 'booked', 'blocked'] from public.field_week(:'field')),
  'each hour carries its status, so taken and blocked hours can be drawn');
select test.ok((select count(*) = 1 from field_slots where field_id = :'field' and date = current_date + 2),
  'a guest still reads only open hours from the table itself');
select test.ok((select count(*) = 0 from public.field_week(:'hidden')), 'an unlisted field shows no week');
reset role;

select set_config('request.jwt.claim.sub', :'pl', false);
set role authenticated;
select test.ok((select count(*) = 3 from public.field_week(:'field')), 'a player sees the same week');
reset role;
