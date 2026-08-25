"use client";

import {
  finishPasskeyLogin,
  finishPasskeyRegistration,
  startPasskeyLogin,
  startPasskeyRegistration,
} from "@/lib/auth/passkey-actions";

/**
 * Browser half of the passkey ceremonies: base64url plumbing around
 * navigator.credentials, with the server actions on either side.
 */

function toBytes(b64url: string): Uint8Array<ArrayBuffer> {
  const b64 = b64url.replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(b64.padEnd(b64.length + ((4 - (b64.length % 4)) % 4), "="));
  const view = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) view[i] = raw.charCodeAt(i);
  return view;
}
function toB64url(buf: ArrayBuffer): string {
  let s = "";
  const bytes = new Uint8Array(buf);
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Can this device do platform (biometric / PIN) passkeys at all? */
export async function passkeysSupported(): Promise<boolean> {
  if (typeof window === "undefined" || !window.PublicKeyCredential) return false;
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

const ENROLLED_KEY = "km-passkey-hint";

/** Device-local hint that a passkey exists (drives the login page UI). */
export function passkeyHint(): string | null {
  try {
    return localStorage.getItem(ENROLLED_KEY);
  } catch {
    return null;
  }
}
function rememberPasskey(identifier: string) {
  try {
    localStorage.setItem(ENROLLED_KEY, identifier);
  } catch {
    /* private browsing */
  }
}

/** Register a passkey for the signed-in user. */
export async function enrollPasskey(): Promise<{ ok: boolean; error?: string }> {
  const start = await startPasskeyRegistration();
  if (!start.ok) return { ok: false, error: start.error };

  try {
    const credential = (await navigator.credentials.create({
      publicKey: {
        challenge: toBytes(start.challenge),
        rp: { id: start.rpId, name: "Kuas Meda" },
        user: {
          id: new TextEncoder().encode(start.userId),
          name: start.userName,
          displayName: start.displayName,
        },
        pubKeyCredParams: [
          { type: "public-key", alg: -7 },
          { type: "public-key", alg: -257 },
        ],
        authenticatorSelection: {
          authenticatorAttachment: "platform",
          residentKey: "preferred",
          userVerification: "required",
        },
        excludeCredentials: start.excludeIds.map((id) => ({
          type: "public-key",
          id: toBytes(id),
        })),
        attestation: "none",
        timeout: 60000,
      },
    })) as PublicKeyCredential | null;
    if (!credential) return { ok: false, error: "cancelled" };

    const response = credential.response as AuthenticatorAttestationResponse;
    const result = await finishPasskeyRegistration({
      attestationObjectB64: toB64url(response.attestationObject),
      clientDataJSONB64: toB64url(response.clientDataJSON),
      label: navigator.userAgent.includes("Windows")
        ? "Windows Hello"
        : navigator.userAgent.includes("Mac")
          ? "Touch ID"
          : "This device",
    });
    if (result.ok) rememberPasskey(start.userName);
    return result;
  } catch (err) {
    const cancelled =
      err instanceof DOMException &&
      (err.name === "NotAllowedError" || err.name === "AbortError");
    return { ok: false, error: cancelled ? "cancelled" : "failed" };
  }
}

/** Sign in with a passkey; returns the token exchange material on success. */
export async function signInWithPasskey(identifier: string): Promise<
  | { ok: true; email: string; tokenHash: string }
  | { ok: false; error: string }
> {
  const start = await startPasskeyLogin(identifier);
  if (!start.ok) return { ok: false, error: start.error };

  try {
    const assertion = (await navigator.credentials.get({
      publicKey: {
        challenge: toBytes(start.challenge),
        rpId: start.rpId,
        allowCredentials: start.credentialIds.map((id) => ({
          type: "public-key",
          id: toBytes(id),
        })),
        userVerification: "required",
        timeout: 60000,
      },
    })) as PublicKeyCredential | null;
    if (!assertion) return { ok: false, error: "cancelled" };

    const response = assertion.response as AuthenticatorAssertionResponse;
    const result = await finishPasskeyLogin({
      credentialId: toB64url(assertion.rawId),
      authenticatorDataB64: toB64url(response.authenticatorData),
      clientDataJSONB64: toB64url(response.clientDataJSON),
      signatureB64: toB64url(response.signature),
    });
    if (result.ok) rememberPasskey(identifier);
    return result;
  } catch (err) {
    const cancelled =
      err instanceof DOMException &&
      (err.name === "NotAllowedError" || err.name === "AbortError");
    return { ok: false, error: cancelled ? "cancelled" : "failed" };
  }
}
