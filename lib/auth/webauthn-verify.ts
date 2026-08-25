import "server-only";

import { createHash, createPublicKey, verify as cryptoVerify } from "node:crypto";

/**
 * Minimal WebAuthn ceremony verification, dependency-free on purpose (the
 * repo adds no npm packages for this).
 *
 * Registration accepts the credential like every consumer passkey deployment
 * does (attestation "none": the attestation statement is not chained to a
 * vendor CA), but everything that matters for LOGIN security is enforced
 * here: challenge, origin, RP ID hash, user-presence/verification flags, and
 * on every assertion a real signature check against the stored public key.
 */

// --- CBOR (the subset WebAuthn uses: uint, bytes, text, array, map, neg) ---
type Cbor = number | string | Uint8Array | Cbor[] | Map<number | string, Cbor>;

function cborDecode(bytes: Uint8Array): { value: Cbor; rest: Uint8Array } {
  const first = bytes[0];
  const major = first >> 5;
  const info = first & 0x1f;

  let length = 0;
  let offset = 1;
  if (info < 24) length = info;
  else if (info === 24) { length = bytes[1]; offset = 2; }
  else if (info === 25) { length = (bytes[1] << 8) | bytes[2]; offset = 3; }
  else if (info === 26) {
    length = bytes[1] * 2 ** 24 + (bytes[2] << 16) + (bytes[3] << 8) + bytes[4];
    offset = 5;
  } else throw new Error("cbor: unsupported length");

  const body = bytes.subarray(offset);
  switch (major) {
    case 0: return { value: length, rest: body };
    case 1: return { value: -1 - length, rest: body };
    case 2: return { value: body.subarray(0, length), rest: body.subarray(length) };
    case 3:
      return {
        value: new TextDecoder().decode(body.subarray(0, length)),
        rest: body.subarray(length),
      };
    case 4: {
      const items: Cbor[] = [];
      let rest = body;
      for (let i = 0; i < length; i++) {
        const out = cborDecode(rest);
        items.push(out.value);
        rest = out.rest;
      }
      return { value: items, rest };
    }
    case 5: {
      const map = new Map<number | string, Cbor>();
      let rest = body;
      for (let i = 0; i < length; i++) {
        const k = cborDecode(rest);
        const v = cborDecode(k.rest);
        map.set(k.value as number | string, v.value);
        rest = v.rest;
      }
      return { value: map, rest };
    }
    default:
      throw new Error("cbor: unsupported type");
  }
}

// --- helpers ---------------------------------------------------------------
export function b64urlToBytes(s: string): Uint8Array {
  return new Uint8Array(Buffer.from(s, "base64url"));
}
export function bytesToB64url(b: Uint8Array): string {
  return Buffer.from(b).toString("base64url");
}
const sha256 = (data: Uint8Array | string) =>
  new Uint8Array(createHash("sha256").update(data).digest());

function parseClientData(clientDataJSON: Uint8Array) {
  return JSON.parse(new TextDecoder().decode(clientDataJSON)) as {
    type: string;
    challenge: string;
    origin: string;
  };
}

function checkRpAndFlags(authData: Uint8Array, rpId: string) {
  const rpIdHash = authData.subarray(0, 32);
  if (Buffer.compare(rpIdHash, sha256(rpId)) !== 0) {
    throw new Error("rpId mismatch");
  }
  const flags = authData[32];
  if (!(flags & 0x01)) throw new Error("user not present");
  if (!(flags & 0x04)) throw new Error("user not verified");
  return flags;
}

/** Stored form of a credential's public key. */
export type StoredKey =
  | { kty: "EC"; crv: "P-256"; x: string; y: string }
  | { kty: "RSA"; n: string; e: string };

export type RegistrationResult = {
  credentialId: string;
  publicKey: StoredKey;
  counter: number;
};

/** Verify a navigator.credentials.create() result and extract the key. */
export function verifyRegistration(input: {
  attestationObjectB64: string;
  clientDataJSONB64: string;
  expectedChallenge: string;
  expectedOrigin: string;
  rpId: string;
}): RegistrationResult {
  const clientData = parseClientData(b64urlToBytes(input.clientDataJSONB64));
  if (clientData.type !== "webauthn.create") throw new Error("wrong type");
  if (clientData.challenge !== input.expectedChallenge) throw new Error("challenge");
  if (clientData.origin !== input.expectedOrigin) throw new Error("origin");

  const attestation = cborDecode(b64urlToBytes(input.attestationObjectB64))
    .value as Map<string, Cbor>;
  const authData = attestation.get("authData") as Uint8Array;
  if (!authData) throw new Error("no authData");

  const flags = checkRpAndFlags(authData, input.rpId);
  if (!(flags & 0x40)) throw new Error("no attested credential");

  const counter =
    (authData[33] << 24) | (authData[34] << 16) | (authData[35] << 8) | authData[36];

  // aaguid(16) + credIdLen(2) + credId + COSE key
  const credIdLen = (authData[53] << 8) | authData[54];
  const credentialId = authData.subarray(55, 55 + credIdLen);
  const cose = cborDecode(authData.subarray(55 + credIdLen)).value as Map<
    number,
    Cbor
  >;

  const kty = cose.get(1) as number;
  const alg = cose.get(3) as number;
  let publicKey: StoredKey;
  if (kty === 2 && alg === -7) {
    publicKey = {
      kty: "EC",
      crv: "P-256",
      x: bytesToB64url(cose.get(-2) as Uint8Array),
      y: bytesToB64url(cose.get(-3) as Uint8Array),
    };
  } else if (kty === 3 && alg === -257) {
    publicKey = {
      kty: "RSA",
      n: bytesToB64url(cose.get(-1) as Uint8Array),
      e: bytesToB64url(cose.get(-2) as Uint8Array),
    };
  } else {
    throw new Error(`unsupported key (kty ${kty}, alg ${alg})`);
  }

  return { credentialId: bytesToB64url(credentialId), publicKey, counter };
}

/** Verify a navigator.credentials.get() assertion against the stored key. */
export function verifyAssertion(input: {
  authenticatorDataB64: string;
  clientDataJSONB64: string;
  signatureB64: string;
  expectedChallenge: string;
  expectedOrigin: string;
  rpId: string;
  publicKey: StoredKey;
  storedCounter: number;
}): { counter: number } {
  const clientData = parseClientData(b64urlToBytes(input.clientDataJSONB64));
  if (clientData.type !== "webauthn.get") throw new Error("wrong type");
  if (clientData.challenge !== input.expectedChallenge) throw new Error("challenge");
  if (clientData.origin !== input.expectedOrigin) throw new Error("origin");

  const authData = b64urlToBytes(input.authenticatorDataB64);
  checkRpAndFlags(authData, input.rpId);

  const counter =
    (authData[33] << 24) | (authData[34] << 16) | (authData[35] << 8) | authData[36];
  // A moving counter must move forward; many platform passkeys pin it at 0.
  if (input.storedCounter > 0 && counter > 0 && counter <= input.storedCounter) {
    throw new Error("counter went backwards (possible clone)");
  }

  const signedData = Buffer.concat([
    authData,
    sha256(b64urlToBytes(input.clientDataJSONB64)),
  ]);

  const key =
    input.publicKey.kty === "EC"
      ? createPublicKey({
          key: { kty: "EC", crv: "P-256", x: input.publicKey.x, y: input.publicKey.y },
          format: "jwk",
        })
      : createPublicKey({
          key: { kty: "RSA", n: input.publicKey.n, e: input.publicKey.e },
          format: "jwk",
        });

  const okSig = cryptoVerify(
    "sha256",
    signedData,
    key,
    b64urlToBytes(input.signatureB64),
  );
  if (!okSig) throw new Error("bad signature");
  return { counter };
}
