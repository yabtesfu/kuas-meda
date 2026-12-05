import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { inflateRawSync } from "node:zlib";

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
export const CACHE = join(ROOT, "data/geo/.cache");
export const USER_AGENT = "KuasMedaLocationResearch/1.0";
export const OVERPASS = "https://overpass-api.de/api/interpreter";
// Tried in turn when the main instance answers 429 or 5xx; the cache key stays the main URL.
const OVERPASS_MIRRORS = ["https://overpass.private.coffee/api/interpreter", "https://overpass.kumi.systems/api/interpreter"];
export const NOMINATIM = "https://nominatim.openstreetmap.org";
export const HDX_ZIP_URL =
  "https://data.humdata.org/dataset/cb58fa1f-687d-4cac-81a7-655ab1efb2d0/resource/0518da1b-42d1-4624-ad64-768cb69f9d40/download/eth_admin_boundaries.geojson.zip";
export const HDX_DATASET_URL = "https://data.humdata.org/dataset/cod-ab-eth";
// SSGI's Addis Ababa layers (ten sub-cities, pre-2020 woredas): a cross check only.
export const SSGI_ZIPS = {
  "subcities.zip":
    "https://data.humdata.org/dataset/8d82f1ca-5a1d-4e73-9fea-8e53c190869d/resource/cb944e61-630c-4915-9acc-7d495b6c6d28/download/ethiopia-addis-ababa-subcities.zip",
  "woredas.zip":
    "https://data.humdata.org/dataset/8d82f1ca-5a1d-4e73-9fea-8e53c190869d/resource/e9493880-d43c-4ce4-bc42-57b58c3b4e1e/download/aa_worda_boundary.zip",
};
export const OSM_CITY_RELATION = 1707699;
// Viewbox for Nominatim: the city with a little margin (lon,lat,lon,lat).
export const ADDIS_VIEWBOX = "38.63,9.10,38.92,8.82";
export const REGION_VIEWBOX = "38.40,9.35,39.10,8.60";
const BBOX = "8.78,38.58,9.16,38.98";

export const OVERPASS_QUERIES = {
  boundaries: `[out:json][timeout:180];rel(${OSM_CITY_RELATION});out geom;rel(${OSM_CITY_RELATION});map_to_area->.a;rel(area.a)["boundary"="administrative"]["admin_level"~"^(6|7|8|9|10)$"];out geom;`,
  places: `[out:json][timeout:180];nwr["place"~"^(suburb|neighbourhood|quarter|locality|village|hamlet|square|town|city|isolated_dwelling)$"](${BBOX});out geom;`,
  named: `[out:json][timeout:240];nwr["name"](${BBOX});out tags center;`,
};

export function nominatimUrl(q, viewbox) {
  const p = new URLSearchParams({
    q,
    format: "jsonv2",
    viewbox,
    bounded: "1",
    limit: "8",
    addressdetails: "1",
    namedetails: "1",
    "accept-language": "en",
  });
  return `${NOMINATIM}/search?${p}`;
}

export function overpassCached(name) {
  return cacheEntry("overpass", name, OVERPASS, "data=" + encodeURIComponent(OVERPASS_QUERIES[name]));
}

export function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

export function writeJson(path, value, pretty = true) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(value, null, pretty ? 2 : 0) + "\n");
}

function cachePath(source, label, key) {
  const hash = createHash("sha1").update(key).digest("hex").slice(0, 12);
  const slug = label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48);
  return join(CACHE, source, `${slug || "q"}-${hash}.json`);
}

let lastNominatim = 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Every network answer goes to data/geo/.cache first; with offline set, a miss returns null.
export async function cachedFetch({ source, label, url, body, offline = false }) {
  const key = body ? `${url}\n${body}` : url;
  const path = cachePath(source, label, key);
  if (existsSync(path)) return readJson(path).response;
  if (offline) return null;
  if (source === "nominatim") {
    const wait = lastNominatim + 1100 - Date.now();
    if (wait > 0) await sleep(wait);
    lastNominatim = Date.now();
  }
  const urls = source === "overpass" ? [url, ...OVERPASS_MIRRORS, url] : [url, url, url];
  for (let attempt = 1; attempt <= urls.length; attempt++) {
    let res;
    try {
      res = await fetch(urls[attempt - 1], {
        method: body ? "POST" : "GET",
        headers: {
          "User-Agent": USER_AGENT,
          ...(body ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
        },
        body,
        signal: AbortSignal.timeout(300000),
      });
    } catch (err) {
      console.warn(`  ${source}: ${err.cause?.code || err.message} at ${new URL(urls[attempt - 1]).host}`);
      continue;
    }
    if (res.ok) {
      let response;
      try {
        response = await res.json();
      } catch {
        console.warn(`  ${source}: answer was not JSON at ${new URL(urls[attempt - 1]).host}`);
        continue;
      }
      writeJson(path, { url, body: body ?? null, fetchedAt: new Date().toISOString(), response }, false);
      return response;
    }
    if (res.status === 429 || res.status >= 500) {
      const wait = source === "overpass" ? 5 : attempt * 20;
      console.warn(`  ${source} ${res.status}, retrying in ${wait}s`);
      await sleep(wait * 1000);
      continue;
    }
    throw new Error(`${source} ${res.status} for ${label}`);
  }
  throw new Error(`${source} kept failing for ${label}`);
}

export function cacheEntry(source, label, url, body) {
  const path = cachePath(source, label, body ? `${url}\n${body}` : url);
  return existsSync(path) ? readJson(path) : null;
}

// Minimal zip reader (stored and deflated entries), enough for the HDX archive.
export function readZipEntry(zipPath, name) {
  const buf = readFileSync(zipPath);
  let eocd = buf.length - 22;
  while (eocd >= 0 && buf.readUInt32LE(eocd) !== 0x06054b50) eocd--;
  if (eocd < 0) throw new Error("not a zip file");
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  for (let i = 0; i < count; i++) {
    const method = buf.readUInt16LE(p + 10);
    const size = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const entry = buf.toString("utf8", p + 46, p + 46 + nameLen);
    if (entry === name) {
      const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
      const data = buf.subarray(start, start + size);
      return method === 0 ? data : inflateRawSync(data);
    }
    p += 46 + nameLen + extraLen + commentLen;
  }
  throw new Error(`${name} not in ${zipPath}`);
}

// geometry (lon, lat order as in GeoJSON)

export function polygonsOf(geometry) {
  if (!geometry) return [];
  if (geometry.type === "Polygon") return [geometry.coordinates];
  if (geometry.type === "MultiPolygon") return geometry.coordinates;
  return [];
}

function inRing(x, y, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// Ray casting: inside the outer ring and outside every hole, for any polygon of a MultiPolygon.
export function pointInGeometry(lon, lat, geometry) {
  return polygonsOf(geometry).some(
    (poly) => inRing(lon, lat, poly[0]) && !poly.slice(1).some((hole) => inRing(lon, lat, hole)),
  );
}

const M_PER_DEG_LAT = 111320;

function segDistanceM(lon, lat, a, b) {
  const kx = M_PER_DEG_LAT * Math.cos((lat * Math.PI) / 180);
  const ax = (a[0] - lon) * kx;
  const ay = (a[1] - lat) * M_PER_DEG_LAT;
  const bx = (b[0] - lon) * kx;
  const by = (b[1] - lat) * M_PER_DEG_LAT;
  const dx = bx - ax;
  const dy = by - ay;
  const len = dx * dx + dy * dy;
  const t = len === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len));
  return Math.hypot(ax + t * dx, ay + t * dy);
}

export function distanceToEdgeM(lon, lat, geometry) {
  let best = Infinity;
  for (const poly of polygonsOf(geometry))
    for (const ring of poly)
      for (let i = 1; i < ring.length; i++) best = Math.min(best, segDistanceM(lon, lat, ring[i - 1], ring[i]));
  return best;
}

export function distanceM(lat1, lon1, lat2, lon2) {
  const kx = M_PER_DEG_LAT * Math.cos((((lat1 + lat2) / 2) * Math.PI) / 180);
  return Math.hypot((lon2 - lon1) * kx, (lat2 - lat1) * M_PER_DEG_LAT);
}

function ringArea(ring) {
  let a = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) a += (ring[j][0] + ring[i][0]) * (ring[j][1] - ring[i][1]);
  return a / 2;
}

export function bbox(geometry) {
  const b = [Infinity, Infinity, -Infinity, -Infinity];
  for (const poly of polygonsOf(geometry))
    for (const [x, y] of poly[0]) {
      b[0] = Math.min(b[0], x);
      b[1] = Math.min(b[1], y);
      b[2] = Math.max(b[2], x);
      b[3] = Math.max(b[3], y);
    }
  return b;
}

// Area in square kilometres, from a local equirectangular projection.
export function areaKm2(geometry) {
  const [, minY, , maxY] = bbox(geometry);
  const kx = M_PER_DEG_LAT * Math.cos((((minY + maxY) / 2) * Math.PI) / 180);
  let a = 0;
  for (const poly of polygonsOf(geometry)) {
    a += Math.abs(ringArea(poly[0]));
    for (const hole of poly.slice(1)) a -= Math.abs(ringArea(hole));
  }
  return (a * kx * M_PER_DEG_LAT) / 1e6;
}

// A label point that is guaranteed to lie inside: the widest horizontal run through
// the polygon, sampled on a few scanlines around the middle.
export function labelPoint(geometry) {
  const [minX, minY, maxX, maxY] = bbox(geometry);
  let best = null;
  for (let k = 1; k < 40; k++) {
    const y = minY + ((maxY - minY) * k) / 40;
    const xs = [];
    for (const poly of polygonsOf(geometry))
      for (const ring of poly)
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
          const [xi, yi] = ring[i];
          const [xj, yj] = ring[j];
          if (yi > y !== yj > y) xs.push(xi + ((y - yi) * (xj - xi)) / (yj - yi));
        }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const width = xs[i + 1] - xs[i];
      const centrality = 1 - Math.abs(k - 20) / 40;
      const score = width * centrality;
      if (!best || score > best.score) best = { score, lon: (xs[i] + xs[i + 1]) / 2, lat: y };
    }
  }
  if (!best || !pointInGeometry(best.lon, best.lat, geometry)) return { lon: (minX + maxX) / 2, lat: (minY + maxY) / 2 };
  return best;
}

// Douglas Peucker on one ring, keeping it closed and at least four points.
function simplifyRing(ring, tol) {
  if (ring.length <= 4) return ring;
  const keep = new Uint8Array(ring.length);
  keep[0] = keep[ring.length - 1] = 1;
  const stack = [[0, ring.length - 1]];
  while (stack.length) {
    const [s, e] = stack.pop();
    let maxD = 0;
    let idx = -1;
    const [ax, ay] = ring[s];
    const [bx, by] = ring[e];
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy);
    for (let i = s + 1; i < e; i++) {
      const [px, py] = ring[i];
      const d = len === 0 ? Math.hypot(px - ax, py - ay) : Math.abs(dy * px - dx * py + bx * ay - by * ax) / len;
      if (d > maxD) {
        maxD = d;
        idx = i;
      }
    }
    if (maxD > tol && idx > 0) {
      keep[idx] = 1;
      stack.push([s, idx], [idx, e]);
    }
  }
  const out = ring.filter((_, i) => keep[i]);
  return out.length >= 4 ? out : ring;
}

export function simplifyGeometry(geometry, tol, digits) {
  const round = (v) => Number(v.toFixed(digits));
  const polys = polygonsOf(geometry)
    .map((poly) =>
      poly
        .map((ring) => simplifyRing(ring, tol).map(([x, y]) => [round(x), round(y)]))
        .map((ring) => ring.filter((p, i) => i === 0 || p[0] !== ring[i - 1][0] || p[1] !== ring[i - 1][1]))
        .filter((ring) => ring.length >= 4),
    )
    .filter((poly) => poly.length > 0);
  return polys.length === 1 ? { type: "Polygon", coordinates: polys[0] } : { type: "MultiPolygon", coordinates: polys };
}

// Joins the outer and inner member ways of an Overpass relation (out geom) into rings.
export function relationToGeometry(rel) {
  const rings = { outer: [], inner: [] };
  for (const role of ["outer", "inner"]) {
    const parts = (rel.members || [])
      .filter((m) => m.type === "way" && (m.role || "outer") === role && m.geometry)
      .map((m) => m.geometry.map((p) => [p.lon, p.lat]));
    while (parts.length) {
      let ring = parts.shift();
      let grew = true;
      while (grew && !samePoint(ring[0], ring[ring.length - 1])) {
        grew = false;
        for (let i = 0; i < parts.length; i++) {
          const p = parts[i];
          const end = ring[ring.length - 1];
          if (samePoint(end, p[0])) ring = ring.concat(p.slice(1));
          else if (samePoint(end, p[p.length - 1])) ring = ring.concat(p.slice(0, -1).reverse());
          else if (samePoint(ring[0], p[p.length - 1])) ring = p.slice(0, -1).concat(ring);
          else if (samePoint(ring[0], p[0])) ring = p.slice(1).reverse().concat(ring);
          else continue;
          parts.splice(i, 1);
          grew = true;
          break;
        }
      }
      if (samePoint(ring[0], ring[ring.length - 1]) && ring.length >= 4) rings[role].push(ring);
    }
  }
  if (!rings.outer.length) return null;
  const polys = rings.outer.map((o) => [o]);
  for (const hole of rings.inner) {
    const owner = polys.find((p) => inRing(hole[0][0], hole[0][1], p[0]));
    if (owner) owner.push(hole);
  }
  return polys.length === 1 ? { type: "Polygon", coordinates: polys[0] } : { type: "MultiPolygon", coordinates: polys };
}

function samePoint(a, b) {
  return a[0] === b[0] && a[1] === b[1];
}

export function wayToGeometry(way) {
  const ring = (way.geometry || []).map((p) => [p.lon, p.lat]);
  if (ring.length >= 4 && samePoint(ring[0], ring[ring.length - 1])) return { type: "Polygon", coordinates: [ring] };
  return null;
}

// names

const WORD_SYNONYMS = [
  [/\b(st|saint|kidus|kiddus)\b/g, ""],
  [/\b(church|cathedral|orthodox|tewahedo|tewahdo|ethiopian|monastery|betekristian|betekiristian)\b/g, ""],
  [/\b(condominiums|condominum|condominuim|condo|condos|kondominium|kondominiem|condominiem)\b/g, "condominium"],
  [/\b(adebabay|adebabai|roundabout|square)\b/g, "square"],
  [/\b(mazoriya|mazorya|mazzoria)\b/g, "mazoria"],
  [/\b(menahariya|menaheriya|menharia|menehariya|menaharia|menahereya|menaheria|bus station)\b/g, "menaheria"],
  [/\b(mikael|mikaél|michael|mikiel|mikeal|michel)\b/g, "michael"],
  [/\b(medhane alem|medhanealem|medhanialem|medhane-alem|medehanealem|medhanyalem|medhaniyalem)\b/g, "medhanialem"],
  [/\b(giyorgis|georgis|giorgis|george)\b/g, "giorgis"],
  [/\b(maryam|mariyam|mary)\b/g, "mariam"],
  [/\b(gebriel|gabriel|gebreal|gebrael|gabrel)\b/g, "gabriel"],
  [/\b(selassie|sillasie|silassie|sellasie|selase|silase|selasie|silasie|trinity)\b/g, "silassie"],
  [/\b(teklehaimanot|teklehaymanot|tekle haimanot|tekle haymanot)\b/g, "teklehaymanot"],
  [/\b(kidanemihret|kidane mihret|kidane mehret|kidanemehret)\b/g, "kidanemehret"],
  [/\b(selite mihret|salite mihret|selite mehret|salite mehret)\b/g, "salitemehret"],
  [/\b(market)\b/g, "gebeya"],
  [/\b(safar)\b/g, "sefer"],
  [/\b(kilo|kilometer|km)\b/g, "kilo"],
  [/\b(arat|4)\s*kilo\b/g, "aratkilo"],
  [/\b(amist|5)\s*kilo\b/g, "amistkilo"],
  [/\b(sidist|siddist|6)\s*kilo\b/g, "sidistkilo"],
  [/\b(sebat|7)\s*kilo\b/g, "sebatkilo"],
  [/\b(area|sefer area|neighbourhood|neighborhood)\b/g, ""],
];

export function strictKey(name) {
  return String(name)
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

// Folds the usual transliteration variants: Kotebe/Kotebie, Mesalemia/Mesalemiya,
// Piassa/Piazza, doubled letters, and generic words such as Church.
export function looseKey(name) {
  let s = String(name)
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[’'`´]/g, "")
    .replace(/\./g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  s = s.replace(/\b(iv|iii|ii|i)\b/g, (m) => ({ i: "1", ii: "2", iii: "3", iv: "4" })[m]);
  for (const [re, to] of WORD_SYNONYMS) s = s.replace(re, to);
  s = s.replace(/[^a-z0-9]/g, "");
  s = s
    .replace(/ie/g, "e")
    .replace(/iya/g, "ia")
    .replace(/ya$/g, "a")
    .replace(/zz|ss/g, "s")
    .replace(/z/g, "s")
    .replace(/ph/g, "f")
    .replace(/q/g, "k")
    .replace(/y/g, "i")
    .replace(/(.)\1+/g, "$1");
  return s;
}

export function isEthiopic(s) {
  return /[ሀ-፿]/.test(s || "");
}

export function slug(s) {
  return String(s)
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\(.*?\)/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

// shapefiles (polygon .shp and its .dbf), enough for the SSGI layers

function zipEntries(zipPath) {
  const buf = readFileSync(zipPath);
  let eocd = buf.length - 22;
  while (eocd >= 0 && buf.readUInt32LE(eocd) !== 0x06054b50) eocd--;
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const names = [];
  for (let i = 0; i < count; i++) {
    const nameLen = buf.readUInt16LE(p + 28);
    names.push(buf.toString("utf8", p + 46, p + 46 + nameLen));
    p += 46 + nameLen + buf.readUInt16LE(p + 30) + buf.readUInt16LE(p + 32);
  }
  return names;
}

function readDbf(buf) {
  const n = buf.readUInt32LE(4);
  const headerLen = buf.readUInt16LE(8);
  const recLen = buf.readUInt16LE(10);
  const fields = [];
  for (let p = 32; buf[p] !== 0x0d; p += 32)
    fields.push({ name: buf.toString("latin1", p, p + 11).replace(/\0.*$/, ""), type: String.fromCharCode(buf[p + 11]), len: buf[p + 16] });
  const rows = [];
  for (let i = 0; i < n; i++) {
    let p = headerLen + i * recLen + 1;
    const row = {};
    for (const f of fields) {
      const raw = buf.toString("utf8", p, p + f.len).trim();
      row[f.name] = f.type === "N" || f.type === "F" ? (raw === "" ? null : Number(raw)) : raw;
      p += f.len;
    }
    rows.push(row);
  }
  return rows;
}

function readShpPolygons(buf) {
  const out = [];
  let p = 100;
  while (p < buf.length) {
    const len = buf.readInt32BE(p + 4) * 2;
    const type = buf.readInt32LE(p + 8);
    if (type === 5 || type === 15 || type === 25) {
      const r = p + 8;
      const numParts = buf.readInt32LE(r + 36);
      const numPoints = buf.readInt32LE(r + 40);
      const parts = [];
      for (let i = 0; i < numParts; i++) parts.push(buf.readInt32LE(r + 44 + i * 4));
      const pts = r + 44 + numParts * 4;
      const rings = parts.map((start, i) => {
        const end = i + 1 < numParts ? parts[i + 1] : numPoints;
        const ring = [];
        for (let k = start; k < end; k++) ring.push([buf.readDoubleLE(pts + k * 16), buf.readDoubleLE(pts + k * 16 + 8)]);
        return ring;
      });
      out.push(rings);
    } else out.push(null);
    p += 8 + len;
  }
  return out;
}

// Shapefile rings: clockwise outers, counter-clockwise holes (in x, y).
function ringsToGeometry(rings) {
  const polys = [];
  for (const ring of rings) {
    if (ringArea(ring) > 0) polys.push([ring]);
    else {
      const owner = polys.find((p) => inRing(ring[0][0], ring[0][1], p[0]));
      if (owner) owner.push(ring);
      else polys.push([ring]);
    }
  }
  return polys.length === 1 ? { type: "Polygon", coordinates: polys[0] } : { type: "MultiPolygon", coordinates: polys };
}

export function readShapefileZip(zipPath, transform = (x, y) => [x, y]) {
  const names = zipEntries(zipPath);
  const shp = names.find((n) => /\.shp$/i.test(n));
  const dbf = names.find((n) => /\.dbf$/i.test(n));
  const prj = names.find((n) => /\.prj$/i.test(n));
  const shapes = readShpPolygons(readZipEntry(zipPath, shp));
  const rows = readDbf(readZipEntry(zipPath, dbf));
  const features = shapes.map((rings, i) => ({
    type: "Feature",
    properties: rows[i],
    geometry: rings ? ringsToGeometry(rings.map((r) => r.map(([x, y]) => transform(x, y)))) : null,
  }));
  return { prj: prj ? readZipEntry(zipPath, prj).toString("utf8") : null, features };
}

// clipping (Greiner-Hormann) for single ring polygons from different sources

function ringList(ring) {
  const pts = samePoint(ring[0], ring[ring.length - 1]) ? ring.slice(0, -1) : ring.slice();
  const verts = pts.map(([x, y]) => ({ x, y, inter: false, entry: false, visited: false, corr: null, alpha: 0 }));
  verts.forEach((v, i) => {
    v.next = verts[(i + 1) % verts.length];
    v.prev = verts[(i - 1 + verts.length) % verts.length];
  });
  return verts;
}

function insertSorted(a, b, list) {
  // inserts intersection vertices between originals a and b, ordered by alpha
  let cur = a;
  for (const v of list.sort((p, q) => p.alpha - q.alpha)) {
    while (cur.next !== b && cur.next.alpha < v.alpha) cur = cur.next;
    v.prev = cur;
    v.next = cur.next;
    cur.next.prev = v;
    cur.next = v;
    cur = v;
  }
}

// op: "intersection" (a and b) or "difference" (a minus b). Returns closed rings.
export function clipRings(ringA, ringB, op) {
  const A = ringList(ringA);
  const B = ringList(ringB);
  const perA = A.map(() => []);
  const perB = B.map(() => []);
  const bBox = B.map((v) => [Math.min(v.x, v.next.x), Math.max(v.x, v.next.x), Math.min(v.y, v.next.y), Math.max(v.y, v.next.y)]);
  let count = 0;
  for (let i = 0; i < A.length; i++) {
    const a1 = A[i];
    const a2 = A[(i + 1) % A.length];
    const ax0 = Math.min(a1.x, a2.x), ax1 = Math.max(a1.x, a2.x), ay0 = Math.min(a1.y, a2.y), ay1 = Math.max(a1.y, a2.y);
    for (let j = 0; j < B.length; j++) {
      const bb = bBox[j];
      if (bb[1] < ax0 || bb[0] > ax1 || bb[3] < ay0 || bb[2] > ay1) continue;
      const b1 = B[j];
      const b2 = B[(j + 1) % B.length];
      const d = (b2.y - b1.y) * (a2.x - a1.x) - (b2.x - b1.x) * (a2.y - a1.y);
      if (d === 0) continue;
      const ua = ((b2.x - b1.x) * (a1.y - b1.y) - (b2.y - b1.y) * (a1.x - b1.x)) / d;
      const ub = ((a2.x - a1.x) * (a1.y - b1.y) - (a2.y - a1.y) * (a1.x - b1.x)) / d;
      if (!(ua > 0 && ua < 1 && ub > 0 && ub < 1)) continue;
      const x = a1.x + ua * (a2.x - a1.x);
      const y = a1.y + ua * (a2.y - a1.y);
      const va = { x, y, inter: true, entry: false, visited: false, alpha: ua };
      const vb = { x, y, inter: true, entry: false, visited: false, alpha: ub };
      va.corr = vb;
      vb.corr = va;
      perA[i].push(va);
      perB[j].push(vb);
      count++;
    }
  }
  const ringOf = (verts) => [...verts.map((v) => [v.x, v.y]), [verts[0].x, verts[0].y]];
  const aInB = inRing(A[0].x, A[0].y, ringOf(B));
  const bInA = inRing(B[0].x, B[0].y, ringOf(A));
  if (count === 0) {
    if (op === "intersection") return aInB ? [ringOf(A)] : bInA ? [ringOf(B)] : [];
    if (aInB) return [];
    if (bInA) throw new Error("difference would leave a hole; not needed here");
    return [ringOf(A)];
  }
  A.forEach((v, i) => insertSorted(v, A[(i + 1) % A.length], perA[i]));
  B.forEach((v, i) => insertSorted(v, B[(i + 1) % B.length], perB[i]));
  let fa = (op === "intersection") !== aInB;
  let fb = !bInA;
  for (let v = A[0]; ; ) {
    if (v.inter) {
      v.entry = fa;
      fa = !fa;
    }
    v = v.next;
    if (v === A[0]) break;
  }
  for (let v = B[0]; ; ) {
    if (v.inter) {
      v.entry = fb;
      fb = !fb;
    }
    v = v.next;
    if (v === B[0]) break;
  }
  const out = [];
  for (;;) {
    let start = null;
    for (let v = A[0].next; v !== A[0]; v = v.next)
      if (v.inter && !v.visited) {
        start = v;
        break;
      }
    if (!start) break;
    let cur = start;
    const ring = [[cur.x, cur.y]];
    do {
      cur.visited = cur.corr.visited = true;
      if (cur.entry) do {
          cur = cur.next;
          ring.push([cur.x, cur.y]);
        } while (!cur.inter);
      else do {
          cur = cur.prev;
          ring.push([cur.x, cur.y]);
        } while (!cur.inter);
      cur = cur.corr;
    } while (!cur.visited);
    if (!samePoint(ring[0], ring[ring.length - 1])) ring.push(ring[0]);
    if (ring.length >= 4) out.push(ring);
  }
  return out;
}

// Joins two rings that share one run of identical vertices (two neighbours cut from
// the same OSM ways) into the outline of both. Returns null if they share no run.
export function dissolveRings(a, b) {
  const A = samePoint(a[0], a[a.length - 1]) ? a.slice(0, -1) : a.slice();
  const B = samePoint(b[0], b[b.length - 1]) ? b.slice(0, -1) : b.slice();
  const key = (p) => p[0] + "," + p[1];
  const inB = new Map(B.map((p, i) => [key(p), i]));
  const shared = A.map((p) => inB.has(key(p)));
  if (shared.filter(Boolean).length < 2 || shared.every(Boolean)) return null;
  // rotate A to start on a vertex that is not shared
  const r = shared.indexOf(false);
  const Ar = A.slice(r).concat(A.slice(0, r));
  const sh = shared.slice(r).concat(shared.slice(0, r));
  // longest run of shared vertices in A
  let best = null;
  for (let i = 0; i < sh.length; i++) {
    if (!sh[i] || (i > 0 && sh[i - 1])) continue;
    let j = i;
    while (j + 1 < sh.length && sh[j + 1]) j++;
    if (!best || j - i > best[1] - best[0]) best = [i, j];
  }
  const [s, e] = best;
  const bs = inB.get(key(Ar[s]));
  const be = inB.get(key(Ar[e]));
  // from Ar[s], walk B away from the shared run until Ar[e]
  const inA = new Set(A.map(key));
  const step = inA.has(key(B[(bs + 1) % B.length])) ? -1 : 1;
  const pathB = [];
  for (let k = (bs + step + B.length) % B.length; k !== be; k = (k + step + B.length) % B.length) pathB.push(B[k]);
  const ring = [...Ar.slice(e), ...Ar.slice(0, s + 1), ...pathB];
  ring.push(ring[0]);
  return ring;
}
