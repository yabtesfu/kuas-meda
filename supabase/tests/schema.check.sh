#!/bin/sh
# A fresh database built from the full schema.sql must hold the same public
# functions, tables, columns and policies as the one migrated in run.sh.
# Run by supabase/tests/run.sh with $NAME and $OUT set.

set -e

docker exec "$NAME" psql -U postgres -q -c "drop database if exists km_fresh" -c "create database km_fresh" >/dev/null
fresh() { docker exec -i "$NAME" psql -U postgres -d km_fresh -v ON_ERROR_STOP=1 -qtA "$@"; }
fresh < supabase/tests/stub.sql >/dev/null 2>&1
if ! fresh < "$OUT/schema-full.sql" > "$OUT/fresh.log" 2>&1; then
  grep -E "ERROR|LINE" "$OUT/fresh.log" | head -5
  echo "schema check: the full schema.sql did not load"
  exit 1
fi

cat > "$OUT/shape.sql" <<'SQL'
select x from (
  select 'f ' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')' as x
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'
  union all
  select 'c ' || table_name || '.' || column_name || ' ' || data_type || ' ' || is_nullable
    from information_schema.columns where table_schema = 'public'
  union all
  select 'p ' || tablename || ': ' || policyname from pg_policies where schemaname = 'public'
  union all
  select 't ' || event_object_table || ': ' || trigger_name
    from information_schema.triggers where trigger_schema = 'public'
) s;
SQL

docker exec -i "$NAME" psql -U postgres -d km -v ON_ERROR_STOP=1 -qtA < "$OUT/shape.sql" | sort -u > "$OUT/shape-migrated"
fresh < "$OUT/shape.sql" | sort -u > "$OUT/shape-fresh"
if [ "$(wc -l < "$OUT/shape-fresh")" -lt 100 ]; then
  echo "schema check: compared too little to mean anything"
  exit 1
fi

if diff "$OUT/shape-migrated" "$OUT/shape-fresh" > "$OUT/shape.diff"; then
  echo "schema check: fresh schema.sql matches the migrated database ($(wc -l < "$OUT/shape-fresh" | tr -d ' ') objects)"
else
  echo "schema check: fresh schema.sql differs from the migrated database:"
  head -20 "$OUT/shape.diff"
  exit 1
fi
