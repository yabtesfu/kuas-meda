import raw from "./addis-ababa.json";
import { locate, nearestAreas, neighbourhoodOf, normalize, placeLabel, searchPlaces, type Area, type Places, type Point, type Shapes, type SubCityPlace } from "./core";

export type { Area, Point, SubCityPlace };
export { normalize };

export const PLACES = raw as Places;

const byId = new Map(PLACES.areas.map((a) => [a.id, a]));
const subById = new Map(PLACES.subCities.map((s) => [s.id, s]));
const subByName = new Map(PLACES.subCities.map((s) => [s.name, s]));

export const areaById = (id: string | null | undefined): Area | null => (id ? byId.get(id) ?? null : null);
export const subCityOf = (area: Area): SubCityPlace | null => subById.get(area.subCity) ?? null;
export const subCityNamed = (name: string): SubCityPlace | null => subByName.get(name) ?? null;

/** The neighbourhood a field's area belongs to (a locality climbs to its parent). */
export const neighbourhood = (areaId: string | null | undefined): Area | null => (areaId ? neighbourhoodOf(PLACES, areaId) : null);

/** "Ayat, Lemi Kura" for a field, or its sub-city alone until an admin sets the area. */
export const fieldPlace = (field: { area?: string | null; sub_city: string }): string => placeLabel(PLACES, neighbourhood(field.area)?.id ?? null, field.sub_city);

/** Every name a field's place goes by, for free text search. */
export const placeText = (field: { area?: string | null; sub_city: string }): string => {
  const area = areaById(field.area);
  const hood = neighbourhood(field.area);
  return [field.sub_city, area?.name, ...(area?.aliases ?? []), hood?.name, ...(hood?.aliases ?? [])].filter(Boolean).join(" ");
};

/** The neighbourhoods of a sub-city, by name. */
export const neighbourhoodsIn = (subCityName: string): Area[] => {
  const sub = subByName.get(subCityName);
  return sub ? PLACES.areas.filter((a) => a.subCity === sub.id && !a.parent) : [];
};

export const searchAreas = (query: string, limit?: number) => searchPlaces(PLACES, query, limit);
export const areasNear = (point: Point, opts?: { limit?: number; maxKm?: number; subCity?: string }) => nearestAreas(PLACES, point, opts);

let shapes: Promise<Shapes> | null = null;
/** The sub-city boundaries, fetched once on first use (about 80 KB). */
export const loadShapes = (): Promise<Shapes> => (shapes ??= import("./subcities.geo.json").then((m) => m.default as unknown as Shapes));

/** Where a point is, by the real sub-city boundary and the nearest named place. */
export async function placeAt(point: Point): Promise<{ subCity: SubCityPlace | null; area: Area | null }> {
  return locate(PLACES, await loadShapes(), point);
}

/**
 * Filter values for a field list: "all", a sub-city's name, or "area:<id>"
 * for a neighbourhood or a locality.
 */
export const AREA_PREFIX = "area:";
export function fieldInPlace(field: { area?: string | null; sub_city: string }, value: string): boolean {
  if (!value || value === "all" || value === "near") return true;
  if (!value.startsWith(AREA_PREFIX)) return field.sub_city === value;
  const id = value.slice(AREA_PREFIX.length);
  if (!field.area) return false;
  return field.area === id || neighbourhood(field.area)?.id === id;
}

/** What a place filter value reads as on a chip. */
export function placeValueLabel(value: string): string | null {
  if (!value.startsWith(AREA_PREFIX)) return null;
  const area = areaById(value.slice(AREA_PREFIX.length));
  if (!area) return null;
  const sub = subCityOf(area);
  return sub ? `${area.name}, ${sub.name}` : area.name;
}
