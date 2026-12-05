# Location data sources

What feeds data/locations, data/geo and lib/locations, under which licence, and how to rebuild them.

## Rebuilding

```sh
node scripts/geo/extract_locations.mjs          # fetches whatever is missing from data/geo/.cache
node scripts/geo/build_location_dataset.mjs     # rebuilds every output from the cache, offline
node scripts/geo/validate_locations.mjs         # rechecks the outputs, prints overlap with SSGI and COD-AB
```

The cache (data/geo/.cache, gitignored) holds every HTTP answer, keyed by its request, so a rerun of extract only asks for what is missing and the build never touches the network. `extract_locations.mjs --offline` reports what the cache lacks without fetching. The build also refreshes the inlined data in docs/location-map-preview.html and rewrites docs/location_verification_report.md. No npm dependency is used: the zip, shapefile, polygon clipping and point in polygon code is in scripts/geo/geo-lib.mjs.

## Sources

| Source | Used for | Licence | Fetched |
|---|---|---|---|
| OpenStreetMap through the Overpass API (overpass-api.de; overpass.private.coffee and overpass.kumi.systems as fallbacks) | City boundary (relation 1707699), eight sub-city boundaries and the Bole and Yeka base (admin_level 6 relations), every place, landmark, church, square, condominium and stop matched by name, and the outlines of matched areas | ODbL 1.0 | Four queries, snapshot 2026-12-05T02:13:16Z |
| Nominatim (nominatim.openstreetmap.org) | A search for each input name with no exact OSM name match, bounded to the city (viewbox 38.63,9.10 to 38.92,8.82), and for the towns outside it (38.40,9.35 to 39.10,8.60) | ODbL 1.0 (OSM data) | About 75 searches at one per second, user agent KuasMedaLocationResearch/1.0 |
| HDX COD-AB Ethiopia, cod-ab-eth (CSA and BoFED, v04, valid 2025-01-01) | The Lemi Kura polygon (pcode ET140111), clipped to OSM; COD-AB sub-city names as aliases | CC BY-IGO 3.0 | eth_admin_boundaries.geojson.zip |
| HDX, Ethiopia: Addis Ababa subcities and woredas (SSGI, 2024, shared by 3iS) | Cross check only: it confirms OSM's central lines, but it has ten sub-cities and pre-2020 woredas, so it assigns nothing | CC0 | Both shapefile archives |
| The user's dataset of 2026-12-05 (data/locations/input/user_dataset_2026-12-05.md) | The names to verify, their claimed sub-cities, aliases in brackets, the stated hierarchy and the outside towns | Project data | |

## Attribution

Anything that shows these locations or boundaries must credit **© OpenStreetMap contributors** (ODbL, https://www.openstreetmap.org/copyright). The dataset is a derived database under the ODbL: if it is published as a database, it has to be offered under the ODbL too. Displaying it in the app as a produced work only needs the attribution. Lemi Kura's line additionally credits **OCHA / HDX COD-AB Ethiopia (CC BY-IGO)**.

## What was not used, and why

- **OSM has no Lemi Kura** (searched by name inside and around the city on 2026-12-05) and still maps Bole and Yeka as they were before 2020.
- **SSGI sub-cities and woredas**: ten sub-cities, so the rule against boundary data without Lemi Kura applies; its woreda numbers predate the 2020 split, so the `woreda` field stays null rather than carry numbers that are wrong for part of the city.
- **COD-AB for the central sub-cities**: its Addis Ketema, Lideta and Kolfe Keranio lines disagree with both OSM and SSGI (intersection over union with SSGI 0.41, 0.61 and 0.75, where OSM scores 0.73, 0.73 and 0.88), and the input's own placements agree with OSM more often: 84 of 87 checked names against 74 of 87 for COD-AB, on the eight sub-cities the 2020 split left alone (checked on 2026-12-05 with an early version of the matcher).
- **geoBoundaries ETH ADM3**: derived from the same COD-AB data.
- **Free text that only contains a name**: Nominatim's partial hits (a bank "Imperial Branch", "Varnero Real Estate") are not accepted; only a feature whose name equals the input name, after folding spelling variants, counts.

## Matching rules in short

Names are folded before comparison (case, spaces, hyphens, Kotebe and Kotebie, Mesalemia and Mesalemiya, Piassa and Piazza, Roman numerals, the Kilo numbers, church and saint words, Square and Adebabay and Roundabout, Menaheria spellings). Word order is ignored ("Upper Repi" equals "Repi upper"). A one letter difference counts only inside the sub-city the input gives, never when digits differ. A feature whose name only contains the input name, such as "Effoi Pizza (Bole Atlas)", is a stand-in at most; a shop, bank or fuel station merely called the name is ignored. scripts/geo/match-lib.mjs holds the rules, the hand checked SPELLINGS table, the MERGES the input implies and the parents the user stated.
