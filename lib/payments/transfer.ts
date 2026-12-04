import "server-only";

import type { PaymentProvider } from "./provider";
import {
  parseCbeReceipt,
  parseTelebirrReceipt,
  type BankReceipt,
  type ReceiptInput,
  type ReceivingAccount,
} from "./receipts";

// Bank transfer straight to Kuas Meda's account, checked against the bank's
// own receipt. There is no checkout to open: the attempt's page on this site
// shows where to send the money and takes the receipt.

/** Where players send the money. Null until TRANSFER_CBE_ACCOUNT and TRANSFER_ACCOUNT_NAME are set. */
export function receivingAccount(): ReceivingAccount | null {
  const cbeAccount = (process.env.TRANSFER_CBE_ACCOUNT ?? "").replace(/\D/g, "");
  const name = (process.env.TRANSFER_ACCOUNT_NAME ?? "").trim();
  if (cbeAccount.length < 10 || !name) return null;
  const phone = (process.env.TRANSFER_TELEBIRR_PHONE ?? "").replace(/\D/g, "");
  return { cbeAccount, name, telebirrPhone: phone.length >= 9 ? phone : null };
}

export const transfer: PaymentProvider = {
  name: "transfer",

  async createPayment(input) {
    return {
      ok: true,
      orderId: input.reference,
      checkoutUrl: `/dashboard/player/payments/transfer?ref=${input.reference}`,
      expiresAt: null,
      raw: {},
    };
  },

  // Nothing calls back: the player hands the receipt in on our page.
  async readWebhook() {
    return null;
  },
};

export type Lookup =
  | { kind: "found"; receipt: BankReceipt; raw: unknown }
  | { kind: "not_found" }
  | { kind: "unreachable"; why: string };

// The CBE receipt site's own headers; without X-App-ID and X-App-Version the
// API answers 400. Copied from cheki's manifest (2026-10), so they may change.
const CBE_HEADERS = {
  "X-App-ID": "d1292e42-7400-49de-a2d3-9731caa4c819",
  "X-App-Version": "0a01980b-9859-1369-8198-59f403820000",
  Origin: "https://mbreciept.cbe.com.et",
  Referer: "https://mbreciept.cbe.com.et/",
  Accept: "application/json",
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
};

async function readCapped(res: Response, max: number): Promise<string> {
  const text = await res.text();
  return text.slice(0, max);
}

async function lookupCbe(ref: string): Promise<Lookup> {
  let res: Response;
  try {
    res = await fetch(`https://mb.cbe.com.et/api/v1/transactions/public/transaction-detail/${encodeURIComponent(ref)}`, {
      headers: CBE_HEADERS,
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    return { kind: "unreachable", why: `CBE did not answer (${error instanceof Error ? error.name : "error"})` };
  }
  const text = await readCapped(res, 200_000);
  // An unknown receipt id answers 404, or 500 "Invalid or tampered legacy token".
  if (res.status === 404 || (res.status >= 400 && /tampered|not found|invalid/i.test(text))) return { kind: "not_found" };
  if (!res.ok) return { kind: "unreachable", why: `CBE answered ${res.status}` };
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return { kind: "unreachable", why: "CBE sent something other than a receipt" };
  }
  const receipt = parseCbeReceipt(body);
  return receipt ? { kind: "found", receipt, raw: body } : { kind: "not_found" };
}

// Telebirr's receipt page refuses servers outside Ethiopia. TELEBIRR_RELAY_URL
// can name a relay inside the country that answers with the same page for
// `${relay}${ref}`; without one the Worker asks Telebirr directly, and a
// timeout sends the receipt to an admin.
async function lookupTelebirr(ref: string): Promise<Lookup> {
  // Telebirr only answers from inside Ethiopia; the relay (scripts/telebirr-relay.mjs) runs there.
  const relay = process.env.TELEBIRR_RELAY_URL?.trim().replace(/\/+$/, "");
  const url = relay
    ? `${relay}/receipt/${encodeURIComponent(ref)}`
    : `https://transactioninfo.ethiotelecom.et/receipt/${encodeURIComponent(ref)}`;
  let res: Response;
  try {
    res = await fetch(url, {
      headers: {
        Accept: "text/html",
        "User-Agent": CBE_HEADERS["User-Agent"],
        ...(relay ? { "x-relay-key": process.env.TELEBIRR_RELAY_KEY ?? "" } : {}),
      },
      cache: "no-store",
      signal: AbortSignal.timeout(relay ? 15_000 : 8_000),
    });
  } catch (error) {
    return { kind: "unreachable", why: `Telebirr did not answer (${error instanceof Error ? error.name : "error"})` };
  }
  if (!res.ok) return { kind: "unreachable", why: `Telebirr answered ${res.status}` };
  const html = await readCapped(res, 400_000);
  if (/This request is not correct/i.test(html)) return { kind: "not_found" };
  const receipt = parseTelebirrReceipt(html);
  return receipt
    ? { kind: "found", receipt, raw: { length: html.length } }
    : { kind: "unreachable", why: "Telebirr's page could not be read" };
}

/** Asks the bank for one receipt. An older CBE FT reference has no public lookup, so it waits for an admin. */
export async function lookupReceipt(input: ReceiptInput): Promise<Lookup> {
  if (input.bank === "cbe") return lookupCbe(input.ref);
  if (input.bank === "telebirr") return lookupTelebirr(input.ref);
  return { kind: "unreachable", why: "An FT reference is checked by hand; the CBE receipt link is checked at once" };
}
