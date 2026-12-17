create or replace function public.field_week(field uuid)
returns table (id uuid, date date, start_time time, end_time time, price numeric, status text)
language sql
stable
security definer
set search_path = public
as $$
  -- Which hours are open, taken or blocked; never who took them.
  select s.id, s.date, s.start_time, s.end_time, s.price, s.status::text
  from field_slots s
  join fields f on f.id = s.field_id
  where s.field_id = field_week.field
    and f.status <> 'unavailable'
    and s.date between (now() at time zone 'Africa/Addis_Ababa')::date
                   and (now() at time zone 'Africa/Addis_Ababa')::date + 6
  order by s.date, s.start_time;
$$;

revoke all on function public.field_week(uuid) from public;
grant execute on function public.field_week(uuid) to anon, authenticated;
