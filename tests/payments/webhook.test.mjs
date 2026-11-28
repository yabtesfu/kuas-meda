// Replays Chapa webhook bodies against the signature check the webhook
// route uses. The bodies follow the charge.success sample on
// https://developer.chapa.co/integrations/webhooks; replace them with bodies
// recorded from sandbox once the test keys are in place.
//
//   npm run test:payments

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chapaSignatureOk, hmacHex, sameSecret } from "../../lib/payments/signature.ts";

const SECRET = "km-test-webhook-secret";
const events = JSON.parse(readFileSync(new URL("./chapa-events.json", import.meta.url), "utf8"));

for (const event of events) {
  test(`${event.event} signed over the raw body passes`, async () => {
    const raw = JSON.stringify(event, null, 2);
    assert.equal(await chapaSignatureOk(SECRET, raw, await hmacHex(SECRET, raw)), true);
  });

  test(`${event.event} signed the way Chapa's sample does passes`, async () => {
    const raw = JSON.stringify(event, null, 2);
    assert.equal(await chapaSignatureOk(SECRET, raw, await hmacHex(SECRET, JSON.stringify(JSON.parse(raw)))), true);
  });

  test(`${event.event} with a changed amount is refused`, async () => {
    const raw = JSON.stringify(event);
    const signature = await hmacHex(SECRET, raw);
    const tampered = JSON.stringify({ ...event, amount: "1.00" });
    assert.equal(await chapaSignatureOk(SECRET, tampered, signature), false);
  });
}

test("a body signed with another secret is refused", async () => {
  const raw = JSON.stringify(events[0]);
  assert.equal(await chapaSignatureOk(SECRET, raw, await hmacHex("someone-else", raw)), false);
});

test("a missing, short or non hex signature is refused", async () => {
  const raw = JSON.stringify(events[0]);
  assert.equal(await chapaSignatureOk(SECRET, raw, null), false);
  assert.equal(await chapaSignatureOk(SECRET, raw, "abc"), false);
  assert.equal(await chapaSignatureOk(SECRET, raw, "zz".repeat(32)), false);
});

test("no secret configured refuses everything", async () => {
  const raw = JSON.stringify(events[0]);
  assert.equal(await chapaSignatureOk("", raw, await hmacHex("x", raw)), false);
});

test("the cron secret compare", () => {
  assert.equal(sameSecret("abc", "abc"), true);
  assert.equal(sameSecret("abc", "abd"), false);
  assert.equal(sameSecret("abc", "abcd"), false);
  assert.equal(sameSecret("", "x"), false);
});
