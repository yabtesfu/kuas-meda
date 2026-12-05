import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import {
  ADDIS_VIEWBOX,
  CACHE,
  HDX_ZIP_URL,
  OVERPASS,
  OVERPASS_QUERIES,
  REGION_VIEWBOX,
  SSGI_ZIPS,
  USER_AGENT,
  cacheEntry,
  cachedFetch,
  nominatimUrl,
} from "./geo-lib.mjs";
import {
  candidatesFor,
  findCandidates,
  geometryIds,
  geometryQuery,
  inputPlaces,
  loadInput,
  nominatimQueries,
  osmFeatures,
} from "./match-lib.mjs";

const offline = process.argv.includes("--offline");

export async function overpass(name, opts = {}) {
  return cachedFetch({
    source: "overpass",
    label: name,
    url: OVERPASS,
    body: "data=" + encodeURIComponent(OVERPASS_QUERIES[name]),
    ...opts,
  });
}

export async function nominatim(q, viewbox, opts = {}) {
  return cachedFetch({ source: "nominatim", label: q, url: nominatimUrl(q, viewbox), ...opts });
}

export function nominatimCached(name, outside = false) {
  const q = outside ? name : `${name}, Addis Ababa`;
  return cacheEntry("nominatim", q, nominatimUrl(q, outside ? REGION_VIEWBOX : ADDIS_VIEWBOX))?.response ?? null;
}

// Every candidate list the build will look at, so both scripts ask for the same outlines.
export function allCandidateLists(input, features) {
  const lists = inputPlaces(input).map((p) => candidatesFor([p.name, ...p.aliases], features, (n) => nominatimCached(n)));
  for (const o of input.outside) lists.push(candidatesFor([o.name], features, (n) => nominatimCached(n, true)));
  return lists;
}

async function main() {
  mkdirSync(join(CACHE, "hdx"), { recursive: true });
  const zip = join(CACHE, "hdx/eth_admin_boundaries.geojson.zip");
  if (!existsSync(zip)) {
    if (offline) throw new Error("HDX archive missing from the cache");
    console.log("HDX: downloading COD-AB Ethiopia (about 24 MB)");
    const res = await fetch(HDX_ZIP_URL, { headers: { "User-Agent": USER_AGENT } });
    if (!res.ok) throw new Error(`HDX ${res.status}`);
    writeFileSync(zip, Buffer.from(await res.arrayBuffer()));
  }
  for (const [file, url] of Object.entries(SSGI_ZIPS)) {
    const path = join(CACHE, "ssgi", file);
    if (existsSync(path)) continue;
    if (offline) throw new Error(`SSGI ${file} missing from the cache`);
    console.log(`HDX: downloading SSGI ${file}`);
    const res = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
    if (!res.ok) throw new Error(`HDX ${res.status}`);
    mkdirSync(join(CACHE, "ssgi"), { recursive: true });
    writeFileSync(path, Buffer.from(await res.arrayBuffer()));
  }
  await cachedFetch({
    source: "hdx",
    label: "cod-ab-eth-metadata",
    url: "https://data.humdata.org/api/3/action/package_show?id=cod-ab-eth",
    offline,
  });

  for (const name of Object.keys(OVERPASS_QUERIES)) {
    console.log(`Overpass: ${name}`);
    const r = await overpass(name, { offline });
    console.log(`  ${r ? r.elements.length + " elements" : "not cached"}`);
  }

  const input = loadInput();
  const features = osmFeatures();
  const queries = nominatimQueries(input, (names) => findCandidates(names, features, { fuzzy: false }).length > 0);
  console.log(`Nominatim: ${queries.length} searches (1 per second, cached ones are free)`);
  let fetched = 0;
  for (const { q, region } of queries) {
    try {
      const r = await nominatim(q, region ? REGION_VIEWBOX : ADDIS_VIEWBOX, { offline });
      if (r) fetched++;
    } catch (err) {
      console.warn(`  ${q}: ${err.message}`);
    }
  }
  console.log(`  ${fetched} of ${queries.length} answered or cached`);

  const ids = geometryIds(allCandidateLists(input, features));
  console.log(`Overpass: outlines for ${ids.way.length} ways and ${ids.relation.length} relations`);
  const r = await cachedFetch({ source: "overpass", label: "geometries", url: OVERPASS, body: "data=" + encodeURIComponent(geometryQuery(ids)), offline });
  console.log(`  ${r ? r.elements.length + " elements" : "not cached"}`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
