import { test } from "node:test";
import assert from "node:assert/strict";
import { searchPlaces, nearestAreas, subCityAt, locate, neighbourhoodOf, placeLabel, normalize } from "../../lib/locations/core.ts";

const data = {
  subCities: [
    { id: "bole", name: "Bole", nameAm: "ቦሌ", aliases: [], lat: 8.99, lng: 38.79 },
    { id: "lemi-kura", name: "Lemi Kura", nameAm: "ለሚ ኩራ", aliases: ["Lemi-Kura"], lat: 9.03, lng: 38.88 },
    { id: "yeka", name: "Yeka", nameAm: "የካ", aliases: [], lat: 9.04, lng: 38.8 },
  ],
  areas: [
    { id: "ayat", name: "Ayat", nameAm: "አያት", aliases: ["Ayat Condominium"], subCity: "lemi-kura", parent: null, type: "neighborhood", lat: 9.02, lng: 38.87, status: "verified" },
    { id: "ayat-49", name: "Ayat 49", nameAm: null, aliases: [], subCity: "lemi-kura", parent: "ayat", type: "locality", lat: 9.025, lng: 38.88, status: "approximate" },
    { id: "cmc", name: "CMC", nameAm: null, aliases: [], subCity: "lemi-kura", parent: null, type: "neighborhood", lat: 9.0, lng: 38.84, status: "verified" },
    { id: "gerji", name: "Gerji", nameAm: "ገርጂ", aliases: ["Gerjii"], subCity: "bole", parent: null, type: "neighborhood", lat: 9.0, lng: 38.81, status: "verified" },
    { id: "megenagna", name: "Megenagna", nameAm: null, aliases: [], subCity: "yeka", parent: null, type: "neighborhood", lat: 9.02, lng: 38.8, status: "verified" },
    { id: "bole-area", name: "Bole", nameAm: null, aliases: [], subCity: "bole", parent: null, type: "neighborhood", lat: 8.99, lng: 38.79, status: "verified" },
    { id: "kara-alo", name: "Kara Alo", nameAm: null, aliases: [], subCity: "yeka", parent: null, type: "neighborhood", lat: null, lng: null, status: "unverified" },
  ],
};

const square = (x0, y0, x1, y1) => ({ type: "Polygon", coordinates: [[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]] });
const shapes = {
  type: "FeatureCollection",
  features: [
    { type: "Feature", properties: { id: "lemi-kura" }, geometry: square(38.83, 8.99, 38.95, 9.08) },
    { type: "Feature", properties: { id: "bole" }, geometry: { type: "MultiPolygon", coordinates: [square(38.75, 8.95, 38.83, 9.01).coordinates] } },
    { type: "Feature", properties: { id: "yeka" }, geometry: square(38.75, 9.01, 38.83, 9.08) },
  ],
};

test("normalize folds case, spaces and punctuation", () => {
  assert.equal(normalize("  Lemi-Kura "), "lemi kura");
  assert.equal(normalize("Piassa (Piazza)"), "piassa piazza");
});

test("search finds a neighbourhood by its name, a prefix and an alias", () => {
  assert.equal(searchPlaces(data, "ayat")[0].id, "ayat");
  assert.equal(searchPlaces(data, "aya")[0].id, "ayat");
  assert.equal(searchPlaces(data, "ayat condo")[0].id, "ayat");
  assert.equal(searchPlaces(data, "gerjii")[0].id, "gerji");
});

test("search forgives one wrong letter in a longer name", () => {
  assert.equal(searchPlaces(data, "megenegna")[0].id, "megenagna");
  assert.equal(searchPlaces(data, "cmd").length, 0);
});

test("search finds a place by its Amharic name and returns nothing for nonsense", () => {
  assert.equal(searchPlaces(data, "አያት")[0].id, "ayat");
  assert.deepEqual(searchPlaces(data, "zzzz"), []);
  assert.deepEqual(searchPlaces(data, " "), []);
});

test("a locality climbs to its neighbourhood, and labels read area then sub-city", () => {
  assert.equal(neighbourhoodOf(data, "ayat-49").id, "ayat");
  assert.equal(neighbourhoodOf(data, "cmc").id, "cmc");
  assert.equal(neighbourhoodOf(data, "nowhere"), null);
  assert.equal(placeLabel(data, "ayat-49", "Lemi Kura"), "Ayat 49, Lemi Kura");
  assert.equal(placeLabel(data, null, "Bole"), "Bole");
  assert.equal(placeLabel(data, "unknown-slug", "Bole"), "Bole");
  assert.equal(placeLabel(data, "bole-area", "Bole"), "Bole");
});

test("nearest areas skip places without coordinates and respect the distance cap", () => {
  const near = nearestAreas(data, { lat: 9.021, lng: 38.871 }, { limit: 3, maxKm: 2 });
  assert.equal(near[0].area.id, "ayat");
  assert.ok(near.every((n) => n.km <= 2));
  assert.ok(near.every((n) => n.area.lat != null));
});

test("the sub-city comes from the polygon, MultiPolygons included", () => {
  assert.equal(subCityAt(shapes, { lat: 9.02, lng: 38.87 }), "lemi-kura");
  assert.equal(subCityAt(shapes, { lat: 8.98, lng: 38.79 }), "bole");
  assert.equal(subCityAt(shapes, { lat: 7.0, lng: 30.0 }), null);
});

test("locate names the neighbourhood and the sub-city it really sits in", () => {
  const here = locate(data, shapes, { lat: 9.0205, lng: 38.8705 });
  assert.equal(here.subCity.name, "Lemi Kura");
  assert.equal(here.area.id, "ayat");
  const lost = locate(data, shapes, { lat: 7.0, lng: 30.0 });
  assert.equal(lost.subCity, null);
  assert.equal(lost.area, null);
  assert.equal(lost.place, null);
});

test("locate gives the closest place of any kind and climbs it to its neighbourhood", () => {
  const byLocality = locate(data, shapes, { lat: 9.026, lng: 38.881 });
  assert.equal(byLocality.place.id, "ayat-49");
  assert.equal(byLocality.hood.id, "ayat");
  // Far from every place, the closest one in the same sub city still counts, never one across the boundary.
  const far = locate(data, shapes, { lat: 9.075, lng: 38.945 });
  assert.equal(far.area, null);
  assert.equal(far.place.subCity, "lemi-kura");
});
