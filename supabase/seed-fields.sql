-- ===========================================================================
-- Kuas Meda - real Addis Ababa fields
--
-- Run this in the Supabase SQL editor AFTER schema.sql.
-- Safe to re-run: every row is keyed on a fixed id and upserted.
--
-- Coordinates come from the Google Maps place links for each venue.
-- Photos live in the repo under public/fields/<slug>/ and are served by Next,
-- so no storage bucket is required.
--
-- PRICES AND MONTHLY FEES BELOW ARE PLACEHOLDERS.
-- Set the real numbers from Admin -> Fields -> Edit on each field.
--
-- fields.operator_id is left NULL: an admin assigns each field to a field
-- operator from the admin dashboard after creating that operator's login.
-- ===========================================================================

insert into fields (
  id, operator_id, name, description, location_name, city, sub_city,
  latitude, longitude, price_per_hour, monthly_fee_per_player,
  field_type, status, image_url
) values
  (
    'aa000000-0000-4000-8000-000000000001',
    null,
    'CMC Football Pitch',
    'Full-size artificial turf at CMC, north-east Addis. Floodlit for evening games with parking on site and space for spectators along the touchline.',
    'CMC, near CMC St. Michael Church',
    'Addis Ababa',
    'Yeka',
    9.0192696, 38.8514509,
    1400, 600,
    '7v7', 'available',
    '/field-photos/cmc-football-pitch/card.webp'
  ),
  (
    'aa000000-0000-4000-8000-000000000002',
    null,
    'Friends Football Arena',
    'Enclosed 5-a-side arena with high perimeter netting and floodlights. A regular home for weeknight league games and weekend friendlies.',
    'Off Goro road, eastern Bole',
    'Addis Ababa',
    'Bole',
    9.0006872, 38.8127876,
    1200, 500,
    '5v5', 'available',
    '/field-photos/friends-football-arena/card.webp'
  ),
  (
    'aa000000-0000-4000-8000-000000000003',
    null,
    'Japan | Bole | Football Court',
    'Caged all-weather court in the Japan neighbourhood of Bole. Compact, quick to reach, and busy from late afternoon onwards.',
    'Japan area, Bole',
    'Addis Ababa',
    'Bole',
    8.988759, 38.7813043,
    1000, 450,
    '5v5', 'available',
    '/field-photos/japan-bole-football-court/card.webp'
  )
on conflict (id) do update set
  name                   = excluded.name,
  description            = excluded.description,
  location_name          = excluded.location_name,
  city                   = excluded.city,
  sub_city               = excluded.sub_city,
  latitude               = excluded.latitude,
  longitude              = excluded.longitude,
  price_per_hour         = excluded.price_per_hour,
  monthly_fee_per_player = excluded.monthly_fee_per_player,
  field_type             = excluded.field_type,
  image_url              = excluded.image_url;

-- --- Photo galleries -------------------------------------------------------
insert into field_images (field_id, url, sort_order) values
  ('aa000000-0000-4000-8000-000000000001', '/field-photos/cmc-football-pitch/1.webp', 1),
  ('aa000000-0000-4000-8000-000000000001', '/field-photos/cmc-football-pitch/2.webp', 2),
  ('aa000000-0000-4000-8000-000000000001', '/field-photos/cmc-football-pitch/3.webp', 3),
  ('aa000000-0000-4000-8000-000000000001', '/field-photos/cmc-football-pitch/4.webp', 4),
  ('aa000000-0000-4000-8000-000000000001', '/field-photos/cmc-football-pitch/5.webp', 5),
  ('aa000000-0000-4000-8000-000000000002', '/field-photos/friends-football-arena/1.webp', 1),
  ('aa000000-0000-4000-8000-000000000002', '/field-photos/friends-football-arena/2.webp', 2),
  ('aa000000-0000-4000-8000-000000000002', '/field-photos/friends-football-arena/3.webp', 3),
  ('aa000000-0000-4000-8000-000000000002', '/field-photos/friends-football-arena/4.webp', 4),
  ('aa000000-0000-4000-8000-000000000003', '/field-photos/japan-bole-football-court/1.webp', 1),
  ('aa000000-0000-4000-8000-000000000003', '/field-photos/japan-bole-football-court/2.webp', 2)
on conflict (field_id, url) do update set sort_order = excluded.sort_order;
