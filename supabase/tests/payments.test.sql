\set ON_ERROR_STOP on
-- Online payments: one payment per booking or due, provider attempts under
-- it, a fixed set of transitions, and only the service role applies a
-- provider's answer. A slot being paid for is held. A replayed webhook
-- changes nothing, and money that moved is corrected by a recorded refund,
-- never by a flag.

select test.ok(exists (select 1 from pg_enum e join pg_type t on t.oid = e.enumtypid
  where t.typname = 'booking_status' and e.enumlabel = 'held'), 'booking_status has held');

select test.operator('Pay Operator') as op \gset
select test.operator('Pay Other Operator') as op2 \gset
select test.player('Pay Alice') as alice \gset
select test.player('Pay Bob') as bob \gset
select test.admin('Pay Admin') as boss \gset

insert into fields (operator_id, name, location_name, sub_city, price_per_hour)
  values (:'op', 'Pay Pitch', 'Bole', 'Bole', 1200) returning id as field \gset
insert into fields (operator_id, name, location_name, sub_city, price_per_hour)
  values (:'op2', 'Cash Pitch', 'Yeka', 'Yeka', 900) returning id as cashfield \gset
insert into operator_payout_accounts (operator_id, bank_label) values (:'op', 'CBE 1000');
select test.ok((select provider = 'payo' and subaccount_id is null from operator_payout_accounts where operator_id = :'op'),
  'a payout account defaults to Payo and needs no subaccount');
select test.fails(format('insert into operator_payout_accounts (operator_id, provider) values (%L, %L)', :'op2', 'chapa'),
  'operator_payout_accounts_chapa_subaccount', 'a Chapa payout account needs its subaccount');

insert into field_slots (field_id, date, start_time, end_time, price)
  values (:'field', current_date + 3, '17:00', '18:00', 1200) returning id as s1 \gset
insert into field_slots (field_id, date, start_time, end_time, price)
  values (:'field', current_date + 3, '18:00', '19:00', 1200) returning id as s2 \gset
insert into field_slots (field_id, date, start_time, end_time, price)
  values (:'field', current_date + 3, '19:00', '20:00', 1200) returning id as s3 \gset
insert into field_slots (field_id, date, start_time, end_time, price)
  values (:'field', current_date + 3, '20:00', '21:00', 1200) returning id as s4 \gset
insert into field_slots (field_id, date, start_time, end_time, price)
  values (:'field', current_date - 1, '17:00', '18:00', 1200) returning id as past \gset
insert into field_slots (field_id, date, start_time, end_time, price)
  values (:'cashfield', current_date + 3, '17:00', '18:00', 900) returning id as cashslot \gset

-- Starting a payment holds the slot
select set_config('request.jwt.claim.sub', :'alice', false);
set role authenticated;
select payment_id as p1, amount_santim as a1 from public.start_slot_payment(:'s1') \gset
select test.ok(:'a1'::bigint = 120000, 'the amount is the slot price in santim');
select test.ok((select status = 'created' and expires_at > now() + interval '14 minutes' from payments where id = :'p1'),
  'a new payment is created with a 15 minute hold');
select test.ok((select b.status = 'held' and b.payment_status = 'unpaid' and b.booked_by = :'alice'
  from payments p join bookings b on b.id = p.booking_id where p.id = :'p1'), 'the slot is held by a held booking');
select test.ok((select payment_id from public.start_slot_payment(:'s1')) = :'p1', 'asking again returns the open payment');
select test.fails(format('select public.start_slot_payment(%L)', :'past'), 'slot in the past', 'a slot that started cannot be paid');
select test.ok(public.takes_online_payment(:'field') and not public.takes_online_payment(:'cashfield'), 'a player can tell which fields take online payment');
select test.fails(format('select public.start_slot_payment(%L)', :'cashslot'), 'online payment unavailable', 'a field without a payout account is paid at the pitch');
select test.fails(format('insert into payments (payer_id, field_id, amount_santim, expires_at) values (%L, %L, 100, now())', :'alice', :'field'),
  'permission denied', 'a player cannot write a payment');
select test.fails(format('update payments set status = %L where id = %L', 'paid', :'p1'),
  'permission denied', 'a player cannot update a payment');
select test.fails(format('select public.apply_payment_result(%L, null, null, %L, 120000, %L, null)', 'payo', 'paid', 'ETB'),
  'permission denied', 'a player cannot apply a provider result');
select test.fails(format('select public.open_payment_attempt(%L, %L)', :'p1', 'payo'),
  'permission denied', 'a player cannot open a provider attempt');
select test.fails(format('insert into bookings (field_id, slot_id, booked_by, status, payment_status) values (%L, %L, %L, %L, %L)', :'field', :'s2', :'alice', 'approved', 'paid'),
  'a new booking starts as an unpaid request', 'a player cannot write a booking that is approved and paid');
select test.fails(format('insert into bookings (field_id, slot_id, booked_by, status) values (%L, %L, %L, %L)', :'field', :'s2', :'alice', 'held'),
  'a new booking starts as an unpaid request', 'a player cannot write a hold');
reset role;
select test.ok((select status = 'booked' from field_slots where id = :'s1'), 'a held slot reads booked to everyone');

select set_config('request.jwt.claim.sub', :'bob', false);
set role authenticated;
select test.fails(format('select public.start_slot_payment(%L)', :'s1'), 'slot not available', 'a held slot cannot be paid by someone else');
select test.ok((select count(*) from payments where id = :'p1') = 0, 'another player cannot see the payment');
reset role;

-- The operator cannot answer a hold as if it were a request
select set_config('request.jwt.claim.sub', :'op', false);
set role authenticated;
select test.fails(format('update bookings set status = %L where id = (select booking_id from payments where id = %L)', 'approved', :'p1'),
  'booking cannot go from held', 'the operator cannot approve a held booking');
select test.fails(format('update bookings set payment_status = %L where id = (select booking_id from payments where id = %L)', 'paid', :'p1'),
  'paid online', 'the operator cannot mark a booking paid while it is being paid online');
select test.fails(format('update bookings set slot_id = %L where id = (select booking_id from payments where id = %L)', :'s2', :'p1'),
  'booking is fixed', 'the operator cannot move a booking to another slot');
select test.ok((select count(*) from payments where id = :'p1') = 1, 'the field''s operator sees the payment');
reset role;

-- Opening the provider's checkout
set role service_role;
select attempt_id as at1, reference as r1 from public.open_payment_attempt(:'p1', 'payo') \gset
select test.ok(:'r1' ~ '^km_[0-9a-f]{20}$', 'an attempt reference is km_ and 20 hex characters');
select test.ok((select attempt_id from public.open_payment_attempt(:'p1', 'payo')) = :'at1', 'an open attempt is reused, not ordered twice');
select public.attempt_opened(:'at1', 'ord_test_1', 'https://pay.example/ord_test_1', now() + interval '10 minutes', '{"orderId": "ord_test_1"}');
reset role;
select test.ok((select a.status = 'pending' and a.provider_order_id = 'ord_test_1' and p.status = 'pending'
  from payment_attempts a join payments p on p.id = a.payment_id where a.id = :'at1'), 'an opened checkout is pending');

select set_config('request.jwt.claim.sub', :'op', false);
set role authenticated;
select test.ok((select count(*) from payment_attempts where id = :'at1') = 0, 'the operator cannot read checkout links');
select test.ok((select count(*) from payment_events) = 0, 'nor provider bodies');
reset role;
select set_config('request.jwt.claim.sub', :'alice', false);
set role authenticated;
select test.ok((select count(*) from payment_attempts where id = :'at1') = 1, 'the payer reads their checkout');
reset role;

-- Webhook events are kept once per delivery
set role service_role;
select event_id as e1, processed as e1done from public.record_payment_event('payo', 'webhook', 'dlv_1', 'ord_test_1', null, true, '{"orderId": "ord_test_1", "status": "APPROVED"}') \gset
select test.ok(not :'e1done'::boolean, 'a new delivery is not processed yet');
select test.ok((select event_id from public.record_payment_event('payo', 'webhook', 'dlv_1', 'ord_test_1', null, true, '{"orderId": "ord_test_1", "status": "APPROVED"}')) = :'e1',
  'a redelivery finds the first copy');
select test.ok((select payment_id = :'p1' and attempt_id = :'at1' from payment_events where id = :'e1'), 'the event is tied to its payment and attempt');

-- A rejected receipt keeps the order open; an approval pays it
select test.ok(public.apply_payment_result('payo', 'ord_test_1', null, 'pending', null, null, null) = 'none', 'a rejected receipt leaves the payment open');
select test.ok(public.apply_payment_result('payo', 'ord_test_1', null, 'paid', 120000, 'ETB', 'cbe') = 'none', 'an approved payment applies');
select public.finish_payment_event(:'e1', null);
select test.ok((select processed from public.record_payment_event('payo', 'webhook', 'dlv_1', 'ord_test_1', null, true, '{}')),
  'a redelivery after processing reports processed');
reset role;
select test.ok((select status = 'paid' and paid_santim = 120000 and method = 'cbe' and applied from payments where id = :'p1'), 'the payment is paid');
select test.ok((select b.status = 'pending' and b.payment_status = 'paid' from payments p join bookings b on b.id = p.booking_id where p.id = :'p1'),
  'the booking becomes a paid request for the operator');
select test.ok((select status = 'booked' from field_slots where id = :'s1'), 'the slot stays booked');
select paid_at as first_paid from payments where id = :'p1' \gset
set role service_role;
select test.ok(public.apply_payment_result('payo', 'ord_test_1', null, 'paid', 120000, 'ETB', 'cbe') = 'none', 'a replayed approval changes nothing');
select test.ok(public.apply_payment_result('payo', 'ord_test_1', null, 'failed', null, null, null) = 'none', 'a late failure is ignored');
select test.fails($$select public.apply_payment_result('payo', 'ord_nobody', null, 'paid', 100, 'ETB', null)$$,
  'unknown payment', 'an order we never opened is refused');
reset role;
select test.ok((select status = 'paid' and paid_at = :'first_paid'::timestamptz from payments where id = :'p1'), 'the replay left the payment alone');

-- The ledger refuses what is not in the transition table
select test.fails(format('update payments set status = %L where id = %L', 'failed', :'p1'), 'illegal payment transition', 'paid cannot become failed');
select test.fails(format('update payments set status = %L where id = %L', 'created', :'p1'), 'illegal payment transition', 'nothing goes back to created');
select test.fails(format('update payments set amount_santim = 1 where id = %L', :'p1'), 'payment is fixed', 'the amount cannot change');
select test.fails(format('update payments set payer_id = %L where id = %L', :'bob', :'p1'), 'payment is fixed', 'the payer cannot change');
select test.fails(format('insert into payments (payer_id, booking_id, field_id, amount_santim, expires_at, status) select payer_id, booking_id, field_id, 100, now(), %L from payments where id = %L', 'paid', :'p1'),
  'payments start as created', 'a payment cannot be born paid');
select test.fails(format('update payment_attempts set provider_order_id = %L where id = %L', 'ord_other', :'at1'), 'attempt is fixed', 'an attempt keeps its order');

-- A flag cannot undo money that moved, and cancelling owes a refund
select set_config('request.jwt.claim.sub', :'op', false);
set role authenticated;
select test.fails(format('update bookings set payment_status = %L where id = (select booking_id from payments where id = %L)', 'unpaid', :'p1'),
  'paid online', 'the operator cannot mark an online payment unpaid');
select test.fails(format('update bookings set payment_status = %L where id = (select booking_id from payments where id = %L)', 'refunded', :'p1'),
  'refunds are recorded', 'nobody flags a booking refunded');
update bookings set status = 'cancelled' where id = (select booking_id from payments where id = :'p1');
reset role;
select test.ok((select refund_due_santim = 120000 and failure_reason = 'Booking cancelled' and status = 'paid' from payments where id = :'p1'),
  'cancelling a paid booking owes the money back');
select test.ok((select status = 'available' from field_slots where id = :'s1'), 'the cancelled slot goes back on sale');

-- Refunds are recorded by an admin
select set_config('request.jwt.claim.sub', :'op', false);
set role authenticated;
select test.fails(format('select public.record_refund(%L, 1000, %L, %L)', :'p1', 'Sent back', 'FT1'), 'not allowed', 'an operator cannot record a refund');
reset role;
select set_config('request.jwt.claim.sub', :'boss', false);
set role authenticated;
select test.ok(public.record_refund(:'p1', 20000, 'Part sent back', 'FT1') = 'partially_refunded', 'a part refund is recorded');
select test.fails(format('select public.record_refund(%L, 200000, %L, %L)', :'p1', 'Too much', 'FT2'), 'refund exceeds payment', 'a refund cannot exceed the payment');
select test.ok(public.record_refund(:'p1', 100000, 'Rest sent back', 'FT2') = 'refunded', 'the rest is recorded');
select test.ok((select count(*) from payments where id = :'p1') = 1, 'an admin sees the payment');
reset role;
select test.ok((select b.payment_status = 'refunded' from payments p join bookings b on b.id = p.booking_id where p.id = :'p1'), 'a full refund marks the booking refunded');
select set_config('request.jwt.claim.sub', :'boss', false);
set role authenticated;
select test.fails(format('update payment_refunds set amount_santim = 1 where payment_id = %L', :'p1'), 'permission denied', 'a recorded refund cannot be edited');
reset role;

-- Expiry lets the slot go, and money arriving late is owed back
select set_config('request.jwt.claim.sub', :'bob', false);
set role authenticated;
select payment_id as p2 from public.start_slot_payment(:'s2') \gset
reset role;
set role service_role;
select attempt_id as at2 from public.open_payment_attempt(:'p2', 'payo') \gset
select public.attempt_opened(:'at2', 'ord_test_2', 'https://pay.example/ord_test_2', null, null);
reset role;
update payments set expires_at = now() - interval '1 minute' where id = :'p2';
set role service_role;
select test.ok(public.expire_stale_payments() = 1, 'the sweep expires the lapsed payment');
reset role;
select test.ok((select p.status = 'expired' and b.status = 'cancelled' and s.status = 'available'
  from payments p join bookings b on b.id = p.booking_id join field_slots s on s.id = b.slot_id where p.id = :'p2'),
  'an expired hold lets its slot go');
set role service_role;
select test.ok(public.apply_payment_result('payo', 'ord_test_2', null, 'paid', 120000, 'ETB', null) = 'refund_due', 'money after the hold ended is owed back');
reset role;
select test.ok((select status = 'paid' and not applied and refund_due_santim = 120000 and failure_reason = 'Paid after the hold ended'
  from payments where id = :'p2'), 'the late payment is kept and flagged for refund');

-- A receipt under review keeps the hold for up to a day
select set_config('request.jwt.claim.sub', :'bob', false);
set role authenticated;
select payment_id as p3 from public.start_slot_payment(:'s3') \gset
reset role;
set role service_role;
select attempt_id as at3 from public.open_payment_attempt(:'p3', 'payo') \gset
select public.attempt_opened(:'at3', 'ord_test_3', null, null, null);
select public.apply_payment_result('payo', 'ord_test_3', null, 'under_review', null, null, null);
reset role;
select test.ok((select status = 'under_review' and expires_at > now() + interval '23 hours' from payments where id = :'p3'), 'a receipt under review extends the hold');
select set_config('request.jwt.claim.sub', :'bob', false);
set role authenticated;
select test.fails(format('select public.cancel_payment(%L)', :'p3'), 'payment cannot be cancelled', 'a receipt under review cannot be withdrawn');
reset role;
set role service_role;
select test.ok(public.apply_payment_result('payo', 'ord_test_3', null, 'paid', 100000, 'ETB', null) = 'refund_due', 'a short payment is owed back');
reset role;
select test.ok((select status = 'paid' and not applied and refund_due_santim = 100000 and failure_reason like 'Paid 1000%' from payments where id = :'p3'),
  'the wrong amount is named and the booking is not marked paid');
select test.ok((select b.status = 'held' and b.payment_status = 'unpaid' from payments p join bookings b on b.id = p.booking_id where p.id = :'p3'),
  'the booking was not paid by a wrong amount');

-- The payer can give up before paying
select set_config('request.jwt.claim.sub', :'alice', false);
set role authenticated;
select payment_id as p4 from public.start_slot_payment(:'s4') \gset
select public.cancel_payment(:'p4');
select test.ok((select p.status = 'cancelled' and b.status = 'cancelled' from payments p join bookings b on b.id = p.booking_id where p.id = :'p4'),
  'a cancelled payment releases its hold');
reset role;
select set_config('request.jwt.claim.sub', :'bob', false);
set role authenticated;
select test.fails(format('select public.cancel_payment(%L)', :'p4'), 'not allowed', 'nobody else cancels a payment');
reset role;

-- Dues
insert into groups (field_id, created_by, title, max_players, status)
  values (:'field', :'op', 'Pay Group', 10, 'recruiting') returning id as grp \gset
insert into group_dues (group_id, field_id, player_id, period_month, amount)
  values (:'grp', :'field', :'alice', date_trunc('month', current_date)::date, 300) returning id as due \gset

select set_config('request.jwt.claim.sub', :'bob', false);
set role authenticated;
select test.fails(format('select public.start_due_payment(%L)', :'due'), 'not allowed', 'a player cannot pay someone else''s due');
reset role;
select set_config('request.jwt.claim.sub', :'alice', false);
set role authenticated;
select payment_id as pd, amount_santim as ad from public.start_due_payment(:'due') \gset
select test.ok(:'ad'::bigint = 30000, 'a due is paid in santim');
reset role;

select set_config('request.jwt.claim.sub', :'op', false);
set role authenticated;
select test.fails(format('update group_dues set status = %L where id = %L', 'paid', :'due'), 'paid online',
  'the operator cannot mark a due paid in cash while it is being paid online');
select test.fails(format('update group_dues set amount = 1 where id = %L', :'due'), 'paid online',
  'nor change its amount');
reset role;

set role service_role;
select attempt_id as atd from public.open_payment_attempt(:'pd', 'payo') \gset
select public.attempt_opened(:'atd', 'ord_due_1', null, null, null);
select test.ok(public.apply_payment_result('payo', 'ord_due_1', null, 'paid', 30000, 'ETB', 'telebirr') = 'none', 'a due payment applies');
reset role;
select test.ok((select status = 'paid' and marked_by = :'alice' and note = 'Paid online' from group_dues where id = :'due'), 'the due is paid by the player');
select set_config('request.jwt.claim.sub', :'op', false);
set role authenticated;
select test.fails(format('update group_dues set status = %L where id = %L', 'unpaid', :'due'), 'paid online', 'the operator cannot mark an online due unpaid');
reset role;
select set_config('request.jwt.claim.sub', :'alice', false);
set role authenticated;
select test.fails(format('select public.start_due_payment(%L)', :'due'), 'nothing to pay', 'a paid due cannot be paid again');
reset role;

-- A due paid in cash meanwhile owes the online money back
insert into group_dues (group_id, field_id, player_id, period_month, amount)
  values (:'grp', :'field', :'alice', (date_trunc('month', current_date) + interval '1 month')::date, 300) returning id as due2 \gset
select set_config('request.jwt.claim.sub', :'alice', false);
set role authenticated;
select payment_id as pd2 from public.start_due_payment(:'due2') \gset
reset role;
update group_dues set status = 'paid' where id = :'due2';
set role service_role;
select attempt_id as atd2 from public.open_payment_attempt(:'pd2', 'payo') \gset
select public.attempt_opened(:'atd2', 'ord_due_2', null, null, null);
select test.ok(public.apply_payment_result('payo', 'ord_due_2', null, 'paid', 30000, 'ETB', null) = 'refund_due', 'a due settled elsewhere owes the payment back');
reset role;
select test.ok((select failure_reason = 'Due already settled' and refund_due_santim = 30000 from payments where id = :'pd2'), 'the reason is kept');

-- Audit
select test.ok(exists (select 1 from audit_log where table_name = 'payments'), 'payment changes are in the audit log');
select test.ok(exists (select 1 from audit_log where table_name = 'payment_refunds'), 'refunds are in the audit log');

select 'payments: ok';
