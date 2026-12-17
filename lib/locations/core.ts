export type PlaceStatus = "verified" | "approximate" | "ambiguous" | "boundary_conflict" | "unverified";

export type SubCityPlace = { id: string; name: string; nameAm: string | null; aliases: string[]; lat: number | null; lng: number | null };

export type Area = {
  id: string;
  name: string;
  nameAm: string | null;
  aliases: string[];
  /** The sub-city's id, as in SubCityPlace.id. */
  subCity: string;
  /** The neighbourhood a locality belongs to, null for a neighbourhood. */
  parent: string | null;
  type: string;
  lat: number | null;
  lng: number | null;
  status: PlaceStatus;
};

export type Places = { subCities: SubCityPlace[]; areas: Area[] };
export type Point = { lat: number; lng: number };

type Ring = number[][];
type Geometry = { type: "Polygon"; coordinates: Ring[] } | { type: "MultiPolygon"; coordinates: Ring[][] };
export type Shapes = { features: { properties: { id: string }; geometry: Geometry }[] };

export function normalize(text: string): string {
  return text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function within1(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (++edits > 1) return false;
    if (a.length > b.length) i++;
    else if (b.length > a.length) j++;
    else {
      i++;
      j++;
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

function score(query: string, name: string): number {
  const n = normalize(name);
  if (!n) return 0;
  if (n === query) return 100;
  if (n.startsWith(query)) return 80;
  if (n.split(" ").some((w) => w.startsWith(query))) return 60;
  if (query.length >= 3 && n.includes(query)) return 40;
  if (query.length >= 5 && (within1(query, n) || n.split(" ").some((w) => w.length >= 5 && within1(query, w)))) return 30;
  return 0;
}

/** Areas whose name, Amharic name or another spelling matches what was typed, best first. */
export function searchPlaces(data: Places, query: string, limit = 8): Area[] {
  const q = normalize(query);
  if (!q) return [];
  return data.areas
    .map((area) => {
      const best = Math.max(...[area.name, area.nameAm ?? "", ...area.aliases].map((s) => score(q, s)));
      // A neighbourhood ranks above its own localities on the same score.
      return { area, s: best ? best + (area.parent ? 0 : 1) : 0 };
    })
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.area.name.localeCompare(b.area.name))
    .slice(0, limit)
    .map((x) => x.area);
}

export function distanceKm(a: Point, b: Point): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

export function nearestAreas(data: Places, point: Point, { limit = 3, maxKm = 3, subCity }: { limit?: number; maxKm?: number; subCity?: string } = {}) {
  return data.areas
    .filter((a) => a.lat != null && a.lng != null && (!subCity || a.subCity === subCity))
    .map((area) => ({ area, km: distanceKm(point, { lat: area.lat!, lng: area.lng! }) }))
    .filter((x) => x.km <= maxKm)
    .sort((a, b) => a.km - b.km)
    .slice(0, limit);
}

function inRing(point: Point, ring: Ring): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > point.lat !== yj > point.lat && point.lng < ((xj - xi) * (point.lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function inPolygon(point: Point, rings: Ring[]): boolean {
  return inRing(point, rings[0]) && !rings.slice(1).some((hole) => inRing(point, hole));
}

/** The id of the sub-city whose boundary holds the point, or null outside the city. */
export function subCityAt(shapes: Shapes, point: Point): string | null {
  for (const f of shapes.features) {
    const g = f.geometry;
    const hit = g.type === "Polygon" ? inPolygon(point, g.coordinates) : g.coordinates.some((p) => inPolygon(point, p));
    if (hit) return f.properties.id;
  }
  return null;
}

export function neighbourhoodOf(data: Places, id: string): Area | null {
  let area = data.areas.find((a) => a.id === id) ?? null;
  for (let hops = 0; area?.parent && hops < 4; hops++) area = data.areas.find((a) => a.id === area!.parent) ?? area;
  return area;
}

/** "Ayat 49, Lemi Kura", or the sub-city alone when the area is unknown. */
export function placeLabel(data: Places, areaId: string | null | undefined, subCityName: string): string {
  const area = areaId ? data.areas.find((a) => a.id === areaId) : null;
  return area && area.name !== subCityName ? `${area.name}, ${subCityName}` : subCityName;
}

// The sub city by its boundary; `area` prefers a neighbourhood within maxKm, `place` is the
// closest place of any kind in that sub city however far, and `hood` the place's neighbourhood.
export function locate(
  data: Places,
  shapes: Shapes,
  point: Point,
  maxKm = 3,
): { subCity: SubCityPlace | null; area: Area | null; place: Area | null; hood: Area | null } {
  const subId = subCityAt(shapes, point);
  const subCity = data.subCities.find((s) => s.id === subId) ?? null;
  if (!subCity) return { subCity: null, area: null, place: null, hood: null };
  const near = nearestAreas(data, point, { limit: 6, maxKm, subCity: subCity.id });
  const hood = near.find((n) => !n.area.parent) ?? near[0];
  const place = nearestAreas(data, point, { limit: 1, maxKm: Infinity, subCity: subCity.id })[0]?.area ?? null;
  return { subCity, area: hood?.area ?? null, place, hood: place ? neighbourhoodOf(data, place.id) : null };
}
