import "server-only";

import type { GatewayAnswer, PaymentProvider } from "./provider";
import { chapaSignatureOk } from "./signature";

// https://developer.chapa.co/integrations/accept-payments and the pages next
// to it. Amounts go out as birr strings and come back as birr numbers.
const API = "https://api.chapa.co/v1";

const headers = () => ({
  Authorization: `Bearer ${process.env.CHAPA_SECRET_KEY}`,
  "Content-Type": "application/json",
});

const birr = (santim: number) => (santim / 100).toFixed(2);

const toSantim = (value: unknown): number | null => {
  const n = Number(value);
  return value === null || value === undefined || value === "" || !Number.isFinite(n) ? null : Math.round(n * 100);
};

async function call(path: string, init?: RequestInit): Promise<{ status: number; body: Record<string, unknown> } | null> {
  try {
    const res = await fetch(`${API}${path}`, { ...init, headers: headers(), cache: "no-store" });
    const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    return { status: res.status, body };
  } catch (error) {
    console.error("chapa: request failed", path, error);
    return null;
  }
}

export const chapa: PaymentProvider = {
  name: "chapa",

  async initialize(input) {
    const res = await call("/transaction/initialize", {
      method: "POST",
      body: JSON.stringify({
        amount: birr(input.amountSantim),
        currency: "ETB",
        email: input.email,
        first_name: input.firstName,
        last_name: input.lastName,
        tx_ref: input.txRef,
        callback_url: input.callbackUrl,
        return_url: input.returnUrl,
        subaccounts: { id: input.subaccountId },
        customization: { title: "Kuas Meda", description: input.description },
      }),
    });
    const data = res?.body.data as { checkout_url?: string } | undefined;
    if (res && res.status < 300 && data?.checkout_url) return { ok: true, checkoutUrl: data.checkout_url };
    const message = res?.body.message;
    return {
      ok: false,
      error: typeof message === "string" ? message : "The payment gateway could not be reached.",
      raw: res?.body ?? null,
    };
  },

  async verify(txRef) {
    const res = await call(`/transaction/verify/${encodeURIComponent(txRef)}`);
    // 401 and 403 mean our key is wrong, which says nothing about the payment.
    if (!res || res.status >= 500 || res.status === 401 || res.status === 403) return null;
    const data = (res.body.data ?? {}) as Record<string, unknown>;
    const status = String(data.status ?? "").toLowerCase();
    // A tx_ref Chapa does not know yet (checkout never opened) is not paid.
    const result: GatewayAnswer["result"] =
      res.status >= 400 ? "pending"
      : ["success", "successful", "refunded", "reversed"].includes(status) ? "success"
      : ["failed", "cancelled", "canceled"].includes(status) ? "failed"
      : "pending";
    return {
      result,
      paidSantim: toSantim(data.amount),
      currency: typeof data.currency === "string" ? data.currency : null,
      providerRef: typeof data.reference === "string" ? data.reference : null,
      method: typeof data.method === "string" ? data.method : typeof data.payment_method === "string" ? data.payment_method : null,
      feeSantim: toSantim(data.charge),
      raw: res.body,
    };
  },

  async refund(txRef, amountSantim, reason) {
    const res = await call(`/refund/${encodeURIComponent(txRef)}`, {
      method: "POST",
      body: JSON.stringify({ reason, amount: birr(amountSantim), reference: `${txRef}_r` }),
    });
    return { ok: !!res && res.status < 300 && res.body.status === "success", raw: res?.body ?? null };
  },

  async verifyWebhook(rawBody, requestHeaders) {
    const secret = process.env.CHAPA_WEBHOOK_SECRET ?? "";
    const ok = await chapaSignatureOk(secret, rawBody, requestHeaders.get("x-chapa-signature"));
    let txRef: string | null = null;
    try {
      const body = JSON.parse(rawBody) as Record<string, unknown>;
      const ref = body.tx_ref ?? body.trx_ref;
      txRef = typeof ref === "string" ? ref : null;
    } catch {
      txRef = null;
    }
    return { ok, txRef };
  },
};
