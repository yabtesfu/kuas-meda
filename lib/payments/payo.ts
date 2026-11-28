import "server-only";

import type { PaymentProvider } from "./provider";
import { payoSignatureOk } from "./signature";
import { readPayoEvent } from "./payo-events";

// Payo (payment.et): receipt based bank transfers into Kuas Meda's merchant
// account. Webhooks are the only source of truth it documents; there is no
// documented order lookup or refund.
export const payo: PaymentProvider = {
  name: "payo",

  // TODO(Phase 5): POST {PAYO_API_BASE_URL}/v1/orders with x-api-key and
  // { amount, description, callbackUrl }. Payo's public page does not show
  // the response fields (order id, payment URL, expiry) or the idempotency
  // header, so this waits for the authenticated API reference.
  async createPayment() {
    return { ok: false, error: "Payo checkout is not connected yet.", raw: null };
  },

  async readWebhook(rawBody, headers) {
    const secrets = [process.env.PAYO_WEBHOOK_SECRET ?? "", process.env.PAYO_API_KEY ?? ""];
    if (!(await payoSignatureOk(secrets, rawBody, headers.get("x-pygate-signature")))) return null;
    let body: unknown;
    try {
      body = JSON.parse(rawBody);
    } catch {
      return null;
    }
    const e = readPayoEvent(body, headers.get("x-pygate-event"));
    return {
      deliveryId: headers.get("x-pygate-delivery-id"),
      event: e.event,
      orderId: e.orderId,
      reference: null,
      result: e.result,
      paidSantim: e.paidSantim,
      currency: e.currency,
      method: null,
      body,
    };
  },
};
