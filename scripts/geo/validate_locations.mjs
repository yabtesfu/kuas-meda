import { existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { SUBCITIES } from "./match-lib.mjs";
import { CACHE, ROOT, bbox, distanceToEdgeM, pointInGeometry, polygonsOf, readJson, readShapefileZip, readZipEntry } from "./geo-lib.mjs";

export const BOUNDARY_M = 150;

// subcities: [{ id, geometry }]. Returns the sub-city a point falls in (ray casting,
// holes and MultiPolygons handled) and how far it is from the nearest sub-city line.
export function makeLocator(subcities) {
  const boxes = subcities.map((s) => ({ ...s, box: bbox(s.geometry) }));
  const locate = (lat, lon) => {
    for (const s of boxes) {
      const [x0, y0, x1, y1] = s.box;
      if (lon >= x0 && lon <= x1 && lat >= y0 && lat <= y1 && pointInGeometry(lon, lat, s.geometry)) return s.id;
    }
    return null;
  };
  const edgeDistance = (lat, lon) => {
    let best = Infinity;
    let near = null;
    for (const s of boxes) {
      const [x0, y0, x1, y1] = s.box;
      const pad = 0.01;
      if (lon < x0 - pad || lon > x1 + pad || lat < y0 - pad || lat > y1 + pad) continue;
      const d = distanceToEdgeM(lon, lat, s.geometry);
      if (d < best) {
        best = d;
        near = s.id;
      }
    }
    return { meters: best, nearest: near };
  };
  // Share of a polygon's area in each sub-city, from a 24 by 24 grid of sample points.
  const shares = (geometry) => {
    const [x0, y0, x1, y1] = bbox(geometry);
    const counts = {};
    let n = 0;
    for (let i = 0; i < 24; i++)
      for (let j = 0; j < 24; j++) {
        const x = x0 + ((x1 - x0) * (i + 0.5)) / 24;
        const y = y0 + ((y1 - y0) * (j + 0.5)) / 24;
        if (!pointInGeometry(x, y, geometry)) continue;
        n++;
        const id = locate(y, x) ?? "outside";
        counts[id] = (counts[id] || 0) + 1;
      }
    return Object.fromEntries(Object.entries(counts).map(([k, v]) => [k, v / n]));
  };
  return { locate, edgeDistance, shares };
}

// Every point of the city should fall in exactly one sub-city.
export function coverage(city, subcities, steps = 260) {
  const [x0, y0, x1, y1] = bbox(city);
  let inside = 0;
  let gaps = 0;
  let overlaps = 0;
  let outsideCity = 0;
  for (let i = 0; i < steps; i++)
    for (let j = 0; j < steps; j++) {
      const x = x0 + ((x1 - x0) * (i + 0.5)) / steps;
      const y = y0 + ((y1 - y0) * (j + 0.5)) / steps;
      const n = subcities.filter((s) => pointInGeometry(x, y, s.geometry)).length;
      if (pointInGeometry(x, y, city)) {
        inside++;
        if (n === 0) gaps++;
        if (n > 1) overlaps++;
      } else if (n > 0) outsideCity++;
    }
  return { samples: inside, gaps, overlaps, subcityOutsideCity: outsideCity };
}

const SUBCITY_KEYS = ["id", "name", "nameAm", "aliases", "lat", "lng"];
const AREA_KEYS = ["id", "name", "nameAm", "aliases", "subCity", "parent", "type", "lat", "lng", "status"];
const RECORD_KEYS = [
  "id", "name", "nameAm", "aliases", "cityId", "subcityId", "parentLocationId", "woreda", "latitude", "longitude",
  "geometry", "locationType", "verificationStatus", "sources", "verifiedAt", "notes",
];
const TYPES = ["neighborhood", "locality", "square", "landmark", "condominium", "church"];
const STATUSES = ["verified", "approximate", "ambiguous", "boundary_conflict", "unverified", "outside_city"];
const APP_NAMES = [
  "Addis Ketema", "Akaky Kaliti", "Arada", "Bole", "Gulele", "Kirkos", "Kolfe Keranio", "Lemi Kura", "Lideta", "Nifas Silk-Lafto", "Yeka",
];

function sameKeys(obj, keys) {
  const k = Object.keys(obj);
  return k.length === keys.length && keys.every((x, i) => k[i] === x);
}

function fiveDecimals(v) {
  return v === null || Math.abs(v * 1e5 - Math.round(v * 1e5)) < 1e-6;
}

export function validateOutputs() {
  const errors = [];
  const warn = (m) => errors.push(m);
  const P = (p) => join(ROOT, p);
  for (const f of [
    "data/geo/addis_ababa_boundary.geojson", "data/geo/addis_ababa_subcities.geojson", "data/geo/addis_ababa_neighborhoods.geojson",
    "data/geo/addis_ababa_localities.geojson", "data/locations/addis_ababa_locations.json", "data/locations/unverified_locations.json",
    "data/locations/location_conflicts.json", "lib/locations/addis-ababa.json", "lib/locations/subcities.geo.json",
  ])
    if (!existsSync(P(f))) warn(`missing ${f}`);
  if (errors.length) return { errors };

  const sub = readJson(P("data/geo/addis_ababa_subcities.geojson"));
  const city = readJson(P("data/geo/addis_ababa_boundary.geojson")).features[0].geometry;
  if (sub.features.length !== 11) warn(`expected 11 sub-city polygons, found ${sub.features.length}`);
  const loc = makeLocator(sub.features.map((f) => ({ id: f.properties.id, geometry: f.geometry })));
  const cov = coverage(city, sub.features.map((f) => ({ geometry: f.geometry })));
  if (cov.gaps / cov.samples > 0.002 || cov.overlaps / cov.samples > 0.002) warn(`sub-city coverage: ${JSON.stringify(cov)}`);

  const records = readJson(P("data/locations/addis_ababa_locations.json"));
  const ids = new Set();
  for (const r of records) {
    if (!sameKeys(r, RECORD_KEYS)) warn(`${r.id}: record keys ${Object.keys(r).join(",")}`);
    if (ids.has(r.id)) warn(`duplicate id ${r.id}`);
    ids.add(r.id);
    if (!TYPES.includes(r.locationType)) warn(`${r.id}: type ${r.locationType}`);
    if (!STATUSES.includes(r.verificationStatus)) warn(`${r.id}: status ${r.verificationStatus}`);
    const located = r.latitude !== null && r.longitude !== null;
    if (["verified", "approximate", "boundary_conflict"].includes(r.verificationStatus)) {
      if (!located) warn(`${r.id}: ${r.verificationStatus} without coordinates`);
      else {
        const at = loc.locate(r.latitude, r.longitude);
        if (at !== r.subcityId) warn(`${r.id}: point falls in ${at}, record says ${r.subcityId}`);
        const d = loc.edgeDistance(r.latitude, r.longitude).meters;
        if (r.verificationStatus !== "boundary_conflict" && d < BOUNDARY_M) warn(`${r.id}: ${d.toFixed(0)} m from a boundary but not flagged`);
      }
    }
    if (["unverified", "ambiguous"].includes(r.verificationStatus) && located) warn(`${r.id}: ${r.verificationStatus} with coordinates`);
    if (r.verificationStatus === "outside_city" && located && loc.locate(r.latitude, r.longitude)) warn(`${r.id}: outside_city but inside a sub-city`);
    if (r.parentLocationId) {
      const p = records.find((x) => x.id === r.parentLocationId);
      if (!p) warn(`${r.id}: parent ${r.parentLocationId} missing`);
      else {
        if (p.subcityId !== r.subcityId) warn(`${r.id}: parent in ${p.subcityId}`);
        if (p.parentLocationId) warn(`${r.id}: parent ${p.id} is itself a child`);
      }
    }
    if (r.nameAm && !/[ሀ-፿]/.test(r.nameAm)) warn(`${r.id}: nameAm is not Ge'ez script`);
  }

  const app = readJson(P("lib/locations/addis-ababa.json"));
  if (!sameKeys(app, ["subCities", "areas"])) warn("app file top level keys");
  if (app.subCities.length !== 11) warn("app file: not 11 sub-cities");
  const names = app.subCities.map((s) => s.name);
  if (JSON.stringify(names) !== JSON.stringify(APP_NAMES)) warn(`app sub-city names/order: ${names.join(", ")}`);
  for (const s of app.subCities) {
    if (!sameKeys(s, SUBCITY_KEYS)) warn(`app sub-city ${s.id} keys`);
    if (loc.locate(s.lat, s.lng) !== s.id) warn(`app sub-city ${s.id}: label point not inside`);
    if (!fiveDecimals(s.lat) || !fiveDecimals(s.lng)) warn(`app sub-city ${s.id}: not 5 decimals`);
  }
  const subIds = new Set(app.subCities.map((s) => s.id));
  const areaIds = new Set();
  let prev = null;
  for (const a of app.areas) {
    if (!sameKeys(a, AREA_KEYS)) warn(`app area ${a.id} keys`);
    if (areaIds.has(a.id)) warn(`app area duplicate ${a.id}`);
    areaIds.add(a.id);
    if (!subIds.has(a.subCity)) warn(`app area ${a.id}: sub-city ${a.subCity}`);
    if (a.status === "outside_city") warn(`app area ${a.id} is outside_city`);
    if (a.parent && !app.areas.some((x) => x.id === a.parent)) warn(`app area ${a.id}: parent ${a.parent} missing`);
    if ((a.lat === null) !== (a.lng === null) || !fiveDecimals(a.lat) || !fiveDecimals(a.lng)) warn(`app area ${a.id}: coordinates`);
    const key = `${a.subCity}\u0000${a.name.toLowerCase()}`;
    if (prev !== null && key < prev) warn(`app areas not sorted at ${a.id}`);
    prev = key;
  }
  const inCity = records.filter((r) => r.verificationStatus !== "outside_city").length;
  if (inCity !== app.areas.length) warn(`app areas ${app.areas.length} but ${inCity} in-city records`);

  const geo = readJson(P("lib/locations/subcities.geo.json"));
  const size = statSync(P("lib/locations/subcities.geo.json")).size;
  if (size >= 80 * 1024) warn(`subcities.geo.json is ${size} bytes`);
  if (geo.features.length !== 11) warn("subcities.geo.json: not 11 features");
  for (const f of geo.features) {
    if (!sameKeys(f.properties, ["id"])) warn("subcities.geo.json: properties must be {id}");
    for (const poly of polygonsOf(f.geometry)) for (const ring of poly) for (const [x, y] of ring) if (!fiveDecimals(x) || !fiveDecimals(y)) return warn("subcities.geo.json: not 5 decimals"), { errors };
  }
  return { errors, coverage: cov, records: records.length, areas: app.areas.length, geoBytes: size };
}

function iou(a, b, steps = 160) {
  const [x0, y0, x1, y1] = bbox(a);
  let A = 0;
  let B = 0;
  let AB = 0;
  for (let i = 0; i < steps; i++)
    for (let j = 0; j < steps; j++) {
      const x = x0 - 0.03 + ((x1 - x0 + 0.06) * i) / steps;
      const y = y0 - 0.03 + ((y1 - y0 + 0.06) * j) / steps;
      const p = pointInGeometry(x, y, a);
      const q = pointInGeometry(x, y, b);
      A += p;
      B += q;
      AB += p && q;
    }
  return AB / (A + B - AB);
}

// How the shipped polygons compare with SSGI (official, pre-2020) and COD-AB, per sub-city.
export function crossCheck() {
  const ssgiPath = join(CACHE, "ssgi/subcities.zip");
  const codPath = join(CACHE, "hdx/eth_admin_boundaries.geojson.zip");
  if (!existsSync(ssgiPath) || !existsSync(codPath)) return null;
  const ssgi = readShapefileZip(ssgiPath).features;
  const cod = JSON.parse(readZipEntry(codPath, "eth_admin3.geojson").toString("utf8")).features.filter((f) => f.properties.adm1_pcode === "ET14");
  const ours = readJson(join(ROOT, "data/geo/addis_ababa_subcities.geojson")).features;
  const ssgiName = { "akaky-kaliti": "Akaki Kality", "kolfe-keranio": "Kolfe Keranyo", "nifas-silk-lafto": "Nefas - Silk Lafto" };
  return ours.map((f) => {
    const id = f.properties.id;
    const s = ssgi.find((x) => x.properties.Sub_City === (ssgiName[id] ?? f.properties.name));
    const c = cod.find((x) => x.properties.adm3_pcode === SUBCITIES.find((sc) => sc.id === id).cod);
    return {
      id: f.properties.id,
      ssgi: s ? Number(iou(f.geometry, s.geometry).toFixed(3)) : null,
      cod: c ? Number(iou(f.geometry, c.geometry).toFixed(3)) : null,
    };
  });
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const r = validateOutputs();
  if (r.errors.length) {
    console.error(r.errors.join("\n"));
    console.error(`${r.errors.length} problem(s)`);
    process.exit(1);
  }
  console.log(`ok: ${r.records} records, ${r.areas} app areas, subcities.geo.json ${r.geoBytes} bytes, coverage ${JSON.stringify(r.coverage)}`);
  const cc = crossCheck();
  if (cc) {
    console.log("overlap (intersection over union) of the shipped sub-cities with SSGI 2024 and HDX COD-AB:");
    for (const c of cc) console.log(`  ${c.id.padEnd(18)} ssgi ${c.ssgi ?? "none"}  cod ${c.cod ?? "none"}`);
  }
}
