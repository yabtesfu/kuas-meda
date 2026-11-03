\set ON_ERROR_STOP on
select test.ok((select count(*) from public.profiles) >= 0, 'schema loaded');
select test.fails($$select 1/0$$, 'division by zero', 'fails helper');
