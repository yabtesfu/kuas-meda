#!/bin/sh
# Runs the SQL tests on Postgres 16 in Docker: the Supabase stub, schema.sql
# (without pg_cron), each migration in $MIGRATIONS twice as one transaction
# each (the Supabase SQL editor runs a script that way), then every
# supabase/tests/*.test.sql. Prints PASS, or the first FAIL and exits 1.
#
#   npm run test:sql
#   MIGRATIONS="" npm run test:sql          # schema.sql only
#   TESTS="membership" npm run test:sql     # one test file

set -e
cd "$(dirname "$0")/../.."

if [ -n "${CI:-}" ] && [ "${KUAS_ALLOW_CI_TESTS:-}" != "1" ]; then
  echo "Tests run locally. CI requires explicit user authorization and KUAS_ALLOW_CI_TESTS=1." >&2
  exit 1
fi

: "${MIGRATIONS=supabase/migration-lasting-groups-1.sql supabase/migration-lasting-groups-2.sql supabase/migration-private-contacts.sql supabase/migration-private-profile.sql supabase/migration-network.sql supabase/migration-payments.sql supabase/migration-football-preferences.sql supabase/migration-mobile-booking.sql supabase/migration-operator-bookings.sql supabase/migration-payments-payo-1.sql supabase/migration-payments-payo-2.sql supabase/migration-payments-transfer.sql}"
NAME=km-sqltest-$$
OUT=$(mktemp -d)
trap 'docker rm -fv "$NAME" >/dev/null 2>&1; rm -rf "$OUT"' EXIT

# Trust stays inside the disposable container, with no network or port exposed.
docker run -d --name "$NAME" --network none -e POSTGRES_HOST_AUTH_METHOD=trust public.ecr.aws/docker/library/postgres:16-alpine >/dev/null
for i in $(seq 1 40); do
  docker exec "$NAME" pg_isready -U postgres >/dev/null 2>&1 && break
  sleep 1
done
sleep 1

psql_in() { docker exec -i "$NAME" psql -U postgres -d km -v ON_ERROR_STOP=1 -q "$@"; }
docker exec "$NAME" psql -U postgres -q -c "create database km" >/dev/null

psql_in < supabase/tests/stub.sql >/dev/null 2>&1
grep -v "create extension if not exists pg_cron" supabase/schema.sql > "$OUT/schema-full.sql"
# The migrations under test run over the schema as it stood before them, so
# schema.sql is cut where their appended copy begins. The full file is
# checked on its own by schema.check.sh.
MARKER="-- Groups that last (supabase/migration-lasting-groups-1.sql and -2.sql)"
if [ -n "$MIGRATIONS" ] && grep -qF -- "$MARKER" "$OUT/schema-full.sql"; then
  awk -v m="$MARKER" 'index($0, m) == 1 { exit } { print }' "$OUT/schema-full.sql" > "$OUT/schema.sql"
else
  cp "$OUT/schema-full.sql" "$OUT/schema.sql"
fi
if ! psql_in < "$OUT/schema.sql" > "$OUT/schema.log" 2>&1; then
  grep -E "ERROR|LINE" "$OUT/schema.log" | head -5
  echo "FAIL: schema.sql did not load"
  exit 1
fi
psql_in < supabase/tests/helpers.sql >/dev/null

# Fixtures that must exist before the migrations run (old style data).
for f in supabase/tests/*.before.sql; do
  [ -e "$f" ] || continue
  psql_in < "$f" >/dev/null
done

for m in $MIGRATIONS; do
  for pass in 1 2; do
    if ! psql_in --single-transaction < "$m" > "$OUT/migration.log" 2>&1; then
      grep -E "ERROR|LINE|DETAIL|HINT" "$OUT/migration.log" | head -6
      echo "FAIL: $m (pass $pass)"
      exit 1
    fi
  done
done

for t in supabase/tests/*.test.sql; do
  base=$(basename "$t" .test.sql)
  if [ -n "$TESTS" ] && ! echo " $TESTS " | grep -q " $base "; then continue; fi
  if ! psql_in < "$t" > "$OUT/$base.log" 2>&1; then
    grep -E "FAIL|ERROR" "$OUT/$base.log" | head -3
    echo "FAIL: $base"
    exit 1
  fi
  echo "$base: $(grep -c 'ok:' "$OUT/$base.log") ok"
done

# Checks that need more than one session or database are shell scripts.
for c in supabase/tests/*.check.sh; do
  [ -e "$c" ] || continue
  if [ -n "$TESTS" ] && ! echo " $TESTS " | grep -q " $(basename "$c" .check.sh) "; then continue; fi
  if ! NAME="$NAME" OUT="$OUT" sh "$c"; then
    echo "FAIL: $(basename "$c")"
    exit 1
  fi
done

echo PASS
