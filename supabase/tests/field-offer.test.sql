\set ON_ERROR_STOP on

select test.operator('Offer Operator') as op \gset
select test.admin('Offer Admin') as boss \gset

insert into fields (operator_id, name, location_name, sub_city, price_per_hour, field_type)
  values (:'op', 'Offer Pitch', 'Kebena', 'Arada', 1200, '7v7') returning id as field \gset

select test.ok((select field_sizes = '{}' and price_per_day is null from fields where id = :'field'), 'a field starts with no extra sizes or prices');

select set_config('request.jwt.claim.sub', :'boss', false);
set role authenticated;
update fields set field_sizes = '{5v5,6v6,7v7}', price_per_player = 100, price_per_day = 9000 where id = :'field';
reset role;
select test.ok((select field_sizes = '{5v5,6v6,7v7}'::field_type[] and price_per_day = 9000 from fields where id = :'field'), 'an admin sets the sizes and prices');

select test.fails(format('update fields set price_per_month = -1 where id = %L', :'field'), 'price_per_month', 'a price is never negative');

select set_config('request.jwt.claim.sub', :'op', false);
set role authenticated;
update fields set field_sizes = '{11v11}', price_per_day = 1, status = 'out_of_service' where id = :'field';
reset role;
select test.ok((select field_sizes = '{5v5,6v6,7v7}'::field_type[] and price_per_day = 9000 from fields where id = :'field'), 'the operator cannot change the sizes or prices');
select test.ok((select status = 'out_of_service' from fields where id = :'field'), 'the operator still changes the status');

select 'field-offer: ok';
