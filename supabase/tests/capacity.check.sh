#!/bin/sh
# Two owners' sessions accept different players into a group's last spot at
# the same moment. Exactly one may win; the other must be told the group is
# full. Run by supabase/tests/run.sh with $NAME set to its container.

set -e
q() { docker exec -i "$NAME" psql -U postgres -d km -v ON_ERROR_STOP=1 -qtA "$@"; }

ids=$(q <<'SQL'
select test.player('Race Owner') || ' ' || test.player('Race One') || ' ' || test.player('Race Two');
SQL
)
set -- $ids
owner=$1; one=$2; two=$3

field=$(q -c "insert into fields (name, location_name, sub_city, operator_id)
  values ('Race field', 'Race road', 'Bole', test.operator('Race Operator')) returning id")
group=$(q -c "insert into groups (field_id, created_by, title, max_players, status)
  values ('$field', '$owner', 'Race group', 2, 'recruiting') returning id")
q -c "insert into group_members (group_id, player_id, role_in_group) values ('$group', '$owner', 'captain')" >/dev/null
app1=$(q -c "insert into group_applications (group_id, player_id) values ('$group', '$one') returning id")
app2=$(q -c "insert into group_applications (group_id, player_id) values ('$group', '$two') returning id")

race() {
  docker exec -i "$NAME" psql -U postgres -d km -qtA 2>&1 <<SQL
select set_config('request.jwt.claim.sub', '$owner', false);
set role authenticated;
begin;
select public.respond_to_application('$1', true);
select pg_sleep(1);
commit;
SQL
}

out=$(mktemp -d)
race "$app1" > "$out/a" &
race "$app2" > "$out/b" &
wait

active=$(q -c "select count(*) from group_members where group_id = '$group' and status = 'active'")
full=$(cat "$out/a" "$out/b" | grep -c "group full" || true)
rm -rf "$out"

if [ "$active" = "2" ] && [ "$full" = "1" ]; then
  echo "capacity race: 1 winner, 1 told full"
else
  echo "capacity race: $active active (want 2), $full refusals (want 1)"
  exit 1
fi
