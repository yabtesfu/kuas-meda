// Replays Payo webhook bodies against the signature check and the event
// reader the webhook route uses. The approved body is the one payment.et
// shows; replace these with bodies recorded from Payo once real deliveries
// arrive. Duplicate deliveries and what each result does to a payment are
// covered in supabase/tests/payments.test.sql.
//
//   npm run test:payments

import { test } from "node:test";
import assert from "node:assert/strict";
import { hmacHex, payoSignatureOk } from "../../lib/payments/signature.ts";
import { readPayoEvent } from "../../lib/payments/payo-events.ts";

const SECRET = "km-test-payo-webhook-secret";
const API_KEY = "pgk_test_key";
const approved = { orderId: "ord_8h2k9f", status: "APPROVED", amount: 250, currency: "ETB" };

const sign = async (secret, raw) => `sha256=${await hmacHex(secret, raw)}`;

test("a body signed with the webhook secret passes", async () => {
  const raw = JSON.stringify(approved);
  assert.equal(await payoSignatureOk([SECRET, API_KEY], raw, await sign(SECRET, raw)), true);
});

test("a body signed with the API key passes, as payment.et describes", async () => {
  const raw = JSON.stringify(approved);
  assert.equal(await payoSignatureOk([SECRET, API_KEY], raw, await sign(API_KEY, raw)), true);
});

test("the sha256= prefix is optional", async () => {
  const raw = JSON.stringify(approved);
  assert.equal(await payoSignatureOk([SECRET], raw, await hmacHex(SECRET, raw)), true);
});

test("the signature covers the raw bytes, so reformatting breaks it", async () => {
  const raw = JSON.stringify(approved);
  const signature = await sign(SECRET, raw);
  assert.equal(await payoSignatureOk([SECRET], JSON.stringify(approved, null, 2), signature), false);
});

test("a changed amount is refused", async () => {
  const raw = JSON.stringify(approved);
  const signature = await sign(SECRET, raw);
  assert.equal(await payoSignatureOk([SECRET], JSON.stringify({ ...approved, amount: 1 }), signature), false);
});

test("another key, a missing header or junk is refused", async () => {
  const raw = JSON.stringify(approved);
  assert.equal(await payoSignatureOk([SECRET, API_KEY], raw, await sign("someone-else", raw)), false);
  assert.equal(await payoSignatureOk([SECRET], raw, null), false);
  assert.equal(await payoSignatureOk([SECRET], raw, "sha256=abc"), false);
  assert.equal(await payoSignatureOk([SECRET], raw, "sha256=" + "zz".repeat(32)), false);
});

test("no key configured refuses everything", async () => {
  const raw = JSON.stringify(approved);
  assert.equal(await payoSignatureOk(["", ""], raw, await sign("x", raw)), false);
});

test("an approved body pays, in santim", () => {
  assert.deepEqual(readPayoEvent(approved, null), {
    event: "status.approved",
    orderId: "ord_8h2k9f",
    result: "paid",
    paidSantim: 25000,
    currency: "ETB",
  });
});

test("payment.approved named in the body or the header pays", () => {
  assert.equal(readPayoEvent({ ...approved, event: "payment.approved" }, null).result, "paid");
  assert.equal(readPayoEvent({ orderId: "ord_1", amount: "250.50", currency: "etb" }, "payment.approved").paidSantim, 25050);
});

test("payment.rejected leaves the order open", () => {
  assert.equal(readPayoEvent({ orderId: "ord_1", event: "payment.rejected", status: "PENDING" }, null).result, "pending");
  assert.equal(readPayoEvent({ orderId: "ord_1", status: "REJECTED" }, null).result, "pending");
});

test("an event Payo has not documented is stored but not applied", () => {
  const e = readPayoEvent({ orderId: "ord_1", event: "order.expired" }, null);
  assert.equal(e.result, null);
  assert.equal(e.event, "order.expired");
});

test("a body without an order id or amount reads as unknown", () => {
  const e = readPayoEvent({ status: "APPROVED", amount: "lots" }, null);
  assert.equal(e.orderId, null);
  assert.equal(e.paidSantim, null);
});
