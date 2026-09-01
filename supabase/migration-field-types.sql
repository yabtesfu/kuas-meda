-- ===========================================================================
-- Kuas Meda - field_type gains the full ladder from 4v4 to 11v11
--
-- Apply this migration to databases that already run supabase/schema.sql.
-- schema.sql now creates the enum with every size, so fresh databases don't
-- need this file. Each statement is idempotent.
-- ===========================================================================

alter type field_type add value if not exists '4v4' before '5v5';
alter type field_type add value if not exists '6v6' after '5v5';
alter type field_type add value if not exists '8v8' after '7v7';
alter type field_type add value if not exists '9v9' after '8v8';
alter type field_type add value if not exists '10v10' after '9v9';
