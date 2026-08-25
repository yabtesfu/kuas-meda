/**
 * Pulls a pinned coordinate out of a pasted map link (or bare "lat, lng").
 * Shared by the admin form (instant client-side parse) and the server action
 * that expands shortened links (maps.app.goo.gl etc.), so both sides agree on
 * what counts as a location.
 */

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

/** Patterns tried in order of trustworthiness: the pin itself beats the viewport. */
const PATTERNS: RegExp[] = [
  // Google place links encode the actual PIN as !3d<lat>!4d<lng> (the /@.../
  // part is only where the viewport was).
  new RegExp(`!3d${NUM}!4d${NUM}`),
  // Explicit query/marker params: ?q=, ?ll=, ?query=, ?center=, ?destination=,
  // ?daddr=, ?markers= (Google, Apple, static maps).
  new RegExp(`[?&](?:q|ll|query|center|destination|daddr|markers)=${NUM}\\s*,\\s*${NUM}`),
  // OpenStreetMap marker: ?mlat=<lat>&mlon=<lng> (either order handled below).
  new RegExp(`[?&]mlat=${NUM}[^#]*[?&]mlon=${NUM}`),
  // Google viewport: .../@<lat>,<lng>,15z
  new RegExp(`@${NUM},${NUM}`),
  // OpenStreetMap viewport: #map=15/<lat>/<lng>
  new RegExp(`#map=\\d+(?:\\.\\d+)?/${NUM}/${NUM}`),
  // A bare "9.0192, 38.8514" typed straight in.
  new RegExp(`^${NUM}\\s*,\\s*${NUM}$`),
];

export function parseMapCoords(text: string): MapPoint | null {
  const raw = text.trim();
  if (!raw) return null;

  // Try both the raw string and a URL-decoded copy (q=9.01%2C38.85).
  const candidates = [raw];
  try {
    const decoded = decodeURIComponent(raw);
    if (decoded !== raw) candidates.push(decoded);
  } catch {
    /* malformed escapes: raw only */
  }

  for (const pattern of PATTERNS) {
    for (const s of candidates) {
      const found = point(s.match(pattern));
      if (found) return found;
    }
  }
  return null;
}

/** Links that need a server-side hop to expand before they reveal coordinates. */
export function looksLikeMapUrl(text: string): boolean {
  return /^https?:\/\//i.test(text.trim());
}
