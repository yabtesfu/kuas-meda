"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  Briefcase,
  ChevronDown,
  ChevronRight,
  House,
  Loader2,
  LocateFixed,
  MapPin,
  Navigation,
  Plus,
  Search,
  Share2,
  X,
} from "lucide-react";
import { useLanguage } from "@/lib/i18n";
import { nearestSubCity, SUB_CITY_CENTERS } from "@/lib/map-link";
import { PLACES, placeAt, searchAreas } from "@/lib/locations";
import { cn } from "@/lib/utils";
import { SUB_CITIES } from "@/types/database";
import { SubCityIcon } from "@/components/places/sub-city-icon";

type GeoState = "idle" | "locating" | "found" | "denied" | "failed";
export type Point = { lat: number; lng: number };
type Fix = Point & { accuracy: number };
type Address = { spot: string; district: string; line: string };
/** A place picked or saved instead of the live position. */
type Place = Point & { name: string; area: string; line: string };
type PlaceTag = "home" | "work" | "new";
type SavedPlace = Place & { tag: PlaceTag };

const PLACE_KEY = "km-place";
const FIX_KEY = "km-fix";
const PICK_KEY = "km-picked";
const NOMINATIM = "https://nominatim.openstreetmap.org";
/** Biases place search towards Addis Ababa without excluding the rest of Ethiopia. */
const ADDIS_VIEWBOX = "38.60,9.12,38.95,8.82";

/** Distance in km between two points, by the haversine formula. */
export function kmTo(from: Point, lat: number, lng: number): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(lat - from.lat);
  const dLng = rad(lng - from.lng);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(from.lat)) * Math.cos(rad(lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export const fmtKm = (km: number) => `${km >= 10 ? km.toFixed(0) : km.toFixed(1)} km`;
const fmtM = (m: number) => (m < 1000 ? `${Math.round(m)} m` : fmtKm(m / 1000));
const join = (...parts: (string | undefined)[]) => [...new Set(parts.filter(Boolean))].join(", ");

const read = <T,>(store: "local" | "session", key: string): T | null => {
  try {
    const raw = (store === "local" ? window.localStorage : window.sessionStorage).getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
};
const write = (store: "local" | "session", key: string, value: unknown) => {
  try {
    const s = store === "local" ? window.localStorage : window.sessionStorage;
    if (value == null) s.removeItem(key);
    else s.setItem(key, JSON.stringify(value));
  } catch {
    // Storage blocked: the value holds for this page only.
  }
};

/** The app's sub city for a point: OSM's own name when it matches, else the nearest centre. */
const areaFor = (district: string, point: Point) =>
  SUB_CITIES.find((s) => s.toLowerCase() === district.toLowerCase()) ?? nearestSubCity(point) ?? "";

/** Reads an OSM address into the parts the pill and the sheet show. */
function describe(a: Record<string, string>, fallback: string) {
  // OSM files Addis Ababa's sub cities under county.
  const district = (a.country_code === "et" ? a.county : a.city || a.town || a.village) ?? "";
  const spot = a.neighbourhood || a.suburb || a.quarter || a.road || district || fallback;
  return { spot, district, line: join(district, a.city || a.state, a.country) };
}

interface LocationValue {
  /** The live fix, else the picked or saved place; null until one is known. */
  point: Point | null;
  live: Fix | null;
  /** The sub city the point is in, in the app's own spelling. */
  area: string;
  /** What the pill reads: the saved place, the address or the area. */
  label: string;
  open: () => void;
}

interface LocationState extends LocationValue {
  geo: GeoState;
  address: Address | null;
  place: Place | null;
  saved: SavedPlace | null;
  finding: boolean;
  note: string;
  tone: string;
  isOpen: boolean;
  close: () => void;
  locate: () => void;
  choose: (p: Place) => void;
  save: (name: string, tag: PlaceTag) => void;
  lookup: React.MutableRefObject<number>;
}

const LocationContext = createContext<LocationState | null>(null);

/** Where the player is. Null outside the player console. */
export function usePlayerLocation(): LocationValue | null {
  return useContext(LocationContext);
}

export function LocationProvider({ children }: { children: ReactNode }) {
  const { t } = useLanguage();
  const [geo, setGeo] = useState<GeoState>("locating");
  const [fix, setFix] = useState<Fix | null>(null);
  const [address, setAddress] = useState<Address | null>(null);
  const [place, setPlace] = useState<Place | null>(null);
  const [saved, setSaved] = useState<SavedPlace | null>(null);
  const [isOpen, setOpen] = useState(false);
  const watch = useRef({ id: -1, timer: 0, giveUp: 0, run: 0 });
  const hasFix = useRef(false);
  // Nominatim allows one request a second; reverse lookups and place search share it.
  const lookup = useRef(0);
  const named = useRef<{ point: Point; address: Address } | null>(null);

  const stopWatch = () => {
    navigator.geolocation?.clearWatch(watch.current.id);
    window.clearTimeout(watch.current.timer);
    window.clearTimeout(watch.current.giveUp);
    watch.current = { ...watch.current, id: -1, timer: 0, giveUp: 0 };
  };

  // GPS answers after Wi-Fi, so the watch keeps the tightest fix until it is
  // within 25 m or 20 seconds have passed. Apple devices report "location
  // unknown" before their first fix, so only a refusal stops the search
  // early; otherwise it gives up after 25 seconds without any fix.
  const locate = () => {
    if (!navigator.geolocation) {
      setGeo("failed");
      return;
    }
    stopWatch();
    write("session", PICK_KEY, null);
    setGeo("locating");
    const run = ++watch.current.run;
    let best: Fix | null = null;
    const take = ({ coords: c }: GeolocationPosition) => {
      if (run !== watch.current.run || (best && c.accuracy >= best.accuracy)) return;
      best = { lat: c.latitude, lng: c.longitude, accuracy: c.accuracy };
      hasFix.current = true;
      setFix(best);
      setGeo("found");
      if (best.accuracy <= 25) stopWatch();
      else if (!watch.current.timer) watch.current.timer = window.setTimeout(stopWatch, 20_000);
    };
    const fail = (err: GeolocationPositionError) => {
      if (run !== watch.current.run || err.code !== err.PERMISSION_DENIED) return;
      stopWatch();
      setGeo("denied");
    };
    watch.current.id = navigator.geolocation.watchPosition(take, fail, { enableHighAccuracy: true, maximumAge: 0 });
    navigator.geolocation.getCurrentPosition(take, fail, { enableHighAccuracy: false, maximumAge: 300_000, timeout: 15_000 });
    watch.current.giveUp = window.setTimeout(() => {
      if (run !== watch.current.run || best) return;
      stopWatch();
      setGeo(hasFix.current ? "found" : "failed");
    }, 25_000);
  };

  useEffect(() => {
    setSaved(read<SavedPlace>("local", PLACE_KEY));
    const picked = read<Place>("session", PICK_KEY);
    if (picked) {
      setPlace(picked);
      setGeo("idle");
      return;
    }
    const cached = read<{ fix: Fix; address: Address | null; at: number }>("session", FIX_KEY);
    if (cached && Date.now() - cached.at < 10 * 60_000) {
      hasFix.current = true;
      setFix(cached.fix);
      setAddress(cached.address);
      if (cached.address) named.current = { point: cached.fix, address: cached.address };
      setGeo("found");
      // A fix from the last two minutes stands as it is.
      if (Date.now() - cached.at < 2 * 60_000) return;
    }
    locate();
    return stopWatch;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Names each new fix, reusing the last name while the player is within 30 m of it.
  useEffect(() => {
    if (!fix) return;
    const near = named.current;
    if (near && kmTo(near.point, fix.lat, fix.lng) < 0.03) {
      setAddress(near.address);
      write("session", FIX_KEY, { fix, address: near.address, at: Date.now() });
      return;
    }
    let cancelled = false;
    const coords = `${fix.lat.toFixed(5)}, ${fix.lng.toFixed(5)}`;
    const timer = window.setTimeout(async () => {
      lookup.current = Date.now();
      let next: Address = { spot: t("Your location"), district: "", line: coords };
      try {
        const r = await fetch(
          `${NOMINATIM}/reverse?lat=${fix.lat}&lon=${fix.lng}&format=json&zoom=18&accept-language=en`,
          { signal: AbortSignal.timeout(8000), headers: { Accept: "application/json" } },
        );
        if (!r.ok) throw new Error(`reverse geocode ${r.status}`);
        next = describe((await r.json()).address ?? {}, coords);
        named.current = { point: fix, address: next };
      } catch {
        // Unnamed: the pill shows the coordinates.
      }
      if (cancelled) return;
      setAddress(next);
      write("session", FIX_KEY, { fix, address: next, at: Date.now() });
    }, Math.max(0, lookup.current + 1000 - Date.now()));
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [fix]);

  // Our own neighbourhood list names the spot first ("Ayat, Lemi Kura"), by the real sub city boundary.
  const [known, setKnown] = useState<{ subCity: string; area: string } | null>(null);
  useEffect(() => {
    if (!fix) return setKnown(null);
    let cancelled = false;
    placeAt({ lat: fix.lat, lng: fix.lng })
      .then((r) => !cancelled && setKnown(r.subCity ? { subCity: r.subCity.name, area: r.area?.name ?? "" } : null))
      .catch(() => !cancelled && setKnown(null));
    return () => {
      cancelled = true;
    };
  }, [fix]);

  const live = fix && (geo === "found" || geo === "locating") ? fix : null;
  // Location off or failed: the saved place stands in.
  const fallback = place ?? (geo === "denied" || geo === "failed" ? saved : null);
  const point = live ?? fallback;
  const area = live ? known?.subCity || (address ? areaFor(address.district, live) : "") : fallback?.area ?? "";
  const finding = (geo === "locating" && !fix && !fallback) || Boolean(live && !address && !known?.area);
  const rough = live != null && live.accuracy > 500;

  const label = finding
    ? t("Finding you")
    : live && known?.area
      ? join(known.area, known.subCity)
      : live && address
      ? join(address.spot, address.district)
      : fallback
        ? join(fallback.name, fallback.area)
        : t("Set your location");
  const note =
    geo === "found" && live
      ? rough
        ? t(`Rough, within ${fmtM(live.accuracy)}`)
        : t(`Within ${fmtM(live.accuracy)}`)
      : geo === "denied"
        ? t("Location blocked")
        : geo === "failed"
          ? t("Could not find you")
          : "";
  const tone = geo === "denied" || geo === "failed" ? "is-bad" : rough ? "is-warn" : geo === "idle" ? "is-muted" : "";

  const choose = (p: Place) => {
    stopWatch();
    watch.current.run++;
    setPlace(p);
    setGeo("idle");
    write("session", PICK_KEY, p);
  };
  const save = (name: string, tag: PlaceTag) => {
    const from: Place | null = live
      ? { lat: live.lat, lng: live.lng, name: address?.spot ?? "", area, line: address?.line ?? "" }
      : fallback;
    if (!from) return;
    const next = { ...from, name, tag };
    setSaved(next);
    write("local", PLACE_KEY, next);
  };

  const value: LocationState = {
    point,
    live,
    area,
    open: () => setOpen(true),
    geo,
    address,
    place: fallback,
    saved,
    finding,
    label,
    note,
    tone,
    isOpen,
    close: () => setOpen(false),
    locate,
    choose,
    save,
    lookup,
  };
  return <LocationContext.Provider value={value}>{children}</LocationContext.Provider>;
}

/** The pill that names the player's place and opens the sheet. */
export function LocationPill({ className, note = false }: { className?: string; note?: boolean }) {
  const loc = useContext(LocationContext);
  if (!loc) return null;
  return (
    <div className={cn("pk-geo", className)}>
      <button type="button" onClick={loc.open} className="pk-geo__btn">
        <span className={cn("pk-geo__icon", loc.finding && "is-busy")}>
          {loc.live ? (
            <LocateFixed className="h-3.5 w-3.5" strokeWidth={2.5} />
          ) : (
            <MapPin className="h-3.5 w-3.5" strokeWidth={2.5} />
          )}
        </span>
        <span className="pk-geo__name">{loc.label}</span>
        <ChevronDown className="h-3.5 w-3.5 opacity-60" />
      </button>
      {note && loc.note && <span className={`pk-geo__note ${loc.tone}`}>{loc.note}</span>}
    </div>
  );
}

type Result = Place & { km: number | null };

/** The sheet the pill opens: the map, the fix, save, share, and change. */
export function LocationSheet() {
  const loc = useContext(LocationContext);
  const { t } = useLanguage();
  const [view, setView] = useState<"main" | "change" | "save">("main");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Result[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [saveName, setSaveName] = useState("");
  const [saveTag, setSaveTag] = useState<PlaceTag>("home");
  const [shared, setShared] = useState<"" | "copied" | "shared" | "failed">("");
  const isOpen = loc?.isOpen ?? false;

  useEffect(() => {
    if (!isOpen) return;
    setView("main");
    setShared("");
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && loc?.close();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  // Place search, a pause after typing stops and at most once a second.
  const point = loc?.point ?? null;
  const lookup = loc?.lookup;
  useEffect(() => {
    const q = query.trim();
    if (view !== "change" || q.length < 2 || !lookup) {
      setResults(null);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      lookup.current = Date.now();
      setSearching(true);
      try {
        const r = await fetch(
          `${NOMINATIM}/search?q=${encodeURIComponent(q)}&format=json&addressdetails=1&limit=6&countrycodes=et&viewbox=${ADDIS_VIEWBOX}&accept-language=en`,
          { signal: AbortSignal.timeout(8000), headers: { Accept: "application/json" } },
        );
        if (!r.ok) throw new Error(`place search ${r.status}`);
        const rows = (await r.json()) as { lat: string; lon: string; name?: string; display_name: string; address?: Record<string, string> }[];
        if (cancelled) return;
        // OSM keeps a square, its bus stops and the area as separate objects of
        // one name; a name within half a kilometre of an earlier one is the same place.
        const places: Result[] = [];
        for (const place of rows.map((row) => {
            const p = { lat: Number(row.lat), lng: Number(row.lon) };
            const d = describe(row.address ?? {}, row.display_name.split(",")[0]);
            return {
              ...p,
              name: row.name || d.spot,
              area: areaFor(d.district, p),
              line: d.line,
              km: point ? kmTo(point, p.lat, p.lng) : null,
            };
          })) {
          if (!places.some((o) => o.name === place.name && kmTo(o, place.lat, place.lng) < 0.5)) places.push(place);
        }
        setResults(places);
      } catch {
        if (!cancelled) setResults([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, Math.max(600, lookup.current + 1000 - Date.now()));
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, view]);

  if (!loc || !isOpen) return null;
  const { live, address, place, geo, finding } = loc;
  const city = t("Addis Ababa, Ethiopia");
  const rough = live != null && live.accuracy > 500;
  const mapQuery = loc.point ? `${loc.point.lat},${loc.point.lng}` : "Addis Ababa, Ethiopia";
  const mapZoom = live ? (live.accuracy <= 80 ? 17 : live.accuracy <= 400 ? 15 : 13) : loc.point ? 15 : 12;
  // The accuracy circle in CSS pixels. Web Mercator draws 156,543 m a pixel at
  // zoom 0 on the equator, halving with each zoom step.
  const accPx = live
    ? Math.max(16, (2 * live.accuracy * 2 ** mapZoom) / (156543.03 * Math.cos((live.lat * Math.PI) / 180)))
    : 0;
  const name = finding ? t("Finding you") : live && address ? address.spot : place ? place.name : t("No location yet");
  const line = finding ? "" : live && address ? address.line : place ? place.line || join(place.area, city) : city;
  const q = query.trim().toLowerCase();
  const areas = SUB_CITY_CENTERS.filter(([s]) => !q || s.toLowerCase().includes(q));
  const hoods = q ? searchAreas(q, 6).filter((a) => a.lat != null && a.lng != null) : [];

  const share = async () => {
    const url = `https://maps.google.com/?q=${encodeURIComponent(mapQuery)}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: loc.label, url });
        setShared("shared");
      } catch (err) {
        if ((err as Error).name !== "AbortError") setShared("failed");
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setShared("copied");
    } catch {
      setShared("failed");
    }
  };
  const pick = (p: Place) => {
    loc.choose(p);
    setQuery("");
    setView("main");
  };

  return (
    <div className="pk-loc" onClick={loc.close}>
      <div
        className="pk-loc__panel"
        role="dialog"
        aria-modal="true"
        aria-label={t("Your location")}
        onClick={(e) => e.stopPropagation()}
      >
        {view === "main" && (
          <>
            <div className="pk-loc__card">
              <div className="pk-loc__top">
                <h2 className="pk-loc__title" lang="tr">
                  {t("Your location")}
                </h2>
                <button type="button" onClick={loc.close} className="pk-roundbtn pk-roundbtn--sm" aria-label={t("Close")}>
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="pk-loc__map">
                <iframe
                  title={t("Map")}
                  src={`https://maps.google.com/maps?q=${encodeURIComponent(mapQuery)}&z=${mapZoom}&output=embed`}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
                {live && (
                  <span aria-hidden className="pk-loc__acc" style={{ width: `${accPx.toFixed(0)}px`, height: `${accPx.toFixed(0)}px` }} />
                )}
                <span aria-hidden className="pk-loc__pin">
                  <span>
                    <MapPin className="h-6 w-6" strokeWidth={2.5} />
                  </span>
                  <i />
                </span>
              </div>
              <p className="pk-loc__name">{name}</p>
              {line && <p className="pk-loc__city">{line}</p>}
              <div className={`pk-loc__fix ${loc.tone}`}>
                <span className={`pk-loc__fixicon ${geo === "locating" ? "is-busy" : ""}`}>
                  <LocateFixed className="h-4 w-4" />
                </span>
                <span className="pk-loc__fixtext">
                  {geo === "locating" ? (
                    <>
                      <b>{t("Finding your exact spot")}</b>
                      <small>{t("Allow location if your browser asks.")}</small>
                    </>
                  ) : live ? (
                    <>
                      <b>
                        {rough
                          ? t(`Rough fix, within ${fmtM(live.accuracy)}`)
                          : t(`Accurate to ${fmtM(live.accuracy)}`)}
                      </b>
                      <small>
                        {rough
                          ? t("Turn on GPS or Wi-Fi for a closer fix.")
                          : t("Nearest fields are sorted from here.")}
                      </small>
                    </>
                  ) : geo === "denied" ? (
                    <>
                      <b>{t("Location is blocked")}</b>
                      <small>
                        {t(
                          "Allow it for this site in your browser settings, or search for your place.",
                        )}
                      </small>
                    </>
                  ) : geo === "failed" ? (
                    <>
                      <b>{t("Could not find you")}</b>
                      <small>
                        {t(
                          "Turn on location for your device, or search for your place.",
                        )}
                      </small>
                    </>
                  ) : (
                    <>
                      <b>{t("A place you picked")}</b>
                      <small>{t("Distances count from here, not from your phone.")}</small>
                    </>
                  )}
                </span>
                {geo !== "locating" && (
                  <button type="button" onClick={loc.locate} className="pk-btn pk-btn--secondary pk-btn--sm">
                    {live
                      ? t("Locate again")
                      : geo === "idle"
                        ? t("Use my location")
                        : t("Try again")}
                  </button>
                )}
              </div>
            </div>
            <div className="pk-loc__card pk-loc__card--list">
              <button type="button" onClick={() => setView("save")} className="pk-loc__row" disabled={!loc.point}>
                <House className="h-[18px] w-[18px]" />
                <span>
                  {loc.saved ? t(`Saved: ${loc.saved.name}`) : t("Save location for future use")}
                </span>
                <ChevronRight className="h-4 w-4 opacity-50" />
              </button>
              <button type="button" onClick={share} className="pk-loc__row" disabled={!loc.point}>
                <Share2 className="h-[18px] w-[18px]" />
                <span>
                  {shared === "copied"
                    ? t("Link copied")
                    : shared === "shared"
                      ? t("Shared")
                      : shared === "failed"
                        ? t("Could not share the link")
                        : t("Share location")}
                </span>
                <ChevronRight className="h-4 w-4 opacity-50" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setView("change");
                }}
                className="pk-loc__row"
              >
                <Navigation className="h-[18px] w-[18px]" />
                <span>{t("Change location")}</span>
                <ChevronRight className="h-4 w-4 opacity-50" />
              </button>
            </div>
          </>
        )}

        {view === "change" && (
          <>
            <div className="pk-loc__card pk-loc__search">
              <span className="pk-loc__searchicon">
                {searching ? <Loader2 className="h-5 w-5 animate-spin" /> : <Search className="h-5 w-5" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="pk-loc__searchlabel">{t("Location")}</span>
                <input
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t("Search a place, street or landmark")}
                  aria-label={t("Search a place")}
                />
              </span>
              <button type="button" onClick={() => setView("main")} className="pk-loc__mapbtn">
                {t("Map")}
              </button>
            </div>
            <div className="pk-loc__card pk-loc__card--list">
              <button
                type="button"
                onClick={() => {
                  loc.locate();
                  setView("main");
                }}
                className="pk-loc__row pk-loc__row--gps"
              >
                <LocateFixed className="h-[18px] w-[18px]" />
                <span>
                  <b>{t("Your location")}</b>
                  <small>{t("Use your GPS position")}</small>
                </span>
              </button>
              {loc.saved && !q && (
                <button type="button" onClick={() => pick(loc.saved!)} className="pk-loc__row pk-loc__row--place">
                  <House className="h-[18px] w-[18px]" />
                  <span>
                    <b>{loc.saved.name}</b>
                    <small>{join(loc.saved.area, loc.saved.line) || city}</small>
                  </span>
                </button>
              )}
              {hoods.length > 0 && <p className="pk-loc__label">{t("Neighbourhoods")}</p>}
              {hoods.map((a) => {
                const sub = PLACES.subCities.find((x) => x.id === a.subCity)?.name ?? "";
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => pick({ lat: a.lat!, lng: a.lng!, name: a.name, area: sub, line: city })}
                    className="pk-loc__row pk-loc__row--place"
                  >
                    <MapPin className="h-[18px] w-[18px]" />
                    <span>
                      <b>{a.name}</b>
                      <small>{t(`${sub}, Addis Ababa`)}</small>
                    </span>
                    {point && <span className="pk-loc__dist">{fmtKm(kmTo(point, a.lat!, a.lng!))}</span>}
                  </button>
                );
              })}
              {results && results.length > 0 && <p className="pk-loc__label">{t("Places")}</p>}
              {results?.map((r) => (
                <button key={`${r.lat},${r.lng}`} type="button" onClick={() => pick(r)} className="pk-loc__row pk-loc__row--place">
                  <MapPin className="h-[18px] w-[18px]" />
                  <span>
                    <b>{r.name}</b>
                    <small>{r.line || city}</small>
                  </span>
                  {r.km != null && <span className="pk-loc__dist">{fmtKm(r.km)}</span>}
                </button>
              ))}
              {results && results.length === 0 && !searching && (
                <p className="pk-railempty pk-loc__empty">
                  {t("No place found by that name. Try a nearby landmark.")}
                </p>
              )}
              {areas.length > 0 && <p className="pk-loc__label">{t("Sub cities")}</p>}
              {areas.map(([s, lat, lng]) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => pick({ lat, lng, name: s, area: s, line: city })}
                  className="pk-loc__row pk-loc__row--place"
                >
                  <SubCityIcon name={s} className="h-[18px] w-[18px]" />
                  <span>
                    <b>{s}</b>
                    <small>{t(`${s} sub city, Addis Ababa`)}</small>
                  </span>
                  {point && <span className="pk-loc__dist">{fmtKm(kmTo(point, lat, lng))}</span>}
                </button>
              ))}
            </div>
          </>
        )}

        {view === "save" && (
          <div className="pk-loc__card">
            <div className="pk-loc__top pk-loc__top--start">
              <button type="button" onClick={() => setView("main")} className="pk-roundbtn pk-roundbtn--sm" aria-label={t("Back")}>
                <ArrowLeft className="h-4 w-4" />
              </button>
              <h2 className="pk-loc__heading">{t("Save place")}</h2>
            </div>
            <label className={`pk-loc__field ${saveName ? "is-on" : ""}`}>
              <span className="pk-loc__fieldicon">
                <MapPin className="h-4 w-4" />
              </span>
              <input
                autoFocus
                value={saveName}
                maxLength={40}
                onChange={(e) => setSaveName(e.target.value)}
                placeholder={t("Address name")}
              />
              <span className="pk-loc__count">{saveName.length}/40</span>
            </label>
            <div className="pk-loc__tags">
              {(
                [
                  ["home", House, t("Home")],
                  ["work", Briefcase, t("Work")],
                  ["new", Plus, t("New")],
                ] as [PlaceTag, typeof House, string][]
              ).map(([k, Icon, label]) => (
                <button key={k} type="button" onClick={() => setSaveTag(k)} className={`pk-loc__tag ${saveTag === k ? "is-on" : ""}`}>
                  <Icon className="h-4 w-4" />
                  {label}
                </button>
              ))}
            </div>
            <div className="pk-loc__summary">
              <MapPin className="h-4 w-4 flex-shrink-0 text-[var(--pk-green)]" />
              <span>
                <b>{name}</b>
                <small>{line}</small>
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                loc.save(saveName.trim(), saveTag);
                setSaveName("");
                setView("main");
              }}
              disabled={!saveName.trim()}
              className="pk-btn pk-btn--primary pk-btn--block pk-loc__save"
            >
              {t("Save")}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
