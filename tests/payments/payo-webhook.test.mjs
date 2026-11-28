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
import { readPayoEvent, readPayoOrder } from "../../lib/payments/payo-events.ts";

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

test("amountMinor, when Payo sends it, is taken as santim", () => {
  assert.equal(readPayoEvent({ ...approved, amountMinor: 25000 }, null).paidSantim, 25000);
});

// Payo's answer to POST /v1/orders, recorded on 2026-11-28.
const order = {
  orderId: "lavormnk5dnl4lcqwo0yreg3",
  paymentUrl: "https://checkout.payment.et/pay/lavormnk5dnl4lcqwo0yreg3",
  expiresInSeconds: 600,
  expiresAt: "2026-11-28T21:42:39.194Z",
  amount: 10,
  amountMinor: 1000,
  currency: "ETB",
  description: "Kuas Meda test order",
};

test("an order Payo opened for our amount gives its link and expiry", () => {
  assert.deepEqual(readPayoOrder(order, 1000), {
    ok: true,
    orderId: "lavormnk5dnl4lcqwo0yreg3",
    checkoutUrl: "https://checkout.payment.et/pay/lavormnk5dnl4lcqwo0yreg3",
    expiresAt: "2026-11-28T21:42:39.194Z",
  });
});

test("an order for another amount or currency is refused", () => {
  assert.equal(readPayoOrder(order, 1200).ok, false);
  assert.equal(readPayoOrder({ ...order, currency: "USD" }, 1000).ok, false);
});

test("an answer without an order id or an https link is refused", () => {
  assert.equal(readPayoOrder({ ...order, orderId: "" }, 1000).ok, false);
  assert.equal(readPayoOrder({ ...order, paymentUrl: "http://checkout.payment.et/pay/x" }, 1000).ok, false);
  assert.deepEqual(readPayoOrder({ error: "Invalid amount" }, 1000), { ok: false, error: "Invalid amount" });
});
