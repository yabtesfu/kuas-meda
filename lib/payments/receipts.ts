// The Telebirr QR decoder and the receipt formats follow cheki
// (github.com/1RB/cheki, MIT, Copyright (c) 2026 cheki contributors); the
// masked account comparison follows verifier-api (github.com/Vixen878/verifier-api, MIT).

export type Bank = "cbe" | "telebirr";

/** Which receipt to ask the bank for. "cbe-ft" is an older CBE reference with no public lookup. */
export type ReceiptInput =
  | { bank: "cbe"; ref: string }
  | { bank: "cbe-ft"; ref: string }
  | { bank: "telebirr"; ref: string };

/** A receipt as the bank's own record shows it. */
export type BankReceipt = {
  bank: Bank;
  /** The transaction the record names: CBE's FT number, Telebirr's invoice number. */
  transactionRef: string | null;
  amountSantim: number | null;
  currency: string | null;
  payerName: string | null;
  receiverName: string | null;
  /** As printed: CBE masks it (1****2292), Telebirr prints a bank account in full. */
  receiverAccount: string | null;
  /** ISO time with its offset; the banks print Addis Ababa wall clock. */
  paidAt: string | null;
  /** Telebirr's transaction status ("Completed"); CBE only shows finished transfers. */
  status: string | null;
  /** The reason or note the payer typed. */
  reason: string | null;
};

const MAX_INPUT = 4096;

// --- Telebirr receipt QR -------------------------------------------------------
// base64 of an ASCII hex string read as EMVCo style TLV (2 character tag, 2
// decimal digit length): tag 81 holds a byte TLV whose tag 00 is the 10
// character transaction number, and tag 63 is a CRC-16/CCITT-FALSE over every
// character before its value, "6304" included.

const HEX_RE = /^[0-9A-Fa-f]+$/;
const B64_RE = /^[A-Za-z0-9+/]+={0,2}$/;
const TELEBIRR_REF_RE = /^[A-Z0-9]{10}$/;

export function crc16CcittFalse(text: string): number {
  let crc = 0xffff;
  for (let i = 0; i < text.length; i++) {
    crc ^= (text.charCodeAt(i) & 0xff) << 8;
    for (let b = 0; b < 8; b++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc;
}

function base64ToText(s: string): string | null {
  let t = s.replace(/-/g, "+").replace(/_/g, "/");
  if (!B64_RE.test(t) || t.length % 4 === 1) return null;
  if (t.length % 4) {
    if (t.includes("=")) return null;
    t += "=".repeat(4 - (t.length % 4));
  }
  try {
    return atob(t);
  } catch {
    return null;
  }
}

/** The transaction number inside a Telebirr receipt QR, or null when the text is not one. */
export function telebirrQrReference(text: string): string | null {
  const raw = text.replace(/\s+/g, "");
  if (!raw || raw.length > 1024) return null;
  const decoded = base64ToText(raw);
  const hex = decoded && decoded.length % 2 === 0 && HEX_RE.test(decoded) ? decoded : null;
  if (!hex || hex.length > 512) return null;

  const entries: { tag: string; value: string; at: number }[] = [];
  for (let i = 0; i < hex.length; ) {
    if (entries.length >= 16 || i + 4 > hex.length) return null;
    const len = hex.slice(i + 2, i + 4);
    if (!/^\d\d$/.test(len)) return null;
    const at = i + 4;
    const end = at + Number(len);
    if (Number(len) === 0 || end > hex.length) return null;
    entries.push({ tag: hex.slice(i, i + 2).toUpperCase(), value: hex.slice(at, end), at });
    i = end;
  }
  const crc = entries[entries.length - 1];
  if (entries.length < 2 || crc.tag !== "63" || !/^[0-9A-Fa-f]{4}$/.test(crc.value)) return null;
  if (crc16CcittFalse(hex.slice(0, crc.at)) !== parseInt(crc.value, 16)) return null;

  const inner = entries.filter((e) => e.tag === "81");
  if (inner.length !== 1 || inner[0].value.length % 2 !== 0) return null;
  const bytes: number[] = [];
  for (let i = 0; i < inner[0].value.length; i += 2) bytes.push(parseInt(inner[0].value.slice(i, i + 2), 16));
  for (let i = 0; i + 2 <= bytes.length; ) {
    const [tag, len] = [bytes[i], bytes[i + 1]];
    if (len >= 0x80 || i + 2 + len > bytes.length) return null;
    if (tag === 0x00) {
      const ref = String.fromCharCode(...bytes.slice(i + 2, i + 2 + len));
      return TELEBIRR_REF_RE.test(ref) ? ref : null;
    }
    i += 2 + len;
  }
  return null;
}

// --- What the player hands in ----------------------------------------------------

const looksLikeTelebirrRef = (s: string) => TELEBIRR_REF_RE.test(s) && /[A-Z]/.test(s) && /\d/.test(s);
const CBE_TOKEN_RE = /^(?:v\d{1,2}-)?[A-Za-z0-9]{10,64}$/;
const FT_RE = /^FT[A-Z0-9]{8,12}$/i;

/**
 * Finds the receipt in what the player pasted or scanned: a receipt link, the
 * Telebirr QR text, a bank SMS, or a bare reference. Null when none is there.
 */
export function readReceiptInput(input: string): ReceiptInput | null {
  const text = input.slice(0, MAX_INPUT).trim();
  if (!text) return null;

  const cbeLink = text.match(/(?:mbreciept\.cbe\.com\.et|mb\.cbe\.com\.et\/api\/v1\/transactions\/public\/transaction-detail)\/((?:v\d{1,2}-)?[A-Za-z0-9]{10,64})/);
  if (cbeLink && !FT_RE.test(cbeLink[1])) return { bank: "cbe", ref: cbeLink[1] };
  const teleLink = text.match(/transactioninfo\.ethiotelecom\.et\/receipt\/([A-Za-z0-9]{10})\b/);
  if (teleLink) return { bank: "telebirr", ref: teleLink[1].toUpperCase() };
  const ftLink = text.match(/apps\.cbe\.com\.et(?::\d+)?\/\?id=(FT[A-Z0-9]{8,12}?)(\d{8})?\b/i);
  if (ftLink) return { bank: "cbe-ft", ref: ftLink[1].toUpperCase() };

  for (const token of text.split(/\s+/)) {
    if (token.length >= 40) {
      const ref = telebirrQrReference(token);
      if (ref) return { bank: "telebirr", ref };
    }
  }

  // Telebirr's SMS: "... Your transaction number is DKT6SPTX9M ..."
  const sms = text.match(/transaction (?:number|no\.?|id)(?: is)?[:\s]+([A-Z0-9]{10})\b/i);
  if (sms && looksLikeTelebirrRef(sms[1].toUpperCase())) return { bank: "telebirr", ref: sms[1].toUpperCase() };
  const ftInText = text.match(/\b(FT[A-Z0-9]{10})\b/i);

  const bare = text.replace(/^["'`]+|["'`.,;]+$/g, "");
  if (!/\s/.test(bare)) {
    if (looksLikeTelebirrRef(bare)) return { bank: "telebirr", ref: bare };
    if (FT_RE.test(bare)) return { bank: "cbe-ft", ref: bare.toUpperCase() };
    if (CBE_TOKEN_RE.test(bare) && !/^\d+$/.test(bare)) return { bank: "cbe", ref: bare };
  }
  if (ftInText) return { bank: "cbe-ft", ref: ftInText[1].toUpperCase() };
  return null;
}

// --- What the bank answers ---------------------------------------------------------

const clean = (v: unknown): string | null => {
  if (typeof v === "number" && Number.isFinite(v)) return String(v);
  return typeof v === "string" && v.trim() ? v.trim().replace(/\s+/g, " ") : null;
};

/** "1,250.00" or "1250 Birr" as santim. */
export function toSantim(v: unknown): number | null {
  const s = clean(v);
  const m = s?.replace(/,/g, "").match(/(\d{1,12}(?:\.\d{1,2})?)/);
  return m ? Math.round(Number(m[1]) * 100) : null;
}

/** A bank time without an offset is Addis Ababa wall clock (UTC+3, no daylight saving). */
function addisTime(v: string | null): string | null {
  if (!v) return null;
  const dmy = v.match(/^(\d{2})-(\d{2})-(\d{4})\s+(\d{2}:\d{2}:\d{2})$/);
  const iso = dmy ? `${dmy[3]}-${dmy[2]}-${dmy[1]}T${dmy[4]}` : v.replace(" ", "T");
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?/.test(iso)) return null;
  const withZone = /(Z|[+-]\d{2}:?\d{2})$/.test(iso) ? iso : `${iso}+03:00`;
  return Number.isNaN(Date.parse(withZone)) ? null : withZone;
}

/**
 * CBE's answer for a receipt id, from
 * mb.cbe.com.et/api/v1/transactions/public/transaction-detail/{id}. Null when
 * it is not a receipt.
 */
export function parseCbeReceipt(body: unknown): BankReceipt | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  const id = clean(b.id);
  const amountSantim = toSantim(b.amountCredited) ?? toSantim(b.amountDebited);
  if (!id || !amountSantim) return null;
  return {
    bank: "cbe",
    transactionRef: id,
    amountSantim,
    currency: (clean(b.creditCurrency) ?? "ETB").toUpperCase(),
    payerName: clean(b.debitAccountHolder),
    receiverName: clean(b.creditAccountHolder),
    receiverAccount: clean(b.creditAccountNo),
    paidAt: addisTime(Array.isArray(b.dateTimes) ? clean(b.dateTimes[0]) : clean(b.dateTime)),
    status: null,
    reason: Array.isArray(b.paymentDetails) ? clean(b.paymentDetails[0]) : null,
  };
}

const decodeEntities = (s: string) =>
  s.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"');

/** The text of every table cell, in order. */
// Telebirr's page leaves its label cells open (<td>label <td>value</td>), so a
// cell runs from one <td> to the next cell, row or table tag, closed or not.
function cells(html: string): string[] {
  const out: string[] = [];
  for (const part of html.slice(0, 400_000).split(/<t[dh]\b[^>]*>/i).slice(1, 601)) {
    const inner = part.split(/<\/t[dh]>|<\/?tr\b|<\/?table\b/i)[0];
    out.push(decodeEntities(inner.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim());
  }
  return out;
}

/**
 * Telebirr's receipt page, transactioninfo.ethiotelecom.et/receipt/{ref}: rows
 * of "Amharic/English label" cells each followed by its value, and an invoice
 * row whose three labels (Invoice No., Payment date, Settled Amount) come
 * before their three values. Null when it is not a receipt.
 */
export function parseTelebirrReceipt(html: string): BankReceipt | null {
  if (!/telebirr/i.test(html) || /This request is not correct/i.test(html)) return null;
  const c = cells(html);
  const isLabel = (s: string) => /[ሀ-፿]/.test(s) && s.includes("/");
  const after = (label: RegExp): string | null => {
    const i = c.findIndex((s) => label.test(s));
    if (i < 0) return null;
    for (let j = i + 1; j < Math.min(i + 3, c.length); j++) if (c[j] && !isLabel(c[j])) return c[j];
    return null;
  };

  let invoice: string | null = null;
  let date: string | null = null;
  let settled: string | null = null;
  const inv = c.findIndex((s) => /Invoice No/i.test(s));
  if (inv >= 0) {
    const values = c.slice(inv + 1, inv + 12).filter((s) => s && !isLabel(s) && !/Invoice No|Payment date|Settled Amount/i.test(s));
    if (values.length >= 3 && /^\d{2}-\d{2}-\d{4} \d{2}:\d{2}:\d{2}$/.test(values[1]) && /Birr/i.test(values[2])) {
      [invoice, date, settled] = values;
    }
  }
  settled ??= after(/Settled Amount/i);
  date ??= c.find((s) => /^\d{2}-\d{2}-\d{4} \d{2}:\d{2}:\d{2}$/.test(s)) ?? null;

  const bankRaw = after(/Bank account number/i);
  const bankAccount = bankRaw?.match(/^(\d{10,16})\s*(.*)$/);
  const amountSantim = toSantim(settled);
  if (!invoice || !amountSantim) return null;
  return {
    bank: "telebirr",
    transactionRef: invoice.toUpperCase(),
    amountSantim,
    currency: "ETB",
    payerName: after(/Payer Name/i),
    receiverName: bankAccount?.[2] || after(/Credited Party name/i),
    receiverAccount: bankAccount?.[1] ?? after(/Credited party account no/i),
    paidAt: addisTime(date),
    status: after(/transaction status/i),
    reason: after(/Payment Reason/i) ?? after(/Customer Note/i),
  };
}

// --- Did the money reach Kuas Meda -----------------------------------------------

/** Where players send the money, from TRANSFER_CBE_ACCOUNT and friends. */
export type ReceivingAccount = {
  cbeAccount: string;
  name: string;
  /** A Telebirr wallet that also takes payments, if any (09..., 2519...). */
  telebirrPhone: string | null;
};

const digits = (s: string) => s.replace(/\D/g, "");

/** Upper case letters only, honorifics dropped, so "Mr Yabetse  Tesfaye" meets "YABETSE TESFAYE". */
export function nameKey(s: string | null): string {
  return (s ?? "")
    .toUpperCase()
    .replace(/[^A-Z\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w && !["MR", "MRS", "MS", "MISS", "DR", "ATO", "W", "WRO", "WT"].includes(w))
    .join(" ");
}

/** The payer's name on a receipt is often cut short, so every word printed must be in ours, in order. */
export function namesMatch(printed: string | null, ours: string): boolean {
  const a = nameKey(printed).split(" ").filter(Boolean);
  const b = nameKey(ours).split(" ");
  if (a.length < 2) return false;
  let j = 0;
  for (const w of a) {
    while (j < b.length && b[j] !== w) j++;
    if (j++ >= b.length) return false;
  }
  return true;
}

/**
 * Whether a printed account is ours. CBE masks all but the first digit and the
 * last four (1****2292), so a masked match is weak and the caller also checks
 * the name. A phone is compared after turning 09... into 2519....
 */
export function accountMatches(printed: string | null, ours: string): "full" | "masked" | "no" {
  if (!printed) return "no";
  const p = printed.replace(/[^0-9*]/g, "");
  const o = digits(ours);
  const phone = (s: string) => (s.startsWith("0") ? `251${s.slice(1)}` : s);
  if (!p.includes("*")) return phone(p) === phone(o) && o.length >= 9 ? "full" : "no";
  const [head, tail] = [p.slice(0, p.indexOf("*")), p.slice(p.lastIndexOf("*") + 1)];
  const full = phone(o);
  if (head.length + tail.length < 5) return "no";
  return (full.startsWith(head) || o.startsWith(head)) && o.endsWith(tail) ? "masked" : "no";
}

/** Whether the receipt names Kuas Meda's account as the one credited. */
export function paidToUs(r: BankReceipt, to: ReceivingAccount): boolean {
  const cbe = accountMatches(r.receiverAccount, to.cbeAccount);
  if (cbe === "full") return true;
  if (cbe === "masked") return namesMatch(r.receiverName, to.name);
  if (r.bank === "telebirr" && to.telebirrPhone) {
    const wallet = accountMatches(r.receiverAccount, to.telebirrPhone);
    return wallet === "full" || (wallet === "masked" && namesMatch(r.receiverName, to.name));
  }
  return false;
}

/** The short code a player types as the transfer's reason, from the attempt reference. */
export function paymentCode(reference: string): string {
  return `KM${reference.replace(/^km_/, "").slice(0, 6).toUpperCase()}`;
}

export const codeOnReceipt = (r: BankReceipt, code: string) =>
  (r.reason ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").includes(code);

export type Expected = {
  amountSantim: number;
  /** When the payment was started; a transfer made before it cannot be for it. */
  createdAt: string;
  code: string;
  to: ReceivingAccount;
};

export type Decision =
  | { result: "paid" }
  | { result: "review"; note: string }
  | { result: "reject"; message: string };

/**
 * Whether a receipt the bank confirmed pays this payment. The database still
 * owes back anything short or above the price, and refuses a transaction that
 * already paid.
 */
export function decideReceipt(r: BankReceipt, expected: Expected, now = new Date()): Decision {
  if (r.status && !/^completed$/i.test(r.status)) {
    return { result: "reject", message: `That transfer is ${r.status.toLowerCase()}, not completed.` };
  }
  if ((r.currency ?? "ETB") !== "ETB") return { result: "reject", message: "That transfer is not in birr." };
  if (!paidToUs(r, expected.to)) {
    return { result: "reject", message: "That transfer went to another account. Send it to the account shown here." };
  }
  // Ten minutes either way covers a bank clock that runs off ours.
  const paid = r.paidAt ? Date.parse(r.paidAt) : NaN;
  const slack = 10 * 60_000;
  if (Number.isNaN(paid)) return { result: "review", note: "The receipt shows no time" };
  if (paid < Date.parse(expected.createdAt) - slack) {
    return { result: "reject", message: "That transfer was made before this payment started. Send a new one for this booking." };
  }
  if (paid > now.getTime() + slack) return { result: "review", note: "The receipt's time is in the future" };
  return { result: "paid" };
}
