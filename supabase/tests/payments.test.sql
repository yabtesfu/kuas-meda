\set ON_ERROR_STOP on
-- Online payments: one ledger row per attempt, a fixed set of transitions,
-- and only the service role settles. A replayed answer changes nothing, and
-- money that moved is corrected by a refund, never by a flag.

select test.ok(exists (select 1 from pg_enum e join pg_type t on t.oid = e.enumtypid
  where t.typname = 'payment_status' and e.enumlabel = 'refunded'), 'payment_status has refunded');

select test.operator('Pay Operator') as op \gset
select test.operator('Pay Other Operator') as op2 \gset
select test.player('Pay Alice') as alice \gset
select test.player('Pay Bob') as bob \gset
select test.admin('Pay Admin') as boss \gset

insert into fields (operator_id, name, location_name, sub_city, price_per_hour)
  values (:'op', 'Pay Pitch', 'Bole', 'Bole', 1200) returning id as field \gset
insert into fields (operator_id, name, location_name, sub_city, price_per_hour)
  values (:'op2', 'Cash Pitch', 'Yeka', 'Yeka', 900) returning id as cashfield \gset
insert into operator_payout_accounts (operator_id, subaccount_id) values (:'op', 'sub_test_1');

insert into field_slots (field_id, date, start_time, end_time, price)
  values (:'field', current_date + 3, '17:00', '18:00', 1200) returning id as s1 \gset
insert into field_slots (field_id, date, start_time, end_time, price)
  values (:'field', current_date + 3, '18:00', '19:00', 1200) returning id as s2 \gset
insert into field_slots (field_id, date, start_time, end_time, price)
  values (:'field', current_date + 3, '19:00', '20:00', 1250.50) returning id as s3 \gset
insert into field_slots (field_id, date, start_time, end_time, price)
  values (:'field', current_date + 3, '20:00', '21:00', 1200) returning id as s4 \gset
insert into field_slots (field_id, date, start_time, end_time, price)
  values (:'field', current_date - 1, '17:00', '18:00', 1200) returning id as past \gset
insert into field_slots (field_id, date, start_time, end_time, price)
  values (:'cashfield', current_date + 3, '17:00', '18:00', 900) returning id as cashslot \gset

-- Starting a payment
select set_config('request.jwt.claim.sub', :'alice', false);
set role authenticated;
select tx_ref as t1, amount_santim as a1 from public.start_slot_payment(:'s1') \gset
select test.ok(:'t1' ~ '^km_[0-9a-f]{20}$', 'a tx_ref is km_ and 20 hex characters');
select test.ok(:'a1'::bigint = 120000, 'the amount is the slot price in santim');
select test.ok((select status = 'initiated' from payments where tx_ref = :'t1'), 'a new payment is initiated');
select test.ok((select b.status = 'pending' and b.payment_status = 'unpaid' and b.booked_by = :'alice'
  from payments p join bookings b on b.id = p.booking_id where p.tx_ref = :'t1'), 'the slot is held by a pending booking');
select test.ok((select tx_ref from public.start_slot_payment(:'s1')) = :'t1', 'asking again for the same slot returns the open attempt');
select test.fails(format('select public.start_slot_payment(%L)', :'past'), 'slot in the past', 'a slot that started cannot be paid');
select test.ok(public.takes_online_payment(:'field') and not public.takes_online_payment(:'cashfield'), 'a player can tell which fields take online payment');
select test.fails(format('select public.start_slot_payment(%L)', :'cashslot'), 'online payment unavailable', 'a field without a payout account is paid at the pitch');
select test.fails(format('insert into payments (payer_id, field_id, amount_santim, hold_expires_at) values (%L, %L, 100, now())', :'alice', :'field'),
  'permission denied', 'a player cannot write a payment');
select test.fails(format('update payments set status = %L where tx_ref = %L', 'succeeded', :'t1'),
  'permission denied', 'a player cannot update a payment');
select test.fails(format('select public.settle_payment(%L, %L, 120000, %L, null, null, null)', :'t1', 'success', 'ETB'),
  'permission denied', 'a player cannot settle a payment');
reset role;

select set_config('request.jwt.claim.sub', :'bob', false);
set role authenticated;
select test.fails(format('select public.start_slot_payment(%L)', :'s1'), 'slot not available', 'a held slot cannot be paid by someone else');
reset role;

-- Who reads what
select set_config('request.jwt.claim.sub', :'bob', false);
set role authenticated;
select test.ok((select count(*) from payments where tx_ref = :'t1') = 0, 'another player cannot see the payment');
reset role;
select set_config('request.jwt.claim.sub', :'op', false);
set role authenticated;
select test.ok((select count(*) from payments where tx_ref = :'t1') = 1, 'the field''s operator sees it');
select test.ok((select count(*) from operator_payout_accounts) = 1, 'the operator reads their payout account');
reset role;
select set_config('request.jwt.claim.sub', :'op2', false);
set role authenticated;
select test.ok((select count(*) from payments where tx_ref = :'t1') = 0, 'another operator does not');
select test.ok((select count(*) from operator_payout_accounts) = 0, 'nor their payout account');
reset role;
select set_config('request.jwt.claim.sub', :'boss', false);
set role authenticated;
select test.ok((select count(*) from payments where tx_ref = :'t1') = 1, 'an admin sees it');
reset role;

-- Settling, as the webhook does
set role service_role;
select public.payment_opened(:'t1', 'https://checkout.chapa.co/x', null);
select test.ok((select status = 'pending' and checkout_url is not null from payments where tx_ref = :'t1'), 'an opened checkout is pending');
select public.log_payment_event('chapa', :'t1', 'webhook', true, '{"tx_ref": "x"}');
select test.ok(public.settle_payment(:'t1', 'success', 120000, 'ETB', 'CHref1', 'telebirr', 2400) = 'none', 'a payment settles');
reset role;
select test.ok((select status = 'succeeded' and paid_santim = 120000 and method = 'telebirr' from payments where tx_ref = :'t1'), 'the payment succeeded');
select test.ok((select b.payment_status = 'paid' from payments p join bookings b on b.id = p.booking_id where p.tx_ref = :'t1'), 'the booking is paid');
select paid_at as first_paid from payments where tx_ref = :'t1' \gset
set role service_role;
select test.ok(public.settle_payment(:'t1', 'success', 120000, 'ETB', 'CHref1', 'telebirr', 2400) = 'none', 'a replay settles again');
select test.ok(public.settle_payment(:'t1', 'failed', null, null, null, null, null) = 'none', 'a late failure is ignored');
reset role;
select test.ok((select status = 'succeeded' and paid_at = :'first_paid'::timestamptz from payments where tx_ref = :'t1'), 'the replay changed nothing');
select test.ok((select count(*) from payment_events where tx_ref = :'t1') = 1, 'the webhook body is kept');

select set_config('request.jwt.claim.sub', :'op', false);
set role authenticated;
select test.ok((select count(*) from payment_events) = 0, 'an operator cannot read gateway bodies');
reset role;

-- The ledger refuses what is not in the transition table
select test.fails(format('update payments set status = %L where tx_ref = %L', 'failed', :'t1'), 'illegal payment transition', 'succeeded cannot become failed');
select test.fails(format('update payments set status = %L where tx_ref = %L', 'initiated', :'t1'), 'illegal payment transition', 'nothing goes back to initiated');
select test.fails(format('update payments set amount_santim = 1 where tx_ref = %L', :'t1'), 'payment is fixed', 'the amount cannot change');
select test.fails(format('update payments set payer_id = %L where tx_ref = %L', :'bob', :'t1'), 'payment is fixed', 'the payer cannot change');
select test.fails(format('insert into payments (payer_id, booking_id, field_id, amount_santim, hold_expires_at, status) select payer_id, booking_id, field_id, 100, now(), %L from payments where tx_ref = %L', 'succeeded', :'t1'),
  'payments start as initiated', 'a payment cannot be born paid');
select test.fails(format('insert into payments (tx_ref, payer_id, booking_id, field_id, amount_santim, hold_expires_at) select tx_ref, payer_id, booking_id, field_id, 100, now() from payments where tx_ref = %L', :'t1'),
  'duplicate key', 'a tx_ref is used once');

-- A flag cannot undo money that moved
select set_config('request.jwt.claim.sub', :'op', false);
set role authenticated;
select test.fails(format('update bookings set payment_status = %L where id = (select booking_id from payments where tx_ref = %L)', 'unpaid', :'t1'),
  'paid online', 'the operator cannot mark an online payment unpaid');
-- Cancelling a paid booking queues a refund.
update bookings set status = 'cancelled' where id = (select booking_id from payments where tx_ref = :'t1');
reset role;
select test.ok((select status = 'refund_pending' from payments where tx_ref = :'t1'), 'cancelling a paid booking queues a refund');
set role service_role;
select test.ok(public.settle_payment(:'t1', 'success', 120000, 'ETB', 'CHref1', 'telebirr', 2400) = 'refund', 'a settle while a refund waits asks for the refund again');
select public.refund_settled(:'t1', true, 'refund sent');
select public.refund_settled(:'t1', true, 'refund sent');
reset role;
select test.ok((select p.status = 'refunded' and p.refunded_at is not null and b.payment_status = 'refunded'
  from payments p join bookings b on b.id = p.booking_id where p.tx_ref = :'t1'), 'the refund lands once and the booking reads refunded');
select test.fails(format('update payments set status = %L where tx_ref = %L', 'succeeded', :'t1'), 'illegal payment transition', 'refunded is final');

-- A hold that runs out frees the slot; money that arrives after it is refunded
select set_config('request.jwt.claim.sub', :'alice', false);
set role authenticated;
select tx_ref as t2 from public.start_slot_payment(:'s2') \gset
reset role;
update payments set hold_expires_at = now() - interval '1 hour' where tx_ref = :'t2';
set role service_role;
select test.ok(public.expire_stale_payments() = 1, 'the sweep expires an attempt long past its hold');
reset role;
select test.ok((select p.status = 'expired' and b.status = 'cancelled'
  from payments p join bookings b on b.id = p.booking_id where p.tx_ref = :'t2'), 'the booking let the slot go');
select set_config('request.jwt.claim.sub', :'bob', false);
set role authenticated;
select tx_ref as t2b from public.start_slot_payment(:'s2') \gset
reset role;
select test.ok(:'t2b' <> :'t2', 'someone else can now pay for the slot');
set role service_role;
select test.ok(public.settle_payment(:'t2', 'success', 120000, 'ETB', 'CHref2', 'cbebirr', null) = 'refund', 'a late payment is refunded');
reset role;
select test.ok((select status = 'refund_pending' from payments where tx_ref = :'t2'), 'and waits for its refund');
select test.ok((select b.booked_by = :'bob' and b.status = 'pending'
  from payments p join bookings b on b.id = p.booking_id where p.tx_ref = :'t2b'), 'the new holder keeps the slot');

-- Paying the wrong amount pays nothing
select set_config('request.jwt.claim.sub', :'alice', false);
set role authenticated;
select tx_ref as t3, amount_santim as a3 from public.start_slot_payment(:'s3') \gset
reset role;
select test.ok(:'a3'::bigint = 125050, 'santim are kept exactly');
set role service_role;
select test.ok(public.settle_payment(:'t3', 'success', 100000, 'ETB', 'CHref3', 'telebirr', null) = 'refund', 'a short payment is refunded');
reset role;
select test.ok((select p.status = 'refund_pending' and b.payment_status = 'unpaid'
  from payments p join bookings b on b.id = p.booking_id where p.tx_ref = :'t3'), 'and the booking stays unpaid');

-- A failed checkout frees the slot at once
select set_config('request.jwt.claim.sub', :'alice', false);
set role authenticated;
select tx_ref as t4 from public.start_slot_payment(:'s4') \gset
reset role;
set role service_role;
select public.settle_payment(:'t4', 'failed', null, null, null, null, null);
reset role;
select test.ok((select p.status = 'failed' and b.status = 'cancelled'
  from payments p join bookings b on b.id = p.booking_id where p.tx_ref = :'t4'), 'a failed payment cancels its hold');

-- Dues
insert into groups (field_id, created_by, title, max_players, status)
  values (:'field', :'op', 'Pay Group', 10, 'recruiting') returning id as grp \gset
insert into group_dues (group_id, field_id, player_id, period_month, amount)
  values (:'grp', :'field', :'alice', date_trunc('month', current_date)::date, 300) returning id as due \gset
select set_config('request.jwt.claim.sub', :'bob', false);
set role authenticated;
select test.fails(format('select public.start_due_payment(%L)', :'due'), 'not allowed', 'nobody pays another player''s due');
reset role;
select set_config('request.jwt.claim.sub', :'alice', false);
set role authenticated;
select tx_ref as t5, amount_santim as a5 from public.start_due_payment(:'due') \gset
reset role;
select test.ok(:'a5'::bigint = 30000, 'a due is paid in full');
set role service_role;
select public.settle_payment(:'t5', 'success', 30000, 'ETB', 'CHref5', 'mpesa', null);
reset role;
select test.ok((select status = 'paid' and marked_by = :'alice' from group_dues where id = :'due'), 'the due is paid by the player');
select set_config('request.jwt.claim.sub', :'op', false);
set role authenticated;
select test.fails(format('update group_dues set status = %L where id = %L', 'unpaid', :'due'), 'paid online', 'the operator cannot mark an online due unpaid');
reset role;
select set_config('request.jwt.claim.sub', :'alice', false);
set role authenticated;
select test.fails(format('select public.start_due_payment(%L)', :'due'), 'nothing to pay', 'a paid due cannot be paid again');
reset role;
