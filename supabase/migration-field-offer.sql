alter table public.fields add column if not exists field_sizes public.field_type[] not null default '{}';
alter table public.fields add column if not exists price_per_player numeric check (price_per_player >= 0);
alter table public.fields add column if not exists price_per_day numeric check (price_per_day >= 0);
alter table public.fields add column if not exists price_per_month numeric check (price_per_month >= 0);
alter table public.fields add column if not exists price_per_year numeric check (price_per_year >= 0);

-- The operator may still change only the status; the new columns are frozen with the rest.
create or replace function public.enforce_field_operator_update()
returns trigger
language plpgsql set search_path = public
as $$
begin
  -- Admin, service_role, or a nested call from the field-rating roll-up.
  if public.is_admin() or public.is_service_role() or pg_trigger_depth() > 1 then
    return new;
  end if;

  new.operator_id            := old.operator_id;
  new.created_by             := old.created_by;
  new.name                   := old.name;
  new.description            := old.description;
  new.location_name          := old.location_name;
  new.city                   := old.city;
  new.sub_city               := old.sub_city;
  new.latitude               := old.latitude;
  new.longitude              := old.longitude;
  new.price_per_hour         := old.price_per_hour;
  new.monthly_fee_per_player := old.monthly_fee_per_player;
  new.field_type             := old.field_type;
  new.field_sizes            := old.field_sizes;
  new.price_per_player       := old.price_per_player;
  new.price_per_day          := old.price_per_day;
  new.price_per_month        := old.price_per_month;
  new.price_per_year         := old.price_per_year;
  new.image_url              := old.image_url;
  new.rating                 := old.rating;
  new.rating_count           := old.rating_count;
  return new;
end $$;
