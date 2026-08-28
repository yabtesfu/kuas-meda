-- ---------------------------------------------------------------------------
-- Kuas Meda - demo availability for the seeded fields.
--
-- Follows schema.sql and seed-fields.sql. Safe to apply again: it only inserts
-- slots that are not already there, so slots an operator created are never
-- touched or duplicated.
--
-- Publishes a rolling 7 days from today for the three seeded pitches:
--   weekdays  17:00-22:00  (after-work football)
--   weekends  08:00-12:00 and 15:00-21:00
--
-- Roughly 40% of slots land as 'booked' so the directory shows a realistic
-- mix of open and taken. The choice is deterministic (hashed from field id +
-- date + hour), so re-running gives the same board rather than reshuffling.
-- ---------------------------------------------------------------------------

insert into field_slots (field_id, date, start_time, end_time, price, status)
select
  f.id,
  d.day::date,
  make_time(h.hour, 0, 0),
  make_time(h.hour + 1, 0, 0),
  f.price_per_hour,
  -- Deterministic ~60/40 split. hashtext can be negative, hence abs().
  case
    when (abs(hashtext(f.id::text || d.day::text || h.hour::text)) % 100) < 60
      then 'available'::slot_status
    else 'booked'::slot_status
  end
from fields f
cross join generate_series(
  current_date,
  current_date + interval '6 days',
  interval '1 day'
) as d(day)
cross join lateral (
  select unnest(
    case
      -- 0 = Sunday, 6 = Saturday
      when extract(dow from d.day) in (0, 6)
        then array[8, 9, 10, 11, 15, 16, 17, 18, 19, 20]
      else array[17, 18, 19, 20, 21]
    end
  ) as hour
) as h
where f.id in (
  'aa000000-0000-4000-8000-000000000001',  -- CMC Football Pitch
  'aa000000-0000-4000-8000-000000000002',  -- Friends Football Arena
  'aa000000-0000-4000-8000-000000000003'   -- Japan | Bole | Football Court
)
and not exists (
  select 1 from field_slots s
  where s.field_id = f.id
    and s.date = d.day::date
    and s.start_time = make_time(h.hour, 0, 0)
);

-- What landed:
select
  f.name,
  s.date,
  count(*) filter (where s.status = 'available') as open_slots,
  count(*) filter (where s.status = 'booked')    as booked_slots
from field_slots s
join fields f on f.id = s.field_id
where s.date >= current_date and s.date < current_date + interval '7 days'
group by f.name, s.date
order by f.name, s.date;

-- ---------------------------------------------------------------------------
-- Housekeeping: demo slots go stale as the week rolls past. To clear the ones
-- this script created and start again, run the DELETE below and then re-run
-- the INSERT above. It only removes slots with no booking attached, so a
-- player's pending request is never orphaned.
-- ---------------------------------------------------------------------------
-- delete from field_slots s
-- where s.field_id in (
--   'aa000000-0000-4000-8000-000000000001',
--   'aa000000-0000-4000-8000-000000000002',
--   'aa000000-0000-4000-8000-000000000003'
-- )
-- and not exists (select 1 from bookings b where b.slot_id = s.id);
