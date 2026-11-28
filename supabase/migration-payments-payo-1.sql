-- ===========================================================================
-- Payments for Payo, file 1 of 2: the new booking state only.
--
-- A booking a player is paying for online is 'held': it keeps the slot for
-- the length of the checkout but is not yet a request the operator answers.
-- The SQL editor runs a script as one transaction, and a new enum value
-- cannot be used in the transaction that adds it, so this runs first and
-- supabase/migration-payments-payo-2.sql after it. Idempotent.
-- ===========================================================================

alter type booking_status add value if not exists 'held';
