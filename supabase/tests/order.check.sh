#!/bin/sh
# File 2 run before file 1, as one transaction (the way the Supabase SQL
# editor runs it), must stop with a message that says what to do.
# Run by supabase/tests/run.sh with $NAME and $OUT set.

set -e
docker exec "$NAME" psql -U postgres -q -c "drop database if exists km_order" -c "create database km_order" >/dev/null
db() { docker exec -i "$NAME" psql -U postgres -d km_order -v ON_ERROR_STOP=1 -q "$@"; }
db < supabase/tests/stub.sql >/dev/null 2>&1
db < "$OUT/schema.sql" >/dev/null 2>&1

if db --single-transaction < supabase/migration-lasting-groups-2.sql > "$OUT/order.log" 2>&1; then
  echo "order check: file 2 ran without file 1"
  exit 1
fi
if grep -q "run migration-lasting-groups-1.sql first" "$OUT/order.log"; then
  echo "order check: file 2 alone stops with the run file 1 first message"
else
  echo "order check: file 2 alone failed with something else:"
  grep -E "ERROR" "$OUT/order.log" | head -3
  exit 1
fi
