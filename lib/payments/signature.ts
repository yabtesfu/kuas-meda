// Web Crypto only, so it runs on the Worker. No imports, so the webhook
// tests can load this file straight from Node.

const encoder = new TextEncoder();

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> | null {
  if (!/^[0-9a-f]*$/i.test(hex) || hex.length % 2 !== 0) return null;
  const bytes = new Uint8Array(new ArrayBuffer(hex.length / 2));
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return bytes;
}

/** True when `signature` is the hex HMAC SHA256 of `message` under `secret`. */
export async function hmacMatches(secret: string, message: string, signature: string): Promise<boolean> {
  const expected = hexToBytes(signature.trim());
  if (!secret || !expected || expected.length !== 32) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  // subtle.verify compares in constant time.
  return crypto.subtle.verify("HMAC", key, expected, encoder.encode(message));
}

export async function hmacHex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(message)));
  return Array.from(mac, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Compares two secrets without stopping at the first difference. */
export function sameSecret(a: string, b: string): boolean {
  const x = encoder.encode(a);
  const y = encoder.encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

/**
 * Chapa's `x-chapa-signature`: an HMAC SHA256 of the event body under the
 * webhook secret. Chapa's own sample signs JSON.stringify of the parsed body,
 * so both that and the raw bytes are accepted; either way the key is needed.
 */
export async function chapaSignatureOk(secret: string, rawBody: string, signature: string | null): Promise<boolean> {
  if (!signature) return false;
  if (await hmacMatches(secret, rawBody, signature)) return true;
  try {
    return await hmacMatches(secret, JSON.stringify(JSON.parse(rawBody)), signature);
  } catch {
    return false;
  }
}

/**
 * Payo's `x-pygate-signature`: `sha256=` and the hex HMAC SHA256 of the raw
 * body. payment.et says the signing key is the project API key, and the
 * dashboard also issues a webhook secret, so each key given is tried.
 */
export async function payoSignatureOk(secrets: string[], rawBody: string, signature: string | null): Promise<boolean> {
  if (!signature) return false;
  const hex = signature.trim().replace(/^sha256=/i, "");
  for (const secret of secrets) {
    if (secret && (await hmacMatches(secret, rawBody, hex))) return true;
  }
  return false;
}
