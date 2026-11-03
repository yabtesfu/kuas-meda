#!/bin/sh
# Running file 2 again leaves the answers of a match played after the
# migration alone: someone who never said In is not made In.
set -e
q() { docker exec -i "$NAME" psql -U postgres -d km -v ON_ERROR_STOP=1 -qtA "$@"; }
mid=$(q <<'SQL'
with p as (select test.player('Rerun Owner') o, test.player('Rerun Quiet') qp, test.operator('Rerun Op') op),
f as (insert into fields (name, location_name, sub_city, operator_id) select 'Rerun Court', 'r', 'Bole', op from p returning id),
s as (insert into field_slots (field_id, date, start_time, end_time, status) select id, current_date - 2, '18:00', '19:00', 'booked' from f returning id),
g as (insert into groups (field_id, created_by, title, max_players, status) select f.id, p.o, 'Rerun group', 10, 'recruiting' from f, p returning id, created_by),
mm as (insert into group_members (group_id, player_id, role_in_group) select g.id, g.created_by, 'captain'::group_role from g union all select g.id, p.qp, 'player'::group_role from g, p returning 1),
gm as (insert into group_matches (group_id, slot_id, status, created_by) select g.id, s.id, 'played', g.created_by from g, s returning id, created_by),
r as (insert into match_responses (match_id, player_id, response) select id, created_by, 'in' from gm returning 1)
select id from gm, (select count(*) from mm) x, (select count(*) from r) y;
SQL
)
q --single-transaction < supabase/migration-lasting-groups-2.sql > "$OUT/rerun.log" 2>&1
n=$(q -c "select count(*) from match_responses where match_id = '$mid'")
if [ "$n" != "1" ]; then
  echo "rerun: the second run of file 2 added answers to a new match ($n rows, wanted 1)"
  exit 1
fi
echo "rerun check: a second run leaves new matches' answers alone"
