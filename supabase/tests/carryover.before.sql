\set ON_ERROR_STOP on
-- Old style data, loaded before the lasting groups migration runs: groups
-- tied to one slot, statuses open, completed and cancelled, a rating, and a
-- player in two open groups (allowed then).

do $$
declare
  o uuid := test.player('Old Owner');
  o2 uuid := test.player('Old Owner Two');
  o3 uuid := test.player('Old Owner Three');
  twice uuid := test.player('Old Twice');
  rater uuid := test.player('Old Rater');
  p uuid := test.operator('Old Operator');
  f uuid;
  s_future uuid;
  s_past uuid;
  s_cancel uuid;
  s_shared uuid;
  g_shared_a uuid;
  shared_b uuid := test.player('Old Shared B');
  g_open uuid;
  g_done uuid;
  g_cancel uuid;
  today date := (now() at time zone 'Africa/Addis_Ababa')::date;
begin
  insert into public.fields (name, location_name, sub_city, operator_id)
    values ('Old Court', 'Old road', 'Lideta', p) returning id into f;
  insert into public.field_slots (field_id, date, start_time, end_time, status)
    values (f, today + 5, '18:00', '19:00', 'booked') returning id into s_future;
  insert into public.field_slots (field_id, date, start_time, end_time, status)
    values (f, today - 5, '18:00', '19:00', 'booked') returning id into s_past;
  insert into public.field_slots (field_id, date, start_time, end_time)
    values (f, today + 6, '18:00', '19:00') returning id into s_cancel;

  insert into public.groups (field_id, slot_id, created_by, title, max_players, status)
    values (f, s_future, o, 'Old open', 10, 'open') returning id into g_open;
  insert into public.groups (field_id, slot_id, created_by, title, max_players, status)
    values (f, s_past, o2, 'Old done', 10, 'completed') returning id into g_done;
  insert into public.groups (field_id, slot_id, created_by, title, max_players, status)
    values (f, s_cancel, o3, 'Old cancelled', 10, 'cancelled') returning id into g_cancel;

  insert into public.group_members (group_id, player_id, role_in_group) values
    (g_open, o, 'captain'), (g_open, twice, 'player'),
    (g_done, o2, 'captain'), (g_done, twice, 'player'), (g_done, rater, 'player'),
    (g_cancel, o3, 'captain');

  insert into public.bookings (group_id, field_id, slot_id, booked_by, status)
    values (g_open, f, s_future, o, 'approved');

  -- Two open groups on one slot, which the old createGroup allowed.
  insert into public.field_slots (field_id, date, start_time, end_time, status)
    values (f, today + 7, '18:00', '19:00', 'booked') returning id into s_shared;
  insert into public.groups (field_id, slot_id, created_by, title, max_players, status)
    values (f, s_shared, o, 'Old shared A', 10, 'open') returning id into g_shared_a;
  insert into public.groups (field_id, slot_id, created_by, title, max_players, status, created_at)
    values (f, s_shared, shared_b, 'Old shared B', 10, 'open', now() - interval '1 day');
  insert into public.bookings (group_id, field_id, slot_id, booked_by, status)
    values (g_shared_a, f, s_shared, o, 'approved');
  insert into public.ratings (group_id, rated_player_id, rated_by, attendance_score, behavior_score)
    values (g_done, twice, rater, 5, 5);
end $$;
