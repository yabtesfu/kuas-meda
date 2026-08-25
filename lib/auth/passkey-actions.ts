"use server";

import { randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { emailForIdentifier } from "@/lib/auth/username";
import {
  verifyAssertion,
  verifyRegistration,
  type StoredKey,
} from "@/lib/auth/webauthn-verify";

/**
 * Passkey ("quick sign-in") server half.
 *
 * Credentials live in the auth user's app_metadata (service-role writable,
 * never client-writable), so no schema migration is needed. A login mints a
 * Supabase session ONLY after the assertion signature verifies against the
 * stored public key: the admin API generates a magic-link token hash which the
 * client immediately exchanges with verifyOtp. The challenge rides in an
 * httpOnly cookie between the two halves of each ceremony.
 */

type PasskeyRecord = {
  id: string; // credential id, base64url
  key: StoredKey;
  counter: number;
  createdAt: string;
  label?: string;
};

const CHALLENGE_COOKIE = "km-webauthn";

async function requestOrigin(): Promise<{ origin: string; rpId: string } | null> {
  const h = await headers();
  const origin = h.get("origin");
  if (!origin) return null;
  try {
    return { origin, rpId: new URL(origin).hostname };
  } catch {
    return null;
  }
}

async function setChallenge(payload: Record<string, string>) {
  const jar = await cookies();
  jar.set(CHALLENGE_COOKIE, JSON.stringify(payload), {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    maxAge: 300,
    path: "/",
  });
}

async function takeChallenge(): Promise<Record<string, string> | null> {
  const jar = await cookies();
  const raw = jar.get(CHALLENGE_COOKIE)?.value;
  jar.delete(CHALLENGE_COOKIE);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Record<string, string>;
  } catch {
    return null;
  }
}

function passkeysOf(user: {
  app_metadata?: Record<string, unknown>;
}): PasskeyRecord[] {
  const list = user.app_metadata?.passkeys;
  return Array.isArray(list) ? (list as PasskeyRecord[]) : [];
}

// --- enrollment (signed-in users only) -------------------------------------

export async function startPasskeyRegistration(): Promise<
  | { ok: true; challenge: string; rpId: string; userId: string; userName: string; displayName: string; excludeIds: string[] }
  | { ok: false; error: string }
> {
  const supabase = await createClient();
  if (!supabase) return { ok: false, error: "auth_unconfigured" };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_signed_in" };

  const req = await requestOrigin();
  if (!req) return { ok: false, error: "bad_origin" };

  const challenge = randomBytes(32).toString("base64url");
  await setChallenge({ challenge, purpose: "register", userId: user.id });

  return {
    ok: true,
    challenge,
    rpId: req.rpId,
    userId: user.id,
    userName: user.email ?? user.id,
    displayName:
      (user.user_metadata?.full_name as string | undefined) ?? user.email ?? "Player",
    excludeIds: passkeysOf(user).map((p) => p.id),
  };
}

export async function finishPasskeyRegistration(input: {
  attestationObjectB64: string;
  clientDataJSONB64: string;
  label?: string;
}): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createClient();
  if (!supabase) return { ok: false, error: "auth_unconfigured" };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "not_signed_in" };

  const admin = createAdminClient();
  if (!admin) return { ok: false, error: "admin_unconfigured" };

  const req = await requestOrigin();
  const stored = await takeChallenge();
  if (!req || !stored || stored.purpose !== "register" || stored.userId !== user.id) {
    return { ok: false, error: "challenge_expired" };
  }

  try {
    const result = verifyRegistration({
      attestationObjectB64: input.attestationObjectB64,
      clientDataJSONB64: input.clientDataJSONB64,
      expectedChallenge: stored.challenge,
      expectedOrigin: req.origin,
      rpId: req.rpId,
    });

    const existing = passkeysOf(user).filter((p) => p.id !== result.credentialId);
    const record: PasskeyRecord = {
      id: result.credentialId,
      key: result.publicKey,
      counter: result.counter,
      createdAt: new Date().toISOString(),
      label: input.label?.slice(0, 60),
    };
    const { error } = await admin.auth.admin.updateUserById(user.id, {
      app_metadata: { passkeys: [...existing, record] },
    });
    if (error) return { ok: false, error: "store_failed" };
    return { ok: true };
  } catch {
    return { ok: false, error: "verification_failed" };
  }
}

// --- login -----------------------------------------------------------------

export async function startPasskeyLogin(identifier: string): Promise<
  | { ok: true; challenge: string; rpId: string; credentialIds: string[] }
  | { ok: false; error: string }
> {
  const admin = createAdminClient();
  if (!admin) return { ok: false, error: "admin_unconfigured" };

  const req = await requestOrigin();
  if (!req) return { ok: false, error: "bad_origin" };

  const lookup = await emailForIdentifier(identifier);
  if (!lookup.ok) return { ok: false, error: "no_passkey" };

  // Find the auth user (and their passkeys) for this email without sending
  // anything: generateLink mints a token we simply never use.
  const { data, error } = await admin.auth.admin.generateLink({
    type: "magiclink",
    email: lookup.email,
  });
  if (error || !data.user) return { ok: false, error: "no_passkey" };

  const passkeys = passkeysOf(data.user);
  if (passkeys.length === 0) return { ok: false, error: "no_passkey" };

  const challenge = randomBytes(32).toString("base64url");
  await setChallenge({ challenge, purpose: "login", email: lookup.email });

  return {
    ok: true,
    challenge,
    rpId: req.rpId,
    credentialIds: passkeys.map((p) => p.id),
  };
}

export async function finishPasskeyLogin(input: {
  credentialId: string;
  authenticatorDataB64: string;
  clientDataJSONB64: string;
  signatureB64: string;
}): Promise<
  | { ok: true; email: string; tokenHash: string }
  | { ok: false; error: string }
> {
  const admin = createAdminClient();
  if (!admin) return { ok: false, error: "admin_unconfigured" };

  const req = await requestOrigin();
  const stored = await takeChallenge();
  if (!req || !stored || stored.purpose !== "login" || !stored.email) {
    return { ok: false, error: "challenge_expired" };
  }

  const { data: linkData, error: lookupError } = await admin.auth.admin.generateLink({
    type: "magiclink",
    email: stored.email,
  });
  if (lookupError || !linkData.user) return { ok: false, error: "verification_failed" };

  const passkey = passkeysOf(linkData.user).find((p) => p.id === input.credentialId);
  if (!passkey) return { ok: false, error: "verification_failed" };

  try {
    const { counter } = verifyAssertion({
      authenticatorDataB64: input.authenticatorDataB64,
      clientDataJSONB64: input.clientDataJSONB64,
      signatureB64: input.signatureB64,
      expectedChallenge: stored.challenge,
      expectedOrigin: req.origin,
      rpId: req.rpId,
      publicKey: passkey.key,
      storedCounter: passkey.counter,
    });

    // Persist the moving counter (clone detection) — best effort.
    const updated = passkeysOf(linkData.user).map((p) =>
      p.id === passkey.id ? { ...p, counter } : p,
    );
    await admin.auth.admin.updateUserById(linkData.user.id, {
      app_metadata: { passkeys: updated },
    });

    // The assertion proved key possession; hand back the (fresh) magic-link
    // token hash so the browser can turn it into a session with verifyOtp.
    const tokenHash = linkData.properties?.hashed_token;
    if (!tokenHash) return { ok: false, error: "verification_failed" };
    return { ok: true, email: stored.email, tokenHash };
  } catch {
    return { ok: false, error: "verification_failed" };
  }
}
