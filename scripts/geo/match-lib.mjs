import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  ROOT,
  distanceM,
  labelPoint,
  looseKey,
  overpassCached,
  relationToGeometry,
  wayToGeometry,
} from "./geo-lib.mjs";

export const INPUT_PATH = join(ROOT, "data/locations/input/user_dataset_2026-12-05.md");

// The app's spelling first; heading is the input's spelling, cod the HDX pcode, osm the
// admin_level 6 relation (OSM has no Lemi Kura relation as of 2026-12-05).
export const SUBCITIES = [
  { id: "addis-ketema", name: "Addis Ketema", heading: "Addis Ketema", cod: "ET140108", osm: 11589481 },
  { id: "akaky-kaliti", name: "Akaky Kaliti", heading: "Akaki Kality", cod: "ET140101", osm: 11589637 },
  { id: "arada", name: "Arada", heading: "Arada", cod: "ET140109", osm: 11589433 },
  { id: "bole", name: "Bole", heading: "Bole", cod: "ET140104", osm: 11589457 },
  { id: "gulele", name: "Gulele", heading: "Gulele", cod: "ET140110", osm: 11589562 },
  { id: "kirkos", name: "Kirkos", heading: "Kirkos", cod: "ET140106", osm: 11589495 },
  { id: "kolfe-keranio", name: "Kolfe Keranio", heading: "Kolfe Keraniyo", cod: "ET140103", osm: 11589660 },
  { id: "lemi-kura", name: "Lemi Kura", heading: "Lemi Kura", cod: "ET140111", osm: null },
  { id: "lideta", name: "Lideta", heading: "Lideta", cod: "ET140105", osm: 11589571 },
  { id: "nifas-silk-lafto", name: "Nifas Silk-Lafto", heading: "Nifas Silk-Lafto", cod: "ET140102", osm: 11589616 },
  { id: "yeka", name: "Yeka", heading: "Yeka", cod: "ET140107", osm: 11589590 },
];

// Spellings of one place that the input lists as separate entries. Each key is the
// record name kept; the values are folded into it as aliases.
export const MERGES = {
  Hayahulet: ["Hayahulet (22)", "22 Mazoria"],
  "Haya Arat": ["Haya Arat (24)", "24 Mazoria"],
  "Kara Alo": ["Kotebe Kara Alo"],
};

// Parents the user stated outright (Addis Ababa > Lemi Kura > Ayat > Ayat 49 and so on).
export const USER_PARENTS = {
  "Ayat 49": "Ayat",
  "Fiyel Bet": "Summit",
  "Gerji Mebrat Hail": "Gerji",
  "Jemo 1": "Jemo",
  "Kara Alo": "Kotebe",
  "Tulu Dimtu Condominium": "Tulu Dimtu",
};

// OSM place nodes that label a whole sub-city rather than a neighbourhood.
const SUBCITY_LABEL_NODES = new Set([281214578, 281214854, 281214880, 281214575, 281214573, 281214551, 281214538]);

function parseItem(raw) {
  let s = raw.trim();
  const sensitive = s.endsWith("*");
  s = s.replace(/\*$/, "").trim();
  const paren = s.match(/^(.*?)\s*\((.+)\)$/);
  const name = paren ? paren[1].trim() : s;
  const aliases = paren ? [paren[2].trim()] : [];
  return { raw: raw.trim(), name, aliases, sensitive };
}

export function loadInput(path = INPUT_PATH) {
  const md = readFileSync(path, "utf8");
  const subCities = [];
  const outside = [];
  let mode = null;
  let current = null;
  for (const line of md.split("\n")) {
    const h = line.match(/^## \d+\. (.+?) \((.+)\)\s*$/);
    if (h) {
      const sc = SUBCITIES.find((s) => s.heading === h[1]);
      if (!sc) throw new Error(`unknown sub-city heading ${h[1]}`);
      current = { ...sc, nameAm: h[2], items: [] };
      subCities.push(current);
      mode = "city";
      continue;
    }
    if (/^## Surrounding/.test(line)) {
      mode = "outside";
      continue;
    }
    if (/^## /.test(line)) {
      mode = null;
      continue;
    }
    if (!line.trim()) continue;
    if (mode === "city") current.items.push(...line.split(";").filter((x) => x.trim()).map(parseItem));
    if (mode === "outside") {
      const m = line.match(/^(.+?):\s*(.+)$/);
      if (m) for (const n of m[2].split(";")) outside.push({ name: n.trim(), group: m[1].trim() });
    }
  }
  return { subCities, outside };
}

// One entry per real place the input names: duplicates across sub-cities and the
// MERGES spellings collapse, keeping every sub-city the input gave.
export function inputPlaces(input) {
  const byName = new Map();
  const mergeTarget = {};
  for (const [keep, others] of Object.entries(MERGES)) for (const o of others) mergeTarget[o] = keep;
  for (const sc of input.subCities) {
    for (const item of sc.items) {
      const keep = mergeTarget[item.raw.replace(/\*$/, "").trim()] || mergeTarget[item.name] || item.name;
      let p = byName.get(keep);
      if (!p) {
        p = { name: keep, aliases: [], inputSubcities: [], sensitive: false, inputEntries: [] };
        byName.set(keep, p);
      }
      if (!p.inputSubcities.includes(sc.id)) p.inputSubcities.push(sc.id);
      p.sensitive ||= item.sensitive;
      p.inputEntries.push(`${item.raw} (${sc.heading})`);
      for (const a of [item.name, ...item.aliases]) if (a !== keep && !p.aliases.includes(a)) p.aliases.push(a);
    }
  }
  return [...byName.values()];
}

// OSM features

function overpassFile(name) {
  return overpassCached(name);
}

export function overpassElements(prefix) {
  return overpassFile(prefix)?.response.elements ?? [];
}

const BUSINESS_AMENITY = new Set([
  "cafe", "restaurant", "fast_food", "bar", "pub", "bank", "atm", "pharmacy", "fuel", "clinic", "dentist", "doctors",
  "internet_cafe", "car_wash", "car_rental", "money_transfer", "bureau_de_change", "ice_cream", "nightclub",
]);

function classify(t) {
  if (["suburb", "neighbourhood", "quarter", "locality", "village", "hamlet", "isolated_dwelling"].includes(t.place)) return "place";
  if (["town", "city"].includes(t.place)) return "town";
  if (t.place === "square" || t.junction === "roundabout") return "square";
  if (t.boundary || t.admin_level || t.type === "route" || t.route) return "boundary";
  if (t.amenity === "place_of_worship") return "church";
  if (t.highway === "bus_stop" || t.public_transport || t.railway || t.amenity === "bus_station") return "transit";
  if (t.shop || t.office || t.craft || BUSINESS_AMENITY.has(t.amenity) || ["hotel", "guest_house", "hostel", "motel"].includes(t.tourism))
    return "business";
  if (/condominium|ኮንዶሚኒየም/i.test(t.name || "") && (t.landuse || t.building || t.place || t.tourism)) return "condominium";
  if (t.landuse === "residential") return "residential";
  if (t.highway) return "road";
  if (/\b(square|adebabay|roundabout|mazoria)\b/i.test((t["name:en"] || "") + " " + (t.name || ""))) return "square";
  return "landmark";
}

// The Ge'ez script part of a name such as "ልደታ Lideta", without a trailing "አካባቢ" (area).
function ethiopicPart(v) {
  const m = (v || "").match(/[\u1200-\u137F][\u1200-\u137F\s./]*[\u1200-\u137F]|[\u1200-\u137F]+/);
  return m ? m[0].replace(/\s+አካባቢ$/, "").trim() : null;
}

// Points from GeoNames style imports sit on a one arc minute grid (about 1.8 km).
function onMinuteGrid(lat, lon) {
  const g = (v) => Math.abs(v * 60 - Math.round(v * 60)) < 0.004;
  return g(lat) && g(lon);
}

// Whole names, and the pieces of names such as "Safari (Summit)" or "Piassa (piazza)".
// A piece is weaker evidence: a pharmacy called "Old Airport (Aster)" is not Old Airport.
function nameVariants(t) {
  const full = new Set();
  const partial = new Set();
  for (const k of ["name", "name:en", "alt_name", "alt_name:en", "old_name", "official_name", "short_name", "loc_name", "name:en:1"]) {
    const v = t[k];
    if (!v) continue;
    const latin = v.replace(/[\u1200-\u137F][\u1200-\u137F\s.]*/g, " / ");
    const whole = latin.replace(/^[\s|/;-]+|[\s|/;-]+$/g, "").trim();
    if (whole && !/[|/;]/.test(whole)) full.add(whole);
    for (const part of latin.split(/\s*[;/|()]\s*|\s+-\s+/)) {
      const p = part.trim();
      if (p && !full.has(p)) partial.add(p);
    }
  }
  return { full: [...full], partial: [...partial].filter((p) => !full.has(p)) };
}

export function osmFeatures() {
  const seen = new Map();
  const add = (e, withGeometry) => {
    const key = e.type[0] + e.id;
    if (seen.has(key) || !e.tags) return;
    let lat = e.lat ?? e.center?.lat;
    let lon = e.lon ?? e.center?.lon;
    let geometry = null;
    if (withGeometry && e.type === "way") geometry = wayToGeometry(e);
    if (withGeometry && e.type === "relation") geometry = relationToGeometry(e);
    if (geometry && lat == null) ({ lat, lon } = labelPoint(geometry));
    if (lat == null && e.bounds) {
      lat = (e.bounds.minlat + e.bounds.maxlat) / 2;
      lon = (e.bounds.minlon + e.bounds.maxlon) / 2;
    }
    if (lat == null) return;
    const t = e.tags;
    const am = ethiopicPart(t["name:am"]) || ethiopicPart(t.name);
    seen.set(key, {
      key,
      osmType: e.type,
      osmId: e.id,
      tags: t,
      name: t["name:en"] || t.name || null,
      nameAm: am || null,
      ...variantFields(t),
      lat,
      lon,
      geometry,
      cls: classify(t),
      lowPrecision: onMinuteGrid(lat, lon) && e.type === "node",
      subcityLabel: e.type === "node" && SUBCITY_LABEL_NODES.has(e.id),
    });
  };
  for (const e of overpassElements("places")) add(e, true);
  for (const e of overpassElements("named")) add(e, false);
  return indexFeatures([...seen.values()]);
}

function variantFields(t) {
  const { full, partial } = nameVariants(t);
  const fullKeys = new Set(full.map(looseKey));
  return { variants: [...full, ...partial], partialKeys: new Set(partial.map(looseKey).filter((k) => !fullKeys.has(k))) };
}

export function indexFeatures(features) {
  const index = new Map();
  for (const f of features)
    for (const v of f.variants) {
      const k = looseKey(v);
      if (!k) continue;
      if (!index.has(k)) index.set(k, []);
      if (!index.get(k).includes(f)) index.get(k).push(f);
    }
  features.index = index;
  return features;
}

function editDistance(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 9;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

// Spellings OSM uses for a place the input names differently, each checked by hand
// against the OSM feature (its name:am, position and tags) on 2026-12-05.
export const SPELLINGS = {
  "Nifro Sefer": ["Nefro"], // OSM name ንፍሮ ሰፈር, Nifro Sefer word for word
  Wingate: ["Winget"],
  "Bisrate Gabriel": ["Besrat Gebriel"],
  "Tekle Haymanot": ["Tekelehaymanot"],
  "Menelik Square": ["Menelik II Square"],
  "Bole Airport": ["Addis Ababa Bole International Airport", "Bole International Airport"],
  "Sost Kuter Mazoria": ["Soste Kuter Mazoria"],
  Rafael: ["Rufael"],
  "Bole Rwanda": ["Rwanda"], // OSM place=suburb "Rwanda" (ሩዋንዳ) inside Bole sub-city
};

function sortedKey(name) {
  return looseKey(String(name).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).sort().join(" "));
}

// Exact matches on the folded name (word order ignored), plus near misses: one letter
// off, two for long names, only when the digits agree so Jemo 1 never matches Jemo 2.
// Keys under three characters (the "22" of Hayahulet) never match on their own.
export function findCandidates(names, features, { fuzzy = true } = {}) {
  const all = [...names, ...names.flatMap((n) => SPELLINGS[n] || [])];
  const keys = [...new Set(all.map(looseKey).filter((k) => k.length >= 3))];
  const sorted = new Set(all.map(sortedKey).filter((k) => k.length >= 3));
  if (!features.sortedIndex) {
    features.sortedIndex = new Map();
    for (const f of features)
      for (const v of f.variants) {
        const k = sortedKey(v);
        if (!features.sortedIndex.has(k)) features.sortedIndex.set(k, []);
        features.sortedIndex.get(k).push({ f, partial: f.partialKeys.has(looseKey(v)) });
      }
  }
  const out = [];
  const push = (f, isFuzzy, partial = false) => {
    if (f.subcityLabel || f.cls === "boundary") return;
    const known = out.find((c) => c.f === f);
    if (known) {
      if (known.partial && !partial && known.fuzzy === isFuzzy) known.partial = false;
      return;
    }
    out.push({ f, fuzzy: isFuzzy, partial });
  };
  for (const k of keys) for (const f of features.index.get(k) || []) push(f, false, f.partialKeys.has(k));
  for (const k of sorted) for (const { f, partial } of features.sortedIndex.get(k) || []) push(f, false, partial);
  if (!fuzzy) return out;
  for (const k of keys) {
    if (k.length < 6) continue;
    const digits = k.replace(/\D/g, "");
    for (const [ik, list] of features.index) {
      if (ik === k || ik.replace(/\D/g, "") !== digits) continue;
      if (editDistance(k, ik) <= (k.length >= 12 ? 2 : 1)) for (const f of list) push(f, true, f.partialKeys.has(ik));
    }
  }
  return out;
}

export function nominatimQueries(input, hasOsmMatch) {
  const qs = [];
  for (const p of inputPlaces(input)) if (!hasOsmMatch([p.name, ...p.aliases])) qs.push({ q: `${p.name}, Addis Ababa`, name: p.name });
  for (const o of input.outside) qs.push({ q: o.name, name: o.name, region: true });
  return qs;
}

// Nominatim answers become features too, but only when one of their names matches.
export function nominatimFeatures(hits) {
  return (hits || []).map((h) => {
    const t = { ...(h.namedetails || {}), [h.category]: h.type };
    if (!t.name && h.name) t.name = h.name;
    const lat = Number(h.lat);
    const lon = Number(h.lon);
    return {
      key: h.osm_type[0] + h.osm_id,
      osmType: h.osm_type,
      osmId: h.osm_id,
      tags: t,
      name: t["name:en"] || t.name || null,
      nameAm: ethiopicPart(t["name:am"]) || ethiopicPart(t.name),
      ...variantFields(t),
      lat,
      lon,
      geometry: null,
      cls: h.category === "place" && ["town", "city"].includes(h.type) ? "town" : classify(t),
      lowPrecision: onMinuteGrid(lat, lon) && h.osm_type === "node",
      subcityLabel: false,
      viaNominatim: true,
    };
  });
}

export function expectedType(name) {
  if (/\b(square|adebabay|mazoria)\b/i.test(name)) return "square";
  if (/condominium/i.test(name)) return "condominium";
  if (/\b(airport|stadium|theatre|park|mountain|garden|college|avenue|cargo|industrial|gibi|menaheria|gebeya|legasion|bota)\b/i.test(name))
    return "landmark";
  if (/\b(michael|mariam|medhanialem|giorgis|gabriel|gebriel|silassie|kidane mehret|yetebaberut|luke|paulos|rafael|amanuel|haymanot|gedam)\b/i.test(name))
    return "church";
  return "neighborhood";
}

const TIER = { place: 0, square: 1, church: 1, condominium: 1, residential: 2, landmark: 2, town: 0, road: 3, business: 3, transit: 4 };

// Whether a feature of this kind is the named place itself (verified) or only
// something standing in for it (approximate).
export function evidenceStatus(expected, f, partial = false) {
  if (f.lowPrecision) return "approximate";
  if (partial && f.cls !== "place" && f.cls !== "town") return "approximate";
  switch (f.cls) {
    case "place":
    case "town":
      return "verified";
    case "square":
      return expected === "square" ? "verified" : "approximate";
    case "church":
      return expected === "church" ? "verified" : "approximate";
    case "business":
      return "approximate";
    case "condominium":
    case "residential":
      return ["neighborhood", "condominium"].includes(expected) ? "verified" : "approximate";
    case "landmark":
      return ["landmark", "condominium", "square"].includes(expected) ? "verified" : "approximate";
    case "road":
      return expected === "landmark" && /\b(avenue|road|street)\b/i.test(f.name || "") ? "verified" : "approximate";
    case "transit":
      return expected === "landmark" && f.tags.amenity === "bus_station" ? "verified" : "approximate";
    default:
      return "approximate";
  }
}

function score(c) {
  return (c.status === "verified" ? 0 : 10) + (c.f.lowPrecision ? 5 : TIER[c.f.cls] ?? 3) + (c.fuzzy ? 0.5 : 0) + (c.partial ? 0.25 : 0);
}

export function clusters(cands, radius = 1500) {
  const groups = [];
  for (const c of cands) {
    const near = groups.filter((g) => g.some((x) => distanceM(x.f.lat, x.f.lon, c.f.lat, c.f.lon) <= radius));
    const merged = near.flat().concat(c);
    for (const g of near) groups.splice(groups.indexOf(g), 1);
    groups.push(merged);
  }
  return groups.map((g) => g.sort((a, b) => score(a) - score(b)));
}

// Picks the evidence for one input place. locate(lat, lon) returns the sub-city id or
// null outside the city. Clusters in a sub-city the input gave come first, since a name
// such as Shola is used for more than one part of the city.
export function resolve({ name, homes, cands }, locate) {
  const expected = expectedType(name);
  const scored = cands
    .map((c) => ({ ...c, status: evidenceStatus(expected, c.f, c.partial), subcity: locate(c.f.lat, c.f.lon) }))
    // a shop or fuel station merely called "Entoto" says nothing about where Entoto is;
    // one called "Effoi Pizza (Bole Atlas)" does
    .filter((c) => (!c.fuzzy || homes.includes(c.subcity)) && !(c.f.cls === "business" && !c.partial));
  if (!scored.length) return { expected, outcome: "none" };
  const groups = clusters(scored).map((g) => ({ best: g[0], members: g, home: homes.includes(g[0].subcity) }));
  groups.sort((a, b) => score(a.best) - score(b.best));
  const strong = (g) => g.best.status === "verified";
  const pick = (list, why) => {
    const top = list.filter((g) => score(g.best) === score(list[0].best));
    if (top.length > 1) return { expected, outcome: "ambiguous", groups: top, why, all: groups };
    return { expected, outcome: "picked", group: list[0], why, all: groups };
  };
  const homeStrong = groups.filter((g) => g.home && strong(g));
  if (homeStrong.length) return pick(homeStrong, "home");
  const awayStrong = groups.filter((g) => !g.home && strong(g));
  const homeWeak = groups.filter((g) => g.home);
  // One OSM node outside the input's sub-city does not outweigh traces of the name
  // inside it; the reassignment happens only when the input's sub-city has none.
  if (homeWeak.length) {
    const r = pick(homeWeak, "home-weak");
    r.split = awayStrong;
    return r;
  }
  if (awayStrong.length) return pick(awayStrong, "away");
  return { expected, outcome: "away-weak", all: groups };
}

// OSM candidates plus the Nominatim answers whose names match. hitsFor(name) returns
// the cached Nominatim answer for that name, or null when none was asked.
export function candidatesFor(names, features, hitsFor) {
  const cands = findCandidates(names, features);
  const hits = hitsFor(names[0]);
  if (hits) {
    const extra = indexFeatures(nominatimFeatures(hits));
    for (const c of findCandidates(names, extra)) {
      const known = features.find((f) => f.key === c.f.key);
      if (known) {
        if (!cands.some((x) => x.f === known)) cands.push({ ...c, f: known });
      } else if (!cands.some((x) => x.f.key === c.f.key)) cands.push(c);
    }
  }
  return cands;
}

const AREA_CLASSES = new Set(["place", "square", "condominium", "residential", "landmark", "church", "town"]);

// Ways and relations among the candidates whose outline Overpass has not given yet
// (the named query returns centres only). Sorted, so the cached query stays the same.
export function geometryIds(candLists) {
  const ids = { way: new Set(), relation: new Set() };
  for (const list of candLists)
    for (const { f } of list)
      if (!f.geometry && AREA_CLASSES.has(f.cls) && (f.osmType === "way" || f.osmType === "relation") && !f.tags.highway)
        ids[f.osmType].add(f.osmId);
  return { way: [...ids.way].sort((a, b) => a - b), relation: [...ids.relation].sort((a, b) => a - b) };
}

export function geometryQuery({ way, relation }) {
  const parts = [];
  if (way.length) parts.push(`way(id:${way.join(",")});out geom;`);
  if (relation.length) parts.push(`rel(id:${relation.join(",")});out geom;`);
  return `[out:json][timeout:180];${parts.join("")}`;
}
