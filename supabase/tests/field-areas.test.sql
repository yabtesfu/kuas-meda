\set ON_ERROR_STOP on

select test.operator('Area Operator') as op \gset
select test.admin('Area Admin') as boss \gset

insert into fields (operator_id, name, location_name, sub_city, price_per_hour)
  values (:'op', 'Area Pitch', 'Ayat', 'Lemi Kura', 1200) returning id as field \gset

select test.ok((select area is null from fields where id = :'field'), 'a field starts with no area');

select set_config('request.jwt.claim.sub', :'boss', false);
set role authenticated;
update fields set area = 'ayat-49' where id = :'field';
reset role;
select test.ok((select area = 'ayat-49' from fields where id = :'field'), 'an admin sets the area');

select test.fails(format('update fields set area = %L where id = %L', 'Ayat 49', :'field'), 'fields_area_slug', 'an area is a lowercase slug');

select set_config('request.jwt.claim.sub', :'op', false);
set role authenticated;
update fields set area = 'cmc' where id = :'field';
reset role;
select test.ok((select area = 'ayat-49' from fields where id = :'field'), 'the operator cannot move the field to another area');

select 'field-areas: ok';
