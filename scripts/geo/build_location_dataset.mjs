import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  CACHE,
  HDX_DATASET_URL,
  OSM_CITY_RELATION,
  OVERPASS,
  ROOT,
  areaKm2,
  cacheEntry,
  clipRings,
  dissolveRings,
  distanceM,
  distanceToEdgeM,
  labelPoint,
  looseKey,
  overpassCached,
  polygonsOf,
  readJson,
  readZipEntry,
  relationToGeometry,
  simplifyGeometry,
  slug,
  strictKey,
  wayToGeometry,
  writeJson,
} from "./geo-lib.mjs";
import {
  SUBCITIES,
  USER_PARENTS,
  geometryIds,
  geometryQuery,
  inputPlaces,
  loadInput,
  osmFeatures,
  resolve,
} from "./match-lib.mjs";
import { allCandidateLists } from "./extract_locations.mjs";
import { BOUNDARY_M, crossCheck, makeLocator, validateOutputs } from "./validate_locations.mjs";

const OSM_URL = (type, id) => `https://www.openstreetmap.org/${type}/${id}`;
const COD_SOURCE = { name: "HDX COD-AB Ethiopia (CSA and BoFED, CC BY-IGO)", url: HDX_DATASET_URL };
const INPUT_SOURCE = { name: "User dataset of 2026-12-05 (data/locations/input)", url: null };
const LK_COD = "ET140111";
const EDGE_PIECE_M = 1500;

function need(value, what) {
  if (!value) throw new Error(`${what} is not in data/geo/.cache; run node scripts/geo/extract_locations.mjs first`);
  return value;
}

function singleRing(geometry, what) {
  const polys = polygonsOf(geometry);
  if (polys.length !== 1 || polys[0].length !== 1) throw new Error(`${what} is not a single ring polygon`);
  return polys[0][0];
}

function asGeometry(rings) {
  const polys = rings.map((r) => [r]);
  return polys.length === 1 ? { type: "Polygon", coordinates: polys[0] } : { type: "MultiPolygon", coordinates: polys };
}

// Eight sub-cities come straight from their OSM relations. OSM still maps the 2010
// Bole and Yeka, so Lemi Kura is the HDX COD-AB polygon clipped to OSM Bole plus Yeka,
// and Bole and Yeka are their OSM polygons minus it. What the cut leaves of Bole and
// Yeka beyond their main body are strips between COD's Lemi Kura and OSM's city line;
// they go to Lemi Kura, so every point of the city has exactly one sub-city.
function buildBoundaries(input) {
  const els = need(overpassCached("boundaries"), "OSM boundaries").response.elements;
  const rel = (id) => {
    const e = els.find((x) => x.type === "relation" && x.id === id);
    return { geometry: need(relationToGeometry(e), `OSM relation ${id}`), tags: e.tags };
  };
  const city = rel(OSM_CITY_RELATION);
  const cod = JSON.parse(readZipEntry(join(CACHE, "hdx/eth_admin_boundaries.geojson.zip"), "eth_admin3.geojson").toString("utf8")).features;
  const codBy = (pcode) => cod.find((f) => f.properties.adm3_pcode === pcode);
  const lkRing = singleRing(codBy(LK_COD).geometry, "COD Lemi Kura");
  const bole = singleRing(rel(11589457).geometry, "OSM Bole");
  const yeka = singleRing(rel(11589590).geometry, "OSM Yeka");

  const km2 = (r) => areaKm2({ type: "Polygon", coordinates: [r] });
  const bigOf = (rings) => [rings.reduce((a, b) => (km2(b) > km2(a) ? b : a))];
  // every piece but the main body lies between Lemi Kura and the city line; check that
  const sliverOf = (rings) =>
    rings
      .filter((r) => r !== bigOf(rings)[0])
      .map((r) => {
        const p = labelPoint({ type: "Polygon", coordinates: [r] });
        const d = distanceToEdgeM(p.lon, p.lat, { type: "Polygon", coordinates: [lkRing] });
        if (d > EDGE_PIECE_M) throw new Error(`a ${km2(r).toFixed(2)} km2 piece lies ${Math.round(d)} m from Lemi Kura`);
        return r;
      });
  const boleCut = clipRings(bole, lkRing, "difference");
  const yekaCut = clipRings(yeka, lkRing, "difference");
  const boleYeka = dissolveRings(bole, yeka);
  if (!boleYeka) throw new Error("OSM Bole and Yeka share no boundary");
  const lkRings = [...clipRings(boleYeka, lkRing, "intersection"), ...sliverOf(boleCut), ...sliverOf(yekaCut)];
  // fold the strips into the main body where they share an edge; a fold that changes
  // the total area is refused and the strip stays a separate part
  lkRings.sort((a, b) => km2(b) - km2(a));
  for (let i = 1; i < lkRings.length; ) {
    const joined = dissolveRings(lkRings[0], lkRings[i]);
    if (joined && Math.abs(km2(joined) - km2(lkRings[0]) - km2(lkRings[i])) < 1e-4) {
      lkRings[0] = joined;
      lkRings.splice(i, 1);
      i = 1;
    } else i++;
  }
  const parts = {
    bole: { geometry: asGeometry(bigOf(boleCut)), slivers: sliverOf(boleCut).length },
    yeka: { geometry: asGeometry(bigOf(yekaCut)), slivers: sliverOf(yekaCut).length },
    lk: { geometry: asGeometry(lkRings) },
  };

  const headings = Object.fromEntries(input.subCities.map((s) => [s.id, s]));
  const subcities = SUBCITIES.map((s) => {
    const codName = codBy(s.cod).properties.adm3_name.replace(/ Sub City$/, "");
    let geometry;
    let source;
    let osmName = null;
    if (s.id === "lemi-kura") {
      geometry = parts.lk.geometry;
      source = `HDX COD-AB ${s.cod} (Lemi Kura) clipped to OSM Bole (r11589457) and Yeka (r11589590)`;
    } else if (s.id === "bole" || s.id === "yeka") {
      const r = rel(s.osm);
      osmName = r.tags.name;
      geometry = parts[s.id].geometry;
      source = `OpenStreetMap relation ${s.osm} minus HDX COD-AB ${LK_COD} (Lemi Kura)`;
    } else {
      const r = rel(s.osm);
      osmName = r.tags.name;
      geometry = r.geometry;
      source = `OpenStreetMap relation ${s.osm}`;
    }
    const aliases = [...new Set([s.heading, codName, osmName, s.id === "lemi-kura" ? "Lemi-Kura" : null])].filter(
      (a) => a && a !== s.name,
    );
    return {
      id: s.id,
      name: s.name,
      nameAm: headings[s.id]?.nameAm ?? null,
      aliases,
      osmId: s.osm,
      source,
      geometry,
      codPcode: s.cod,
    };
  });
  return { city: city.geometry, subcities, sliverCounts: { bole: parts.bole.slivers, yeka: parts.yeka.slivers } };
}

function attachOutlines(features, lists) {
  const body = "data=" + encodeURIComponent(geometryQuery(geometryIds(lists)));
  const entry = need(cacheEntry("overpass", "geometries", OVERPASS, body), "OSM outlines (geometries)");
  const byKey = new Map(features.map((f) => [f.key, f]));
  let n = 0;
  for (const e of entry.response.elements) {
    const g = e.type === "way" ? wayToGeometry(e) : relationToGeometry(e);
    const f = byKey.get(e.type[0] + e.id);
    if (g && f && !f.geometry) {
      f.geometry = g;
      n++;
    }
    for (const list of lists) for (const c of list) if (c.f.key === e.type[0] + e.id && !c.f.geometry && g) c.f.geometry = g;
  }
  return n;
}

function displayName(f) {
  const t = f.tags;
  if (t["name:en"]) return t["name:en"].trim();
  const latin = (t.name || "").replace(/[ሀ-፿][ሀ-፿\s.]*/g, "|").split(/\s*[|/]\s*/).map((x) => x.trim()).filter(Boolean);
  return latin[0] || null;
}

function describe(f) {
  const t = f.tags;
  const tag = ["place", "amenity", "landuse", "leisure", "aeroway", "highway", "railway", "public_transport", "building", "shop", "tourism", "historic", "natural"]
    .filter((k) => t[k])
    .map((k) => `${k}=${t[k]}`)[0];
  return `OSM ${f.osmType} ${f.osmId}${tag ? ` (${tag})` : ""} "${t.name || t["name:en"] || ""}"${f.viaNominatim ? " found through Nominatim" : ""}`;
}

const round5 = (v) => (v === null || v === undefined ? null : Number(v.toFixed(5)));
const SUBCITY_NAME = Object.fromEntries(SUBCITIES.map((s) => [s.id, s.name]));

function main() {
  const input = loadInput();
  const { city, subcities, sliverCounts } = buildBoundaries(input);
  const loc = makeLocator(subcities);
  const features = osmFeatures();
  const lists = allCandidateLists(input, features);
  const outlines = attachOutlines(features, lists);
  const snapshot = overpassCached("named").response.osm3s.timestamp_osm_base;
  const checkedOn = snapshot.slice(0, 10);
  const conflicts = [];
  const records = [];
  const consumed = new Set();

  const boundaryCheck = (lat, lon, geometry) => {
    const at = loc.locate(lat, lon);
    const reasons = [];
    const other = subcities
      .filter((s) => s.id !== at)
      .map((s) => ({ id: s.id, m: distanceToEdgeM(lon, lat, s.geometry) }))
      .sort((a, b) => a.m - b.m)[0];
    const own = at ? distanceToEdgeM(lon, lat, subcities.find((s) => s.id === at).geometry) : Infinity;
    if (other && other.m < BOUNDARY_M) reasons.push(`${Math.round(other.m)} m from the ${SUBCITY_NAME[other.id]} line`);
    else if (own < BOUNDARY_M) reasons.push(`${Math.round(own)} m from the city boundary`);
    if (geometry) {
      const sh = loc.shares(geometry);
      const other = Object.entries(sh).filter(([k, v]) => k !== at && v > 0.2);
      if (other.length)
        reasons.push(`its OSM outline lies ${other.map(([k, v]) => `${Math.round(v * 100)}% in ${SUBCITY_NAME[k] ?? "no sub-city"}`).join(", ")}`);
    }
    return reasons;
  };

  // input places
  const places = inputPlaces(input);
  places.forEach((p, i) => {
    const cands = lists[i];
    const r = resolve({ name: p.name, homes: p.inputSubcities, cands }, loc.locate);
    const expected = r.expected;
    const rec = {
      name: p.name,
      aliases: [...p.aliases],
      inputSubcities: p.inputSubcities,
      inputEntries: p.inputEntries,
      sensitive: p.sensitive,
      expected,
      rep: null,
      status: "unverified",
      subcityId: p.inputSubcities[0],
      lat: null,
      lon: null,
      geometry: null,
      notes: [],
      sources: [INPUT_SOURCE],
    };
    if (p.inputSubcities.length > 1) rec.notes.push(`The input lists it under ${p.inputSubcities.map((s) => SUBCITY_NAME[s]).join(" and ")}.`);
    const others = (exclude) =>
      (r.all || [])
        .filter((g) => g !== exclude && g.best.status === "verified")
        .map((g) => `${describe(g.best.f)} in ${SUBCITY_NAME[g.best.subcity] ?? "no sub-city"}`);

    if (r.outcome === "picked") {
      const best = r.group.best;
      const f = best.f;
      rec.rep = f;
      rec.lat = f.lat;
      rec.lon = f.lon;
      rec.geometry = f.geometry && !f.tags.highway ? f.geometry : null;
      rec.status = best.status;
      rec.evidence = best.status;
      rec.fuzzy = best.fuzzy;
      rec.sources = [{ name: "OpenStreetMap", url: OSM_URL(f.osmType, f.osmId) }, INPUT_SOURCE];
      if (f.viaNominatim) rec.sources.splice(1, 0, { name: "Nominatim search", url: "https://nominatim.openstreetmap.org/ui/search.html" });
      rec.notes.unshift(
        `${best.status === "verified" ? "Matched" : "Stands in for the area"}: ${describe(f)}.` +
          (best.fuzzy ? ` OSM spells it "${displayName(f)}".` : "") +
          (f.lowPrecision ? " The OSM point sits on a one arc minute grid (imported, about 1.8 km precision)." : ""),
      );
      const elsewhere = others(r.group);
      if (elsewhere.length) rec.notes.push(`Other OSM features with this name: ${elsewhere.slice(0, 4).join("; ")}.`);
      const at = loc.locate(f.lat, f.lon);
      if (!at) {
        rec.status = "outside_city";
        rec.subcityId = null;
        conflicts.push({ kind: "outside_city", name: p.name, inputSubcities: p.inputSubcities, details: `${describe(f)} lies outside the city boundary.` });
      } else {
        rec.subcityId = at;
        if (!p.inputSubcities.includes(at)) {
          rec.notes.push(`Reassigned: the input lists it under ${p.inputSubcities.map((s) => SUBCITY_NAME[s]).join(" and ")}, but the point falls in ${SUBCITY_NAME[at]}.`);
          conflicts.push({
            kind: "subcity_reassigned",
            name: p.name,
            inputSubcities: p.inputSubcities,
            assignedSubcity: at,
            details: `${describe(f)} at ${round5(f.lat)}, ${round5(f.lon)} falls in ${SUBCITY_NAME[at]}.`,
          });
        } else if (p.inputSubcities.length > 1) {
          conflicts.push({
            kind: "listed_twice_settled",
            name: p.name,
            inputSubcities: p.inputSubcities,
            assignedSubcity: at,
            details: `${describe(f)} falls in ${SUBCITY_NAME[at]}.`,
          });
        }
        const reasons = boundaryCheck(f.lat, f.lon, rec.geometry);
        if (reasons.length) {
          rec.status = "boundary_conflict";
          rec.notes.push(`Boundary conflict: ${reasons.join("; ")}.`);
          conflicts.push({ kind: "boundary_conflict", name: p.name, inputSubcities: p.inputSubcities, assignedSubcity: at, details: reasons.join("; ") });
        }
      }
      for (const g of r.split || []) {
        const far = distanceM(g.best.f.lat, g.best.f.lon, f.lat, f.lon);
        const homeEdge = Math.min(
          ...p.inputSubcities.map((id) => distanceToEdgeM(g.best.f.lon, g.best.f.lat, subcities.find((s) => s.id === id).geometry)),
        );
        const samePlace = far <= 3000 || homeEdge <= 1000;
        if (samePlace) consumed.add(g.best.f.key);
        rec.notes.push(
          `Evidence split: ${describe(g.best.f)} maps the name ${Math.round(far)} m away in ${SUBCITY_NAME[g.best.subcity] ?? "no sub-city"}${samePlace ? `, ${Math.round(homeEdge)} m from ${SUBCITY_NAME[p.inputSubcities[0]]}` : ""}; kept in the input's sub-city because OSM also has the name here${samePlace ? "" : ", and the other one is treated as a different place"}.`,
        );
        conflicts.push({
          kind: "evidence_split",
          name: p.name,
          inputSubcities: p.inputSubcities,
          assignedSubcity: rec.subcityId,
          details: `Kept at ${describe(f)}; ${describe(g.best.f)} at ${round5(g.best.f.lat)}, ${round5(g.best.f.lon)} lies in ${SUBCITY_NAME[g.best.subcity] ?? "no sub-city"}, ${Math.round(far)} m away.`,
        });
      }
    } else if (r.outcome === "ambiguous") {
      rec.status = "ambiguous";
      const subs = [...new Set(r.groups.map((g) => g.best.subcity))];
      if (subs.length === 1 && subs[0]) rec.subcityId = subs[0];
      const list = r.groups.map((g) => ({
        osm: OSM_URL(g.best.f.osmType, g.best.f.osmId),
        name: g.best.f.tags.name || null,
        lat: round5(g.best.f.lat),
        lon: round5(g.best.f.lon),
        subcity: g.best.subcity,
      }));
      rec.notes.push(`Ambiguous: ${r.groups.length} equally good OSM matches more than 1.5 km apart (${list.map((c) => `${c.name} in ${SUBCITY_NAME[c.subcity] ?? "no sub-city"}`).join("; ")}).`);
      rec.sources = [...list.map((c) => ({ name: "OpenStreetMap", url: c.osm })), INPUT_SOURCE];
      conflicts.push({ kind: "ambiguous", name: p.name, inputSubcities: p.inputSubcities, candidates: list });
    } else if (r.outcome === "away-weak") {
      const g = r.all[0];
      rec.notes.push(
        `Unverified: the only OSM evidence is ${describe(g.best.f)} in ${SUBCITY_NAME[g.best.subcity] ?? "no sub-city"}, outside the sub-city the input gives, and it does not map the place itself.`,
      );
      conflicts.push({
        kind: "weak_evidence_elsewhere",
        name: p.name,
        inputSubcities: p.inputSubcities,
        details: `${describe(g.best.f)} at ${round5(g.best.f.lat)}, ${round5(g.best.f.lon)} (${SUBCITY_NAME[g.best.subcity] ?? "outside"}).`,
      });
    } else {
      rec.notes.push("Unverified: no OSM feature or Nominatim result carries this name.");
    }
    records.push(rec);
  });

  // one record per OSM feature: input names that resolve to the same place merge
  const merged = [];
  const byRep = new Map();
  for (const r of records) {
    if (!r.rep || ["transit", "road"].includes(r.rep.cls)) continue;
    const k = r.rep.key;
    if (!byRep.has(k)) byRep.set(k, []);
    byRep.get(k).push(r);
  }
  for (const group of byRep.values()) {
    if (group.length < 2) continue;
    group.sort((a, b) => b.name.length - a.name.length);
    const [keep, ...rest] = group;
    for (const r of rest) {
      keep.aliases.push(r.name, ...r.aliases);
      keep.inputEntries.push(...r.inputEntries);
      keep.notes.push(`Merged with "${r.name}", which the input lists separately but which names the same OSM feature.`);
      records.splice(records.indexOf(r), 1);
      merged.push({ kept: keep.name, merged: r.name, osm: OSM_URL(keep.rep.osmType, keep.rep.osmId) });
      conflicts.push({ kind: "duplicate_merged", name: keep.name, details: `"${r.name}" names the same OSM feature (${describe(keep.rep)}).` });
    }
  }

  // outside towns
  input.outside.forEach((o, i) => {
    const cands = lists[places.length + i].filter((c) => ["town", "place"].includes(c.f.cls));
    cands.sort((a, b) => (a.f.cls === "town" ? 0 : 1) - (b.f.cls === "town" ? 0 : 1) || a.f.lowPrecision - b.f.lowPrecision || a.fuzzy - b.fuzzy);
    const c = cands.find((x) => !x.fuzzy);
    const rec = {
      name: o.name,
      aliases: [],
      inputSubcities: [],
      inputEntries: [`${o.name} (${o.group})`],
      expected: "neighborhood",
      rep: null,
      status: "outside_city",
      subcityId: null,
      lat: null,
      lon: null,
      geometry: null,
      notes: [`Town outside Addis Ababa (${o.group}), listed by the input so it is never offered as an Addis neighbourhood.`],
      sources: [INPUT_SOURCE],
      outsideTown: true,
    };
    if (c) {
      const at = loc.locate(c.f.lat, c.f.lon);
      rec.rep = c.f;
      rec.sources = [{ name: "OpenStreetMap", url: OSM_URL(c.f.osmType, c.f.osmId) }, INPUT_SOURCE];
      if (at) {
        rec.notes.push(`Conflict: ${describe(c.f)} falls inside ${SUBCITY_NAME[at]}; kept as outside the city because the input names the Oromia town, and left without coordinates.`);
        conflicts.push({ kind: "outside_town_inside_polygon", name: o.name, assignedSubcity: at, details: `${describe(c.f)} at ${round5(c.f.lat)}, ${round5(c.f.lon)}.` });
      } else {
        rec.lat = c.f.lat;
        rec.lon = c.f.lon;
        rec.notes.push(`Located: ${describe(c.f)}${c.f.lowPrecision ? " (imported point, about 1.8 km precision)" : ""}.`);
      }
    } else rec.notes.push("No OSM town or village of this name in the search box around the city.");
    conflicts.push({ kind: "outside_city", name: o.name, details: rec.lat ? "Located outside the city boundary." : "Not located; outside per the input." });
    records.push(rec);
  });

  // newly discovered: OSM places inside the city that no input name reached
  // records already holds the outside towns, so their OSM features are taken too
  const used = new Set([...consumed, ...records.filter((r) => r.rep).map((r) => r.rep.key)]);
  const skip = /office|administration|stream|bete kristiyan|^district|wereda|toll plaza|^sub ?city|shet'/i;
  const discovered = [];
  for (const f of features) {
    if (!f.tags.place || f.lowPrecision || f.subcityLabel || used.has(f.key)) continue;
    if (!["suburb", "neighbourhood", "quarter", "locality", "village", "hamlet", "square"].includes(f.tags.place)) continue;
    const name = displayName(f);
    if (!name || skip.test(name)) continue;
    const at = loc.locate(f.lat, f.lon);
    if (!at) continue;
    const k = looseKey(name);
    const same = records.find(
      (r) => [r.name, ...r.aliases].some((n) => looseKey(n) === k) && (r.lat === null || distanceM(r.lat, r.lon, f.lat, f.lon) < 1500),
    );
    if (same) continue;
    if (discovered.some((d) => looseKey(d.name) === k && distanceM(d.lat, d.lon, f.lat, f.lon) < 1500)) continue;
    const rec = {
      name,
      aliases: [],
      inputSubcities: [],
      inputEntries: [],
      expected: f.tags.place === "square" ? "square" : "neighborhood",
      rep: f,
      status: "verified",
      subcityId: at,
      lat: f.lat,
      lon: f.lon,
      geometry: f.geometry,
      notes: [`Newly discovered: not in the input; ${describe(f)}.`],
      sources: [{ name: "OpenStreetMap", url: OSM_URL(f.osmType, f.osmId) }],
      discovered: true,
    };
    const twin = f.nameAm && records.find((r) => r.rep && r.rep.nameAm === f.nameAm && r.lat !== null);
    if (twin)
      rec.notes.push(`OSM gives it the same Amharic name as "${twin.name}", ${Math.round(distanceM(twin.lat, twin.lon, f.lat, f.lon))} m away; kept apart since the points differ.`);
    const reasons = boundaryCheck(f.lat, f.lon, f.geometry);
    if (reasons.length) {
      rec.status = "boundary_conflict";
      rec.notes.push(`Boundary conflict: ${reasons.join("; ")}.`);
      conflicts.push({ kind: "boundary_conflict", name, assignedSubcity: at, details: reasons.join("; ") });
    }
    discovered.push(rec);
  }
  records.push(...discovered);

  // hierarchy
  const inCity = records.filter((r) => r.status !== "outside_city");
  const words = (s) => s.toLowerCase().split(/\s+/);
  const isPrefix = (p, c) => {
    const a = words(p);
    const b = words(c);
    return a.length < b.length && a.every((w, i) => w === b[i]);
  };
  const contains = (p, c) => {
    const a = words(p);
    const b = words(c);
    if (a.length >= b.length) return false;
    for (let i = 1; i + a.length <= b.length; i++) if (a.every((w, k) => w === b[i + k])) return true;
    return false;
  };
  for (const r of inCity) {
    r.parent = null;
    const user = USER_PARENTS[r.name] || Object.entries(USER_PARENTS).find(([child]) => r.aliases.includes(child))?.[1];
    const pool = inCity.filter((p) => p !== r && p.subcityId === r.subcityId);
    if (user) {
      const p = pool.find((x) => x.name === user);
      if (p) {
        r.parent = p;
        r.parentWhy = "user";
      } else r.notes.push(`The user places it under ${user}, which ends up in another sub-city, so it stays top level.`);
    }
    if (!r.parent) {
      const pre = pool.filter((p) => isPrefix(p.name, r.name)).sort((a, b) => b.name.length - a.name.length)[0];
      if (pre) {
        r.parent = pre;
        r.parentWhy = "prefix";
      }
    }
    if (!r.parent && r.lat !== null) {
      const near = pool
        .filter((p) => p.lat !== null && contains(p.name, r.name) && distanceM(p.lat, p.lon, r.lat, r.lon) <= 1500)
        .sort((a, b) => distanceM(a.lat, a.lon, r.lat, r.lon) - distanceM(b.lat, b.lon, r.lat, r.lon))[0];
      if (near) {
        r.parent = near;
        r.parentWhy = "near";
        r.notes.push(`Parent inferred: the name contains "${near.name}" and the two points are ${Math.round(distanceM(near.lat, near.lon, r.lat, r.lon))} m apart.`);
      }
    }
    // Prefix children found elsewhere in the city are noted, not parented.
    if (!r.parent) {
      const across = inCity.find((p) => p !== r && p.subcityId !== r.subcityId && isPrefix(p.name, r.name));
      if (across) r.notes.push(`Its name starts with "${across.name}", which is in ${SUBCITY_NAME[across.subcityId]}, so no parent across the sub-city line.`);
    }
  }
  for (const r of inCity) {
    const seen = new Set();
    while (r.parent && r.parent.parent && !seen.has(r.parent)) {
      seen.add(r.parent);
      r.parent = r.parent.parent;
    }
  }

  // types, names, ids
  for (const r of records) {
    const f = r.rep;
    let type = r.expected;
    // what the evidence is decides the type when it maps the place itself
    if (f && !r.discovered && r.evidence === "verified") {
      if (f.cls === "place") type = ["square", "landmark", "condominium"].includes(type) ? type : "neighborhood";
      else if (f.cls === "church") type = "church";
      else if (f.cls === "square") type = "square";
      else if (["condominium", "residential"].includes(f.cls)) type = type === "condominium" ? "condominium" : "neighborhood";
      else if (["road", "transit", "landmark"].includes(f.cls)) type = type === "condominium" || type === "square" ? type : "landmark";
    }
    if (r.outsideTown) type = "neighborhood";
    if (r.parent && type === "neighborhood") type = "locality";
    r.type = type;
    const strong = f && !r.outsideTown && (f.cls === "place" || ((r.discovered || r.evidence === "verified") && !["transit", "road"].includes(f.cls)));
    // two church names in OSM end in "founded in year X" (በ... ዓ.ም ተመሠረተ)
    const am = f?.nameAm?.replace(/\s+በ[\u1369-\u137C\d]+\s*ዓ\.?ም\.?\s*ተመሠረተ$/, "") ?? null;
    r.nameAm = strong || (r.outsideTown && f) ? am : null;
    if (strong) {
      for (const k of ["name:en", "name", "alt_name", "old_name", "official_name"]) {
        const v = f.tags[k];
        if (!v) continue;
        for (const part of v.replace(/[ሀ-፿][ሀ-፿\s.]*/g, "|").split(/\s*[|/;]\s*/)) {
          const n = part.trim();
          const fresh = looseKey(n) !== looseKey(r.name) && !r.aliases.some((a) => strictKey(a) === strictKey(n));
          if (n && fresh && !/[()]/.test(n) && n.length < 40) r.aliases.push(n);
        }
      }
    }
    r.aliases = [...new Set(r.aliases.filter((a) => a && strictKey(a) !== strictKey(r.name) && strictKey(a).length >= 2))];
  }
  const subIds = new Set(SUBCITIES.map((s) => s.id));
  const taken = new Set();
  for (const r of [...records].sort((a, b) => (a.discovered ? 1 : 0) - (b.discovered ? 1 : 0))) {
    let id = slug(r.name);
    if (subIds.has(id)) id = `${id}-area`;
    if (taken.has(id)) id = `${id}-${r.subcityId ?? "outside"}`;
    let n = 2;
    while (taken.has(id)) id = `${slug(r.name)}-${n++}`;
    taken.add(id);
    r.id = id;
  }

  // records out
  const out = records
    .map((r) => ({
      id: r.id,
      name: r.name,
      nameAm: r.nameAm ?? null,
      aliases: r.aliases,
      cityId: "addis-ababa",
      subcityId: r.status === "outside_city" ? null : r.subcityId,
      parentLocationId: r.parent ? r.parent.id : null,
      woreda: null,
      latitude: r.lat === null ? null : round5(r.lat),
      longitude: r.lon === null ? null : round5(r.lon),
      geometry: r.lat === null ? null : r.geometry ? "polygon" : "point",
      locationType: r.type,
      verificationStatus: r.status,
      sources: r.sources,
      verifiedAt: checkedOn,
      notes: r.notes.join(" "),
    }))
    .sort((a, b) => (a.subcityId ?? "~").localeCompare(b.subcityId ?? "~") || a.name.localeCompare(b.name));
  const geomById = new Map(records.map((r) => [r.id, r.geometry]));

  writeJson(join(ROOT, "data/locations/addis_ababa_locations.json"), out);
  writeJson(join(ROOT, "data/locations/unverified_locations.json"), out.filter((r) => r.verificationStatus === "unverified"));
  const idOf = (name) => records.find((r) => r.name === name)?.id ?? null;
  writeJson(
    join(ROOT, "data/locations/location_conflicts.json"),
    conflicts.map((c) => ({ id: idOf(c.name) ?? idOf(c.name.split(" ")[0]), ...c })),
  );

  // GeoJSON
  const fc = (features) => ({ type: "FeatureCollection", features });
  writeJson(
    join(ROOT, "data/geo/addis_ababa_boundary.geojson"),
    fc([{ type: "Feature", properties: { id: "addis-ababa", name: "Addis Ababa", nameAm: "አዲስ አበባ", osmId: OSM_CITY_RELATION, source: `OpenStreetMap relation ${OSM_CITY_RELATION}` }, geometry: city }]),
    false,
  );
  writeJson(
    join(ROOT, "data/geo/addis_ababa_subcities.geojson"),
    fc(subcities.map((s) => ({ type: "Feature", properties: { id: s.id, name: s.name, nameAm: s.nameAm, osmId: s.osmId ?? null, source: s.source }, geometry: s.geometry }))),
    false,
  );
  const pointFeature = (r) => ({
    type: "Feature",
    properties: {
      id: r.id,
      name: r.name,
      nameAm: r.nameAm,
      aliases: r.aliases,
      subcityId: r.subcityId,
      parentLocationId: r.parentLocationId,
      locationType: r.locationType,
      verificationStatus: r.verificationStatus,
      sources: r.sources,
      notes: r.notes,
    },
    geometry: r.geometry === "polygon" ? geomById.get(r.id) : { type: "Point", coordinates: [r.longitude, r.latitude] },
  });
  const located = out.filter((r) => r.latitude !== null);
  writeJson(join(ROOT, "data/geo/addis_ababa_neighborhoods.geojson"), fc(located.filter((r) => r.locationType === "neighborhood").map(pointFeature)), false);
  writeJson(join(ROOT, "data/geo/addis_ababa_localities.geojson"), fc(located.filter((r) => r.locationType !== "neighborhood").map(pointFeature)), false);

  // app copy
  const app = {
    subCities: [...subcities]
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((s) => {
        const p = labelPoint(s.geometry);
        return { id: s.id, name: s.name, nameAm: s.nameAm, aliases: s.aliases, lat: round5(p.lat), lng: round5(p.lon) };
      }),
    areas: out
      .filter((r) => r.verificationStatus !== "outside_city")
      .map((r) => ({
        id: r.id,
        name: r.name,
        nameAm: r.nameAm,
        aliases: r.aliases,
        subCity: r.subcityId,
        parent: r.parentLocationId,
        type: r.locationType,
        lat: r.latitude,
        lng: r.longitude,
        status: r.verificationStatus,
      }))
      .sort((a, b) => {
        const ka = `${a.subCity}\u0000${a.name.toLowerCase()}`;
        const kb = `${b.subCity}\u0000${b.name.toLowerCase()}`;
        return ka < kb ? -1 : ka > kb ? 1 : 0;
      }),
  };
  writeJson(join(ROOT, "lib/locations/addis-ababa.json"), app);
  writeJson(
    join(ROOT, "lib/locations/subcities.geo.json"),
    fc(subcities.map((s) => ({ type: "Feature", properties: { id: s.id }, geometry: simplifyGeometry(s.geometry, 0.0004, 5) }))),
    false,
  );

  // review map: only the block between the DATA markers is rewritten
  const mapPath = join(ROOT, "docs/location-map-preview.html");
  const html = readFileSync(mapPath, "utf8");
  const data = {
    osmSnapshot: snapshot,
    city: readJson(join(ROOT, "data/geo/addis_ababa_boundary.geojson")),
    subcities: readJson(join(ROOT, "data/geo/addis_ababa_subcities.geojson")),
    neighborhoods: readJson(join(ROOT, "data/geo/addis_ababa_neighborhoods.geojson")),
    localities: readJson(join(ROOT, "data/geo/addis_ababa_localities.geojson")),
    records: out,
    app: { subCities: app.subCities },
  };
  const block = `/*DATA*/const DATA = ${JSON.stringify(data).replace(/<\//g, "<\\/")};/*END DATA*/`;
  if (!/\/\*DATA\*\/[\s\S]*?\/\*END DATA\*\//.test(html)) throw new Error("docs/location-map-preview.html lost its DATA markers");
  writeFileSync(mapPath, html.replace(/\/\*DATA\*\/[\s\S]*?\/\*END DATA\*\//, () => block));

  writeFileSync(join(ROOT, "docs/location_verification_report.md"), report({ out, app, conflicts, merged, subcities, snapshot, inputCount: places.length, outsideCount: input.outside.length }));

  // summary
  const counts = {};
  for (const r of out) counts[r.verificationStatus] = (counts[r.verificationStatus] || 0) + 1;
  const summary = {
    osmSnapshot: snapshot,
    records: out.length,
    counts,
    areas: app.areas.length,
    areasWithCoordinates: app.areas.filter((a) => a.lat !== null).length,
    discovered: discovered.length,
    merged,
    outlinesAttached: outlines,
    edgePiecesMovedToLemiKura: sliverCounts,
    subcityAreasKm2: Object.fromEntries(subcities.map((s) => [s.id, Number(areaKm2(s.geometry).toFixed(2))])),
  };
  writeJson(join(ROOT, "data/geo/.cache/build-summary.json"), summary);
  console.log(JSON.stringify({ ...summary, merged: merged.length }, null, 1));

  const v = validateOutputs();
  if (v.errors.length) {
    console.error(v.errors.join("\n"));
    process.exit(1);
  }
  console.log(`validation ok, coverage ${JSON.stringify(v.coverage)}`);
}

const STATUS_ORDER = ["verified", "approximate", "boundary_conflict", "ambiguous", "unverified", "outside_city"];

function report({ out, app, conflicts, merged, subcities, snapshot, inputCount, outsideCount }) {
  const name = (id) => SUBCITY_NAME[id] ?? id;
  const count = (list, s) => list.filter((r) => r.verificationStatus === s).length;
  const byKind = (k) => conflicts.filter((c) => c.kind === k);
  const rec = (n) => out.find((r) => r.name === n);
  const lines = [];
  const p = (s = "") => lines.push(s);
  p("# Location verification report");
  p();
  p(`Generated by \`node scripts/geo/build_location_dataset.mjs\` from the cached sources (OSM data of ${snapshot}). Do not edit by hand; rerun the build.`);
  p();
  p(`The input had ${inputCount} distinct in-city names (after folding the names it lists twice and the spellings it gives in brackets) and ${outsideCount} towns outside the city. The dataset holds ${out.length} records: ${out.length - outsideCount - out.filter((r) => r.notes.startsWith("Newly discovered")).length} from the in-city input after merges, ${out.filter((r) => r.notes.startsWith("Newly discovered")).length} newly discovered in OSM, and the ${outsideCount} outside towns.`);
  p();
  p("## Totals per status");
  p();
  p("| Status | Records | In the app file |");
  p("|---|---:|---:|");
  for (const s of STATUS_ORDER) p(`| ${s} | ${count(out, s)} | ${app.areas.filter((a) => a.status === s).length} |`);
  p(`| total | ${out.length} | ${app.areas.length} |`);
  p();
  p(`${app.areas.filter((a) => a.lat !== null).length} of the ${app.areas.length} app areas have coordinates. Ambiguous and unverified records keep null coordinates by design.`);
  p();
  p("| Sub-city | Area km² | Records | Verified | Approximate | Boundary conflict | Ambiguous | Unverified |");
  p("|---|---:|---:|---:|---:|---:|---:|---:|");
  for (const s of [...subcities].sort((a, b) => a.name.localeCompare(b.name))) {
    const list = out.filter((r) => r.subcityId === s.id);
    p(`| ${s.name} | ${areaKm2(s.geometry).toFixed(1)} | ${list.length} | ${count(list, "verified")} | ${count(list, "approximate")} | ${count(list, "boundary_conflict")} | ${count(list, "ambiguous")} | ${count(list, "unverified")} |`);
  }
  p();
  p("## Sub-city boundaries");
  p();
  p("OSM maps ten sub-cities (admin_level 6 inside relation 1707699) and has no Lemi Kura; its Bole and Yeka still cover the area Lemi Kura took in 2020. The SSGI layer on HDX (2024) also has only ten, so it was not used for assignment. HDX COD-AB has all eleven, but its central lines drift from both OSM and SSGI (Addis Ketema is 21.3 km² there against 7.4 km² in OSM).");
  p();
  const cc = crossCheck();
  if (cc) {
    p("Overlap of the shipped polygons with the two official layers (intersection over union; SSGI predates Lemi Kura, so its Bole and Yeka are the old ones):");
    p();
    p("| Sub-city | SSGI 2024 | COD-AB |");
    p("|---|---:|---:|");
    for (const c of cc) p(`| ${name(c.id)} | ${c.ssgi ?? "not in layer"} | ${c.cod} |`);
  }
  p();
  p("So eight sub-cities are their OSM relations unchanged. Lemi Kura is the COD-AB polygon (ET140111) clipped to OSM Bole plus Yeka, and Bole and Yeka are their OSM polygons minus it. The clip is computed (Greiner-Hormann, scripts/geo/geo-lib.mjs), never drawn. The strips the cut leaves between COD-AB's Lemi Kura edge and OSM's city line go to Lemi Kura, so the eleven polygons cover the OSM city with no gap and no overlap (checked on a 260 by 260 grid by validate_locations.mjs).");
  p();
  p("## Incorrect sub-city assignments in the input");
  p();
  p("Names the input files under a sub-city where OSM has no trace of them, while a feature mapping the place itself lies in another:");
  p();
  for (const c of byKind("subcity_reassigned")) p(`- **${c.name}**: input ${c.inputSubcities.map(name).join(" and ")}, now ${name(c.assignedSubcity)}. ${c.details}${rec(c.name)?.verificationStatus === "boundary_conflict" ? " Also flagged as a boundary conflict." : ""}`);
  p();
  p("Names the input lists under two sub-cities, settled by where the evidence falls:");
  p();
  for (const c of byKind("listed_twice_settled")) p(`- **${c.name}**: ${c.inputSubcities.map(name).join(" or ")}; ${name(c.assignedSubcity)}. ${c.details}`);
  const twiceOpen = out.filter((r) => r.notes.includes("The input lists it under") && !byKind("listed_twice_settled").some((c) => c.name === r.name));
  if (twiceOpen.length) p(`- Not settled (no usable evidence): ${twiceOpen.map((r) => `${r.name} (kept under ${name(r.subcityId)})`).join(", ")}.`);
  p();
  p("Evidence split: OSM has the name in the input's sub-city and also a place node elsewhere. The record stays where the input put it:");
  p();
  for (const c of byKind("evidence_split")) p(`- **${c.name}**: ${c.details}`);
  p();
  p("Only weak evidence, and outside the input's sub-city, so these stay unverified rather than move:");
  p();
  for (const c of byKind("weak_evidence_elsewhere")) p(`- **${c.name}** (${c.inputSubcities.map(name).join(", ")}): ${c.details}`);
  p();
  p("## Ambiguous");
  p();
  for (const c of byKind("ambiguous")) p(`- **${c.name}** (input ${c.inputSubcities.map(name).join(", ")}): ${c.candidates.map((x) => `${x.name} at ${x.lat}, ${x.lon} in ${name(x.subcity) ?? "no sub-city"}`).join("; ")}.`);
  p();
  p("## Duplicates and aliases merged");
  p();
  p("- Spellings the input gives for one place: Hayahulet with 22 and 22 Mazoria, Haya Arat with 24 and 24 Mazoria, Kara Alo with Kotebe Kara Alo, and the names in brackets (Piazza, 4 Kilo, 5 Kilo, 6 Kilo).");
  p(`- Names listed under two sub-cities became one record each: ${out.filter((r) => r.notes.includes("The input lists it under")).map((r) => r.name).join(", ")}.`);
  for (const m of merged) p(`- ${m.merged} merged into ${m.kept}: both name ${m.osm}.`);
  p();
  p("## Newly discovered");
  p();
  p("OSM places (place=suburb, neighbourhood, quarter, locality, village, hamlet or square, not an imported grid point) inside the city that no input name reached:");
  p();
  const disc = out.filter((r) => r.notes.startsWith("Newly discovered"));
  for (const s of [...subcities].sort((a, b) => a.name.localeCompare(b.name))) {
    const list = disc.filter((r) => r.subcityId === s.id);
    if (list.length) p(`- ${s.name}: ${list.map((r) => r.name + (r.nameAm ? ` (${r.nameAm})` : "")).join(", ")}`);
  }
  p();
  p("## Outside the city");
  p();
  for (const r of out.filter((x) => x.verificationStatus === "outside_city")) p(`- **${r.name}**: ${r.latitude === null ? "not located" : `${r.latitude}, ${r.longitude}`}. ${r.notes.replace(/^Town outside[^.]*\.\s*/, "")}`);
  p();
  p("## Boundary conflicts");
  p();
  p(`${byKind("boundary_conflict").length} records lie within ${BOUNDARY_M} m of a sub-city line, or have an OSM outline with more than a fifth of its area in another sub-city. Many of these places are named after the junction or road that forms the line, so either side is defensible:`);
  p();
  p(byKind("boundary_conflict").map((c) => `${c.name} (${name(c.assignedSubcity)}, ${c.details})`).join("; ") + ".");
  p();
  p("## Remaining limitations");
  p();
  p("- Lemi Kura's line comes from COD-AB, whose central sub-cities are visibly less precise than OSM's; expect its edges to be off by up to a few hundred metres. When OSM maps Lemi Kura, swap it in (SUBCITIES in scripts/geo/match-lib.mjs) and rebuild.");
  p("- Points stand for areas. Most OSM neighbourhood nodes are label points placed by hand, so a place near a line can sit on either side of it in reality whatever the point says. The boundary_conflict status marks the ones within 150 m.");
  p("- Approximate records rest on something that only carries the name: a bus or light rail stop, a fuel station or shop named \"X (Place)\", a church for an area named after it. Their sub-city is reliable; their exact point is not.");
  p("- Points on a one arc minute grid (GeoNames style imports, about 1.8 km precision) never verify a place and never move one to another sub-city.");
  p("- Woreda numbers are null throughout. The SSGI woreda layer predates Lemi Kura (Bole and Yeka still hold the woredas that moved), so its numbers would be wrong for part of the city, and no other open source gives current woredas.");
  p("- Amharic names come from OSM name:am, or from the Ge'ez script part of the OSM name tag when name:am is absent (common in Addis Ababa, where name holds the Amharic). A trailing አካባቢ (\"area\") is dropped, and so is a church's founding year. Approximate stand-ins get no Amharic name, since the stand-in's name is not the place's.");
  p("- Matching is by name. A one letter difference (two for long names) is accepted only inside the sub-city the input gives, and the spellings in SPELLINGS (scripts/geo/match-lib.mjs) were each checked by hand.");
  p("- OSM changes daily. The cache under data/geo/.cache pins the snapshot above; delete it and rerun extract_locations.mjs to refresh.");
  p();
  return lines.join("\n");
}

main();
