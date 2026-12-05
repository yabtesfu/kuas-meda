alter table public.fields add column if not exists area text;

alter table public.fields drop constraint if exists fields_area_slug;
alter table public.fields add constraint fields_area_slug
  check (area is null or area ~ '^[a-z0-9]+(-[a-z0-9]+)*$');

create index if not exists fields_area_idx on public.fields(area);

-- An operator cannot move their field to another neighbourhood, as with sub_city.
create or replace function public.enforce_field_area()
returns trigger
language plpgsql set search_path = public
as $$
begin
  if not (public.is_admin() or public.is_service_role() or pg_trigger_depth() > 1) then
    new.area := old.area;
  end if;
  return new;
end $$;

drop trigger if exists fields_area_guard on public.fields;
create trigger fields_area_guard
  before update of area on public.fields
  for each row execute function public.enforce_field_area();
