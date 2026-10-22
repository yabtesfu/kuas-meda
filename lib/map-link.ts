/**
 * Pulls a pinned coordinate out of a pasted map link (or bare "lat, lng").
 * Shared by the admin form (instant client-side parse) and the server action
 * that expands shortened links (maps.app.goo.gl etc.), so both sides agree on
 * what counts as a location.
 */

import type { SubCity } from "@/types/database";

export type MapPoint = { lat: number; lng: number };

const NUM = "(-?\\d{1,3}(?:\\.\\d+)?)";

const inRange = (lat: number, lng: number) =>
  Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

const point = (m: RegExpMatchArray | null): MapPoint | null => {
  if (!m) return null;
  const lat = Number(m[1]);
  const lng = Number(m[2]);
  return inRange(lat, lng) ? { lat, lng } : null;
};

const reversedPoint = (m: RegExpMatchArray | null): MapPoint | null => {
  if (!m) return null;
  const lng = Number(m[1]);
  const lat = Number(m[2]);
  return inRange(lat, lng) ? { lat, lng } : null;
};

/** Patterns tried in order of trustworthiness: the pin itself beats the viewport. */
const EXACT_PATTERNS: RegExp[] = [
  // Google place links encode the actual PIN as !3d<lat>!4d<lng> (the /@.../
  // part is only where the viewport was).
  new RegExp(`!3d${NUM}!4d${NUM}`),
  // Current Google embed responses identify a concrete feature as
  // ["0x...:0x...", "place name", [<lat>, <lng>], ...]. This must be checked
  // before static-map `center=` values, which can be the centre of the whole
  // city rather than the shared pin.
  new RegExp(
    `\\["0x[0-9a-f]+:0x[0-9a-f]+","(?:\\\\.|[^"])*",\\[\\s*${NUM}\\s*,\\s*${NUM}\\s*\\]`,
    "i",
  ),
  // Explicit query/marker params: ?q=, ?ll=, ?query=, ?center=, ?destination=,
  // ?daddr=, ?markers= (Google, Apple, static maps). `coordinate=` and `sll=`
  // are Apple's current place and search params. A `loc:` prefix is used by
  // some older Google share links.
  new RegExp(
    `[?&](?:q|ll|query|center|destination|daddr|markers|coordinate|sll)=(?:loc:)?${NUM}\\s*,\\s*${NUM}`,
    "i",
  ),
  // OpenStreetMap marker: ?mlat=<lat>&mlon=<lng>.
  new RegExp(`[?&]mlat=${NUM}[^#]*[?&]mlon=${NUM}`),
  // A coordinate pair used as the Google place path.
  new RegExp(`/maps/place/${NUM}\\s*,\\s*${NUM}`, "i"),
  // A bare "9.0192, 38.8514" typed straight in.
  new RegExp(`^${NUM}\\s*,\\s*${NUM}$`),
];

const REVERSED_EXACT_PATTERNS: RegExp[] = [
  // OpenStreetMap also emits the marker parameters in the opposite order.
  new RegExp(`[?&]mlon=${NUM}[^#]*[?&]mlat=${NUM}`),
];

const VIEWPORT_PATTERNS: RegExp[] = [
  // Google map protobuf URLs commonly store longitude before latitude.
  new RegExp(`!2d${NUM}!3d${NUM}`),
  // Google viewport: .../@<lat>,<lng>,15z
  new RegExp(`@${NUM},${NUM}`),
  // OpenStreetMap viewport: #map=15/<lat>/<lng>
  new RegExp(`#map=\\d+(?:\\.\\d+)?/${NUM}/${NUM}`),
];

function textCandidates(raw: string): string[] {
  const candidates: string[] = [];
  const add = (value: string) => {
    if (!candidates.includes(value)) candidates.push(value);
  };

  // Google returns coordinates in URLs, HTML attributes, and JavaScript JSON.
  // Normalising their harmless encodings here lets one parser handle all three.
  let current = raw
    .replace(/&amp;/gi, "&")
    .replace(/\\u0026/gi, "&")
    .replace(/\\u003d/gi, "=")
    .replace(/\\u002c/gi, ",")
    .replace(/\\x26/gi, "&")
    .replace(/\\x3d/gi, "=");
  add(current);

  // Some share links are encoded twice (for example `%252C`). Decode a
  // maximum of two layers so malformed or adversarial input cannot loop.
  for (let i = 0; i < 2; i++) {
    try {
      const decoded = decodeURIComponent(current);
      if (decoded === current) break;
      current = decoded;
      add(current);
    } catch {
      break;
    }
  }
  return candidates;
}

export function parseMapCoords(text: string): MapPoint | null {
  const raw = text.trim();
  if (!raw) return null;

  const candidates = textCandidates(raw);

  for (const pattern of EXACT_PATTERNS) {
    for (const s of candidates) {
      const found = point(s.match(pattern));
      if (found) return found;
    }
  }

  for (const pattern of REVERSED_EXACT_PATTERNS) {
    for (const s of candidates) {
      const found = reversedPoint(s.match(pattern));
      if (found) return found;
    }
  }

  for (const pattern of VIEWPORT_PATTERNS) {
    for (const s of candidates) {
      const match = s.match(pattern);
      const found = pattern.source.startsWith("!2d") ? reversedPoint(match) : point(match);
      if (found) return found;
    }
  }
  return null;
}

/** Links that need a server-side hop to expand before they reveal coordinates. */
export function looksLikeMapUrl(text: string): boolean {
  return /^https?:\/\//i.test(text.trim());
}

/**
 * Rough centres of Addis Ababa's sub-cities, used to pre-fill the register
 * form's sub city from a pinned location. A suggestion, not a boundary: the
 * admin can still pick another one.
 */
export const SUB_CITY_CENTERS: [SubCity, number, number][] = [
  ["Addis Ketema", 9.033, 38.733],
  ["Akaky Kaliti", 8.905, 38.772],
  ["Arada", 9.037, 38.755],
  ["Bole", 8.995, 38.795],
  ["Gulele", 9.062, 38.74],
  ["Kirkos", 9.011, 38.756],
  ["Kolfe Keranio", 9.005, 38.68],
  ["Lemi Kura", 9.03, 38.873],
  ["Lideta", 9.015, 38.735],
  ["Nifas Silk-Lafto", 8.955, 38.735],
  ["Yeka", 9.032, 38.818],
];

/** Null when the point is nowhere near Addis (more than about 25km out). */
export function nearestSubCity({ lat, lng }: MapPoint): SubCity | null {
  let best: SubCity | null = null;
  let bestD = 0.25 ** 2;
  for (const [name, cLat, cLng] of SUB_CITY_CENTERS) {
    const d = (lat - cLat) ** 2 + (lng - cLng) ** 2;
    if (d < bestD) {
      bestD = d;
      best = name;
    }
  }
  return best;
}
