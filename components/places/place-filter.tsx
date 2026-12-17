"use client";

import { useMemo, useState } from "react";
import { Check, ChevronLeft, ChevronRight, LocateFixed, Search, X } from "lucide-react";
import { useT } from "@/lib/i18n";
import { SubCityIcon } from "@/components/places/sub-city-icon";
import { AREA_PREFIX, PLACES, fieldInPlace, neighbourhood, searchAreas, subCityNamed, subCityOf, type Area } from "@/lib/locations";
import styles from "./place-filter.module.css";

type PlaceField = { area?: string | null; sub_city: string };

/**
 * Where to look for a field: anywhere, near the player, a sub-city, or a
 * neighbourhood inside it. The value is "all", "near", a sub-city's name or
 * "area:<id>" (see fieldInPlace).
 */
export function PlaceFilter({
  fields,
  value,
  onChange,
  onNear,
  onNearPlace,
  className,
}: {
  fields: PlaceField[];
  value: string;
  onChange: (value: string) => void;
  onNear?: () => void;
  /** A place with no fields of its own: show the closest fields to it instead. */
  onNearPlace?: (area: Area) => void;
  className?: string;
}) {
  const t = useT();
  const [query, setQuery] = useState("");
  const current = value.startsWith(AREA_PREFIX) ? neighbourhood(value.slice(AREA_PREFIX.length)) : null;
  const [open, setOpen] = useState<string | null>(current ? subCityOf(current)?.name ?? null : value !== "all" && value !== "near" ? value : null);

  const count = (v: string) => fields.filter((f) => fieldInPlace(f, v)).length;

  const subs = useMemo(
    () =>
      PLACES.subCities
        .map((s) => ({ name: s.name, n: fields.filter((f) => f.sub_city === s.name).length }))
        .filter((s) => s.n > 0)
        .sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)),
    [fields],
  );

  const hoods = useMemo(() => {
    if (!open) return [];
    const ids = new Map<string, number>();
    for (const f of fields) {
      if (f.sub_city !== open) continue;
      const hood = neighbourhood(f.area);
      if (hood) ids.set(hood.id, (ids.get(hood.id) ?? 0) + 1);
    }
    return [...ids].map(([id, n]) => ({ area: PLACES.areas.find((a) => a.id === id)!, n })).sort((a, b) => b.n - a.n || a.area.name.localeCompare(b.area.name));
  }, [open, fields]);

  const results = useMemo(() => {
    if (!query.trim()) return null;
    const q = query.trim().toLowerCase();
    const subHits = PLACES.subCities.filter((s) => [s.name, ...s.aliases].some((n) => n.toLowerCase().startsWith(q)));
    return { subHits, areas: searchAreas(query, 8) };
  }, [query]);

  const pick = (v: string) => {
    onChange(v);
    setQuery("");
  };

  const row = (v: string, label: string, n: number, sub?: string, key = v) => (
    <button key={key} type="button" aria-pressed={value === v} disabled={n === 0 && value !== v} onClick={() => pick(v)} className={styles.row}>
      <span className={styles.rowText}>
        <span className={styles.rowName}>{label}</span>
        {sub && <span className={styles.rowSub}>{sub}</span>}
      </span>
      <span className={styles.count}>{n === 0 ? t("No fields yet") : n}</span>
      {value === v && <Check className={styles.check} aria-hidden />}
    </button>
  );

  return (
    <div className={[styles.root, className].filter(Boolean).join(" ")}>
      <label className={styles.search}>
        <Search className={styles.searchIcon} aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("Like Ayat, CMC or Gerji")}
          aria-label={t("Search a neighbourhood")}
          autoComplete="off"
          enterKeyHint="search"
        />
        {query && (
          <button type="button" onClick={() => setQuery("")} className={styles.clear} aria-label={t("Clear search")}>
            <X className="h-4 w-4" aria-hidden />
          </button>
        )}
      </label>

      {results ? (
        <div className={styles.list} role="group" aria-label={t("Matching places")}>
          {results.subHits.map((s) => row(s.name, s.name, count(s.name), t("Sub city")))}
          {results.areas.map((a) => {
            const sub = subCityOf(a);
            const parent = a.parent ? PLACES.areas.find((p) => p.id === a.parent) : null;
            const where = [parent?.name, sub?.name].filter(Boolean).join(", ");
            const n = count(`${AREA_PREFIX}${a.id}`);
            if (n === 0 && onNearPlace && a.lat != null && a.lng != null) {
              return (
                <button key={a.id} type="button" onClick={() => { onNearPlace(a); setQuery(""); }} className={styles.row}>
                  <span className={styles.rowText}>
                    <span className={styles.rowName}>{a.name}</span>
                    <span className={styles.rowSub}>{where}</span>
                  </span>
                  <span className={styles.count}>{t("Closest fields")}</span>
                  <ChevronRight className={styles.go} aria-hidden />
                </button>
              );
            }
            return row(`${AREA_PREFIX}${a.id}`, a.name, n, where);
          })}
          {results.subHits.length === 0 && results.areas.length === 0 && (
            <p className={styles.empty}>{t("No place by that name yet. Try another spelling or pick a sub city.")}</p>
          )}
        </div>
      ) : open ? (
        <div key={open} className={`${styles.list} ${styles.step}`} role="group" aria-label={open}>
          <button type="button" onClick={() => setOpen(null)} className={styles.back}>
            <ChevronLeft className="h-4 w-4" aria-hidden />
            {t("All sub cities")}
          </button>
          {row(open, t(`All of ${open}`), count(open))}
          {hoods.map(({ area, n }) => row(`${AREA_PREFIX}${area.id}`, area.name, n))}
          {hoods.length === 0 && <p className={styles.empty}>{t("The fields here have no neighbourhood set yet.")}</p>}
        </div>
      ) : (
        <div className={styles.list} role="group" aria-label={t("Location")}>
          {row("all", t("Anywhere in Addis Ababa"), fields.length)}
          {onNear && (
            <button type="button" aria-pressed={value === "near"} onClick={() => { onNear(); setQuery(""); }} className={styles.row}>
              <span className={styles.rowText}>
                <span className={styles.rowName}>
                  <LocateFixed className={styles.lead} aria-hidden />
                  {t("Near me")}
                </span>
                <span className={styles.rowSub}>{t("Uses your location")}</span>
              </span>
              {value === "near" && <Check className={styles.check} aria-hidden />}
            </button>
          )}
          <p className={styles.group}>{t("Sub cities")}</p>
          {subs.map((s) => (
            <button
              key={s.name}
              type="button"
              aria-pressed={value === s.name || (current != null && subCityOf(current)?.name === s.name)}
              onClick={() => setOpen(s.name)}
              className={styles.row}
              aria-label={t(`${s.name}, ${s.n} fields, show its neighbourhoods`)}
            >
              <span className={styles.rowText}>
                <span className={styles.rowName}>
                  <SubCityIcon name={s.name} className={styles.lead} />
                  {s.name}
                </span>
                {current && subCityNamed(s.name)?.id === current.subCity && <span className={styles.rowSub}>{current.name}</span>}
              </span>
              <span className={styles.count}>{s.n}</span>
              <ChevronRight className={styles.go} aria-hidden />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
