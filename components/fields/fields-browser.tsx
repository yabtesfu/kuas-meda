"use client";

// ---------------------------------------------------------------------------
// FieldsBrowser: the /fields directory.
//
// The whole week ships with the page, so changing day, time of day, or any
// filter derives the cards again instantly with no round trip. The hero calendar
// and the filter bar write to the same state the cards read.
//
// Two skins share this state. Guests get the marketing directory on the kmf
// tokens; a signed in player gets the same directory inside the console on
// the pk tokens, from the player templates: a week strip beside the time
// chips, a search pill with the filter menus, then every field as a photo
// tile with a Tonight tile up front, a four column grid on desktop and a two
// column bento on a phone.
//
// Copy arrives already translated from the server component, which is where
// getServerT lives. The console skin translates its own chrome, because that
// text never reaches the guest page.
// ---------------------------------------------------------------------------

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowUpRight,
  Check,
  ChevronDown as ChevronDownIcon,
  LayoutGrid,
  List,
  MapPin,
  Search,
} from "lucide-react";
import { HeroCollage } from "./hero-collage";
import type { MapField } from "./km-map";
import type { FieldWithWeek } from "@/lib/data/fields";
import {
  bookableWeek,
  byDate,
  describeDay,
  inSegment,
  segmentOf,
  shortTime,
  type DayCell,
  type Segment,
} from "@/lib/fields/availability";
import { useLanguage } from "@/lib/i18n";
import { usePlayerLocation } from "@/components/player/player-location";
import { formatBirr } from "@/lib/utils";
import { FIELD_TYPES, SUB_CITIES } from "@/types/database";

export type BrowserCopy = {
  crumbHome: string;
  crumbHere: string;
  title: string;
  lead: string;
  ctaBook: string;
  /** The phone's shorter label for the same button. */
  ctaBookShort: string;
  ctaBrowse: string;
  ctaSeeOpen: string;
  allFields: string;
  searchPlaceholder: string;
  noResults: string;
  clearFilters: string;
};

type FieldsBrowserProps = {
  fields: FieldWithWeek[];
  /** Today in Addis, resolved on the server so SSR and hydration agree. */
  todayIso: string;
  copy: BrowserCopy;
  /** Signed in players skip the guest hero: the directory comes first. */
  signedIn?: boolean;
  /**
   * Rendered inside the player console rather than as its own page. The rail
   * and PlayerPageHead already carry the chrome and the title, so the browser
   * drops its breadcrumb, its display heading and its page level gutters and
   * lets the console's main padding govern.
   */
  embedded?: boolean;
  /** Seeds the search box (the console's search sends ?q=). */
  initialQuery?: string;
  /**
   * ?filter= from a link: a menu id ("area", "size", "band", "rating",
   * "sort") opens that menu, "day" brings the calendar into view.
   */
  initialFilter?: string;
};

/** Translate only inside the console; the guest page keeps its English literals. */
type Say = (en: string) => string;

const SEGMENT_OPTIONS: { value: Segment; label: string; }[] = [
  { value: "any", label: "Any time", },
  { value: "morning", label: "Morning", },
  { value: "afternoon", label: "Afternoon", },
  { value: "evening", label: "Evening", },
];

type SortKey = "rec" | "near" | "open" | "cheap" | "dear" | "rated";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];


/** Roughly the middle of Addis, for the distance sort. */
const CITY_CENTRE = { lat: 9.0105, lng: 38.7617 };

const PAUSED_LABEL: Record<string, [string]> = {
  out_of_service: ["Maintenance"],
  under_construction: ["Under construction"],
  booked: ["Fully booked"],
};
const PAUSED_LINE: Record<string, [string]> = {
  out_of_service: ["Under maintenance, bookings paused"],
  under_construction: ["Being built, not bookable yet"],
  booked: ["Block-booked, not bookable right now"],
};
/** Console wording that departs from the guest literal, which stays verbatim. */
const PAUSED_LINE_CONSOLE: Record<string, string> = {
  booked: "Block booked, not bookable right now",
};

const priceLabel = (price: number) =>
  price >= 1000 ? `${Math.round(price / 100) / 10}k` : String(price);

/* ---- console chip styles: the template's 44px pills ---- */
const PK_CHIP =
  "inline-flex h-11 items-center gap-1.5 whitespace-nowrap rounded-full border px-4 text-[0.82rem] font-semibold transition-colors";
const PK_CHIP_OFF =
  "border-[var(--pk-line-2)] bg-[var(--pk-card)] text-[var(--pk-ink)] hover:border-[rgba(34,197,94,0.4)]";
const PK_CHIP_TINT = "border-[var(--pk-green)] bg-[var(--pk-active)] text-[var(--pk-green)]";

export function FieldsBrowser({
  fields,
  todayIso,
  copy,
  signedIn = false,
  embedded = false,
  initialQuery = "",
  initialFilter,
}: FieldsBrowserProps) {
  const { t, lang } = useLanguage();
  const say: Say = (en) => (embedded ? t(en) : en);
  const here = usePlayerLocation()?.point ?? null;

  const [query, setQuery] = useState(initialQuery);
  const [area, setArea] = useState("all");
  const [size, setSize] = useState("all");
  const [band, setBand] = useState("all");
  const [minRating, setMinRating] = useState("all");
  const [sort, setSort] = useState<SortKey>("rec");
  const [dayIndex, setDayIndex] = useState(0);
  const [segment, setSegment] = useState<Segment>("any");
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [layout, setLayout] = useState<"grid" | "list">("grid");
  const resultsRef = useRef<HTMLDivElement>(null);

  // The console's header search lands on this same route with a new ?q=, and
  // the mounted browser survives that navigation, so the seed is applied
  // again on every change rather than read once.
  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    if (initialFilter === "day") {
      const calendar = [...document.querySelectorAll<HTMLElement>("[data-calendar]")].find((el) => el.offsetParent);
      calendar?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if (!initialFilter || !["area", "size", "band", "rating", "sort"].includes(initialFilter)) return;
    resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    // Below 640px the menus fold into the Filters sheet.
    if (window.matchMedia("(min-width: 640px)").matches) setOpenMenu(initialFilter);
    else setSheetOpen(true);
  }, [initialFilter]);

  // One click anywhere outside closes any open dropdown or the filter sheet.
  useEffect(() => {
    if (!openMenu && !sheetOpen) return;
    const close = () => {
      setOpenMenu(null);
      setSheetOpen(false);
    };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, [openMenu, sheetOpen]);

  const week = useMemo(() => bookableWeek(todayIso), [todayIso]);
  const selectedDay = week[dayIndex] ?? week[0];

  /** The month grid behind the hero calendar, with the 7 bookable days live. */
  const monthCells = useMemo(() => {
    const today = describeDay(todayIso);
    const [y, m] = todayIso.split("-").map(Number);
    const firstWeekday = new Date(Date.UTC(y, m - 1, 1, 12)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(y, m, 0, 12)).getUTCDate();
    const cells: ({ dayOfMonth: number; index: number | null } | null)[] = [];
    for (let i = 0; i < firstWeekday; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const offset = d - today.dayOfMonth;
      cells.push({
        dayOfMonth: d,
        index: offset >= 0 && offset < week.length ? offset : null,
      });
    }
    return cells;
  }, [todayIso, week.length]);

  const monthLabel = useMemo(() => {
    const [y, m] = todayIso.split("-").map(Number);
    return `${MONTHS[m - 1]} ${y}`;
  }, [todayIso]);

  /** Every field with the slots that survive the day and time of day pick. */
  const enriched = useMemo(() => {
    return fields.map((field) => {
      const days = byDate(field.week_slots);
      const open = (iso: string) =>
        (days.get(iso) ?? []).filter(
          (s) => s.status === "available" && inSegment(s.start_time, segment),
        );
      const today = open(selectedDay.iso);
      // First later day with anything open, for the "Next open" chip.
      let next: { index: number; time: string } | null = null;
      for (let i = dayIndex + 1; i < week.length && !next; i++) {
        const hit = open(week[i].iso)[0];
        if (hit) next = { index: i, time: shortTime(hit.start_time) };
      }
      return { field, todaySlots: today, next, weekOpen: field.open_slots };
    });
  }, [fields, selectedDay.iso, segment, dayIndex, week]);

  /** How many fields have something open on each day, for the console chips. */
  const openByDay = useMemo(
    () =>
      week.map((d) =>
        fields.reduce(
          (n, f) =>
            n +
            (f.week_slots.some(
              (s) =>
                s.date === d.iso &&
                s.status === "available" &&
                inSegment(s.start_time, segment),
            )
              ? 1
              : 0),
          0,
        ),
      ),
    [fields, week, segment],
  );

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rows = enriched.filter(({ field }) => {
      if (
        q &&
        !field.name.toLowerCase().includes(q) &&
        !field.location_name.toLowerCase().includes(q) &&
        !field.sub_city.toLowerCase().includes(q)
      ) return false;
      if (area !== "all" && field.sub_city !== area) return false;
      if (size !== "all" && field.field_type !== size) return false;
      if (band === "under" && field.price_per_hour >= 1000) return false;
      if (band === "mid" && (field.price_per_hour < 1000 || field.price_per_hour > 1400)) return false;
      if (band === "over" && field.price_per_hour <= 1400) return false;
      if (minRating === "new" && field.rating_count > 0) return false;
      if (minRating !== "all" && minRating !== "new" && field.rating < Number(minRating)) return false;
      return true;
    });

    // Inside the console, from the player's own location when it is known.
    const from = here ?? CITY_CENTRE;
    const distance = (f: FieldWithWeek) => {
      if (f.latitude == null || f.longitude == null) return Number.POSITIVE_INFINITY;
      const dx = f.latitude - from.lat;
      const dy = f.longitude - from.lng;
      return dx * dx + dy * dy;
    };

    const sorted = [...rows];
    sorted.sort((a, b) => {
      switch (sort) {
        case "near": return distance(a.field) - distance(b.field);
        case "open": return b.todaySlots.length - a.todaySlots.length;
        case "cheap": return a.field.price_per_hour - b.field.price_per_hour;
        case "dear": return b.field.price_per_hour - a.field.price_per_hour;
        case "rated": return b.field.rating - a.field.rating;
        default:
          // Recommended: open today first, then better rated, then cheaper.
          return (
            (b.todaySlots.length > 0 ? 1 : 0) - (a.todaySlots.length > 0 ? 1 : 0) ||
            b.field.rating - a.field.rating ||
            a.field.price_per_hour - b.field.price_per_hour
          );
      }
    });
    return sorted;
  }, [enriched, query, area, size, band, minRating, sort, here]);

  const openToday = results.filter((r) => r.todaySlots.length > 0).length;

  const heroPin: MapField | null = useMemo(() => {
    const withCoords = fields.find((f) => f.latitude != null && f.longitude != null);
    if (!withCoords) return null;
    return {
      id: withCoords.id,
      lat: withCoords.latitude as number,
      lng: withCoords.longitude as number,
      name: withCoords.name,
      sub: withCoords.sub_city,
      label: priceLabel(withCoords.price_per_hour),
      tone: "open",
    };
  }, [fields]);

  const scrollToResults = () =>
    resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });

  const filtersActive =
    query.trim() !== "" || area !== "all" || size !== "all" ||
    band !== "all" || minRating !== "all" || sort !== "rec";

  const clearFilters = () => {
    setQuery(""); setArea("all"); setSize("all");
    setBand("all"); setMinRating("all"); setSort("rec");
  };

  const dayName = (d: DayCell, i: number) => {
    if (i === 0) return say("Today");
    return d.short;
  };

  const menus = [
    {
      id: "area", title: embedded ? t("Sub city") : "Sub-city", value: area, onPick: setArea,
      options: [
        { value: "all", label: embedded ? t("All sub cities") : "All sub-cities" },
        ...SUB_CITIES.map((c) => ({ value: c, label: c })),
      ],
    },
    {
      id: "size", title: say("Field size"), value: size, onPick: setSize,
      options: [
        { value: "all", label: say("Any size") },
        ...FIELD_TYPES.map((ty) => {
          const side = Number(ty.split("v")[0]);
          const word =
            side <= 5 ? say("small") : side <= 8 ? say("medium") : say("large");
          return { value: ty, label: `${ty} ${word}` };
        }),
      ],
    },
    {
      id: "band", title: say("Price"), value: band, onPick: setBand,
      options: [
        { value: "all", label: say("Any price") },
        { value: "under", label: say("Under 1,000 Br") },
        { value: "mid", label: say("1,000 to 1,400 Br") },
        { value: "over", label: say("Over 1,400 Br") },
      ],
    },
    {
      id: "rating", title: say("Rating"), value: minRating, onPick: setMinRating,
      options: [
        { value: "all", label: say("Any rating") },
        { value: "4.5", label: say("4.5 and up") },
        { value: "4", label: say("4.0 and up") },
        { value: "3.5", label: say("3.5 and up") },
        { value: "new", label: say("New fields") },
      ],
    },
    {
      id: "sort", title: say("Sort by"), value: sort, onPick: (v: string) => setSort(v as SortKey),
      options: [
        { value: "rec", label: say("Recommended") },
        { value: "near", label: here ? say("Nearest to you") : say("Closest to centre") },
        { value: "open", label: say("Most open slots") },
        { value: "cheap", label: say("Cheap to expensive") },
        { value: "dear", label: say("Expensive to cheap") },
        { value: "rated", label: say("Top rated") },
      ],
    },
  ];

  /* ====================================================================== */
  /* console skin                                                            */
  /* ====================================================================== */
  if (embedded) {
    const whenLine =
      dayIndex === 0
        ? t("today")
        : t(`on ${selectedDay.short}`);
    const dateLine = new Date(`${selectedDay.iso}T12:00:00Z`).toLocaleDateString(
      "en-US",
      { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" },
    );
    // Tonight: every slot still open this evening across the directory.
    const tonight = fields.flatMap((f) =>
      f.week_slots
        .filter((sl) => sl.date === todayIso && sl.status === "available" && segmentOf(sl.start_time) === "evening")
        .map((sl) => ({ field: f, slot: sl })),
    );
    const tonightRange = tonight.length
      ? `${shortTime(tonight.reduce((m, x) => (x.slot.start_time < m ? x.slot.start_time : m), tonight[0].slot.start_time))} ${t("to")} ${shortTime(tonight.reduce((m, x) => (x.slot.end_time > m ? x.slot.end_time : m), tonight[0].slot.end_time))}`
      : "";
    const tonightPhoto = tonight.find((x) => x.field.image_url)?.field.image_url;
    const consoleMenus = menus.filter((m) => m.id !== "rating");
    // The phone's sheet holds the time of day too, since its chip row is gone.
    const sheetMenus = [
      {
        id: "time", title: t("Time of day"), value: segment,
        onPick: (v: string) => setSegment(v as Segment),
        options: SEGMENT_OPTIONS.map((o) => ({ value: o.value, label: t(o.label) })),
      },
      ...consoleMenus,
    ];

    // How many of the filters the player has set, for the result line.
    const activeCount =
      Number(query.trim() !== "") + Number(area !== "all") + Number(size !== "all") +
      Number(band !== "all") + Number(sort !== "rec") + Number(segment !== "any");
    const fieldsWord = t(`${results.length} field${results.length === 1 ? "" : "s"}`);

    return (
      <div className="pk-fb">
        {/* ---- one filter deck: when, then what ---- */}
        <section className="pk-fb__deck" aria-label={t("Filters")}>
          <div data-calendar className="pk-fb__bar">
            <div className="pk-fb__days" role="group" aria-label={t("Day")}>
              {week.map((d, i) => {
                const on = i === dayIndex;
                const weekend = d.weekday === 0 || d.weekday === 6;
                return (
                  <button
                    key={d.iso}
                    type="button"
                    onClick={() => setDayIndex(i)}
                    aria-pressed={on}
                    title={`${d.label} · ${openByDay[i]} ${t("open")}`}
                    className={`pk-fb__day ${on ? "is-on" : ""} ${weekend ? "is-weekend" : ""}`}
                  >
                    <small>{dayName(d, i)}</small>
                    <b>{d.dayOfMonth}</b>
                  </button>
                );
              })}
            </div>
            <div className="pk-fb__chips" role="group" aria-label={t("Time of day")}>
              {SEGMENT_OPTIONS.map((seg) => (
                <button
                  key={seg.value}
                  type="button"
                  onClick={() => setSegment(seg.value)}
                  aria-pressed={segment === seg.value}
                  className={`pk-fb__chip ${segment === seg.value ? "is-on" : ""}`}
                >
                  {t(seg.label)}
                </button>
              ))}
            </div>
          </div>

          <div className="pk-fb__search">
            <label className="pk-fb__input">
              <Search className="h-[18px] w-[18px] flex-shrink-0" aria-hidden />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={copy.searchPlaceholder}
                aria-label={copy.searchPlaceholder}
              />
            </label>
            <div className="pk-fb__menus">
              {consoleMenus.map((menu) => (
                <FilterMenu
                  key={menu.id}
                  {...menu}
                  embedded
                  open={openMenu === menu.id}
                  onToggle={() => setOpenMenu(openMenu === menu.id ? null : menu.id)}
                />
              ))}
            </div>
            <FilterSheet
              menus={sheetMenus}
              open={sheetOpen}
              active={filtersActive || segment !== "any"}
              onToggle={() => setSheetOpen((v) => !v)}
              onClear={() => {
                clearFilters();
                setSegment("any");
              }}
              label={copy.clearFilters}
              embedded
            />
          </div>
        </section>

        {/* ---- the result line with the grid and list switch ---- */}
        <div ref={resultsRef} className="pk-fb__count scroll-mt-20">
          <p>
            <b>
              {activeCount > 0
                ? t(`${activeCount} filter${activeCount === 1 ? "" : "s"} active, ${fieldsWord} shown`)
                : fieldsWord}
            </b>{" "}
            · <span className="pk-fb__open">{t(`${openToday} open ${whenLine}`)}</span>
          </p>
          <div className="pk-fb__countend">
            <span className="pk-fb__date">{dateLine}</span>
            <div className="pk-fb__layout" role="group" aria-label={t("Layout")}>
              <button type="button" aria-label={t("Grid view")} aria-pressed={layout === "grid"} onClick={() => setLayout("grid")}>
                <LayoutGrid className="h-4 w-4" aria-hidden />
              </button>
              <button type="button" aria-label={t("List view")} aria-pressed={layout === "list"} onClick={() => setLayout("list")}>
                <List className="h-4 w-4" aria-hidden />
              </button>
            </div>
          </div>
        </div>

        {results.length > 0 ? (
          <div className={layout === "grid" ? "pk-fb__grid" : "pk-fb__list"}>
            {tonight.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setDayIndex(0);
                  setSegment("evening");
                  setSize("all");
                }}
                className="pk-ftile pk-fbt pk-fbt--tonight"
                style={tonightPhoto ? ({ "--pk-photo": `url(${tonightPhoto})` } as React.CSSProperties) : undefined}
              >
                <span className="pk-fbt__top">
                  <span className="pk-fbt__eyebrow">{t("Tonight")}</span>
                  <span className="pk-fbt__go pk-fbt__go--deep" aria-hidden>
                    <ArrowUpRight className="h-[18px] w-[18px]" />
                  </span>
                </span>
                <span>
                  <span className="pk-fbt__big">{tonight.length}</span>
                  <span className="pk-fbt__bigword">{t(`open slot${tonight.length === 1 ? "" : "s"}`)}</span>
                  <span className="pk-fbt__range">
                    {tonightRange} · {t(`${new Set(tonight.map((x) => x.field.id)).size} field${new Set(tonight.map((x) => x.field.id)).size === 1 ? "" : "s"}`)}
                  </span>
                </span>
              </button>
            )}
            {results.map(({ field, todaySlots, next }, i) => {
              const nextLabel = next ? `${dayName(week[next.index], next.index)} ${next.time}` : null;
              return layout === "grid" ? (
                <FieldTile key={field.id} field={field} slots={todaySlots.length} next={nextLabel} say={say} eager={i < 4} />
              ) : (
                <FieldRow key={field.id} field={field} slots={todaySlots.length} next={nextLabel} say={say} eager={i < 6} />
              );
            })}
          </div>
        ) : (
          <div className="pk-empty">
            <p className="pk-empty__title">{copy.noResults}</p>
            <p className="pk-empty__sub">
              {t(
                "Try another day, a wider price band, or clear everything.",
              )}
            </p>
            <button type="button" onClick={clearFilters} className="pk-btn pk-btn--primary pk-btn--sm">
              {copy.clearFilters}
            </button>
          </div>
        )}
      </div>
    );
  }

  /* ====================================================================== */
  /* guest and plain signed in skin                                          */
  /* ====================================================================== */
  return (
    <div className="km-fields">
      {signedIn ? (
        /* ---- signed in: compact header, the directory is the page ---- */
        <section className="border-b border-[hsl(var(--kmf-line-soft))] bg-[hsl(var(--kmf-panel))]">
          <div className="mx-auto max-w-[1440px] px-[clamp(16px,3vw,36px)] pb-5 pt-[clamp(18px,2.4vw,26px)]">
            <nav aria-label="Breadcrumb" className="km-fade-up flex items-center gap-2.5 text-[13.5px] font-semibold">
              <Link href="/dashboard/player" className="text-[hsl(var(--kmf-muted))] no-underline hover:text-[hsl(var(--kmf-ink))]">
                {copy.crumbHome}
              </Link>
              <ArrowRight className="h-[15px] w-[15px] text-pitch" />
              <span className="font-bold text-pitch dark:text-[#4ade80]">{copy.crumbHere}</span>
            </nav>
            <div className="mt-3 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
              <h1
                lang="tr"
                className="km-fade-up m-0 km-display text-[clamp(32px,4vw,56px)] uppercase leading-[0.92] tracking-[0.004em] text-[hsl(var(--kmf-ink))]"
              >
                {copy.title}
              </h1>
              {/* Day and time picker: the same state the hero calendar drives. */}
              <div data-calendar className="km-fade-up flex flex-wrap items-center gap-1.5" style={{ animationDelay: "0.1s" }}>
                {week.map((d, i) => (
                  <button
                    key={d.iso}
                    type="button"
                    onClick={() => setDayIndex(i)}
                    aria-pressed={i === dayIndex}
                    className={[
                      "h-9 rounded-full border px-3 text-[12px] font-bold transition-colors",
                      i === dayIndex
                        ? "border-pitch bg-pitch text-white"
                        : "border-[hsl(var(--kmf-line))] bg-[hsl(var(--kmf-card))] text-[hsl(var(--kmf-muted))] hover:border-pitch/50",
                    ].join(" ")}
                  >
                    {i === 0 ? "Today" : d.short}
                  </button>
                ))}
                <span aria-hidden className="mx-1 h-6 w-px bg-[hsl(var(--kmf-line))]" />
                {SEGMENT_OPTIONS.map((seg) => (
                  <button
                    key={seg.value}
                    type="button"
                    onClick={() => setSegment(seg.value)}
                    aria-pressed={segment === seg.value}
                    className={[
                      "h-9 rounded-full border px-3 text-[12px] font-semibold transition-colors",
                      segment === seg.value
                        ? "border-pitch/50 bg-pitch/10 text-pitch dark:text-[#4ade80]"
                        : "border-[hsl(var(--kmf-line))] bg-[hsl(var(--kmf-card))] text-[hsl(var(--kmf-muted))] hover:border-pitch/50",
                    ].join(" ")}
                  >
                    {seg.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>
      ) : (
      /* ---- guest hero ---- */
      /* overflow-x-clip: the collage's tilted map slab projects a few pixels
         past the edge on phones, which would widen the page. */
      <section className="overflow-x-clip border-b border-[hsl(var(--kmf-line-soft))] bg-[hsl(var(--kmf-panel))]">
        <div className="mx-auto max-w-[1440px] px-[clamp(16px,3vw,36px)] pb-[clamp(34px,4vw,56px)] pt-[clamp(22px,3vw,38px)]">
          <nav aria-label="Breadcrumb" className="km-fade-up flex items-center gap-2.5 text-[13.5px] font-semibold">
            <Link href="/" className="text-[hsl(var(--kmf-muted))] no-underline hover:text-[hsl(var(--kmf-ink))]">
              {copy.crumbHome}
            </Link>
            <ArrowRight className="h-[15px] w-[15px] text-pitch" />
            <span className="font-bold text-pitch dark:text-[#4ade80]">{copy.crumbHere}</span>
          </nav>

          <div className="mt-[clamp(16px,2.4vw,28px)] grid items-center gap-[clamp(24px,4vw,56px)] [grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr))]">
            <div>
              <h1
                lang="tr"
                className="km-fade-up m-0 max-w-[560px] km-display text-[clamp(48px,5.4vw,80px)] uppercase leading-[1.05] tracking-[0.004em] text-[hsl(var(--kmf-ink))] [text-wrap:balance]"
              >
                {copy.title}
              </h1>
              <p
                className="km-fade-up m-0 mt-4 max-w-[500px] text-[16px] leading-[1.7] text-[hsl(var(--kmf-muted))] [text-wrap:pretty]"
                style={{ animationDelay: "0.12s" }}
              >
                {copy.lead}
              </p>
              {/* Phones get the same collage, arranged around a portrait photo,
                  between the lead and the buttons; the desktop one is hidden. */}
              <div data-calendar className="mx-auto mt-3 max-w-[420px] lg:hidden">
                <HeroCollage
                  dayIndex={dayIndex}
                  segment={segment}
                  monthLabel={monthLabel}
                  monthCells={monthCells}
                  onPickDay={setDayIndex}
                  onPickSegment={setSegment}
                  pin={heroPin}
                  layout="phone"
                />
              </div>

              {/* The split pill pair from the about hero (.km-btn-split). */}
              <div
                className="km-fade-up km-fields-ctas mt-3 flex gap-2.5 sm:mt-6 sm:flex-wrap sm:items-center sm:gap-3"
                style={{ animationDelay: "0.22s" }}
              >
                <Link
                  href="/login"
                  className="km-btn km-btn-split justify-between sm:w-auto sm:justify-start"
                >
                  <span className="sm:hidden">{copy.ctaBookShort}</span>
                  <span className="hidden sm:inline">{copy.ctaBook}</span>
                  <span className="km-chip" aria-hidden>→</span>
                </Link>
                <button
                  type="button"
                  onClick={scrollToResults}
                  className="km-btn km-btn-split km-btn-split-ghost justify-between sm:w-auto sm:justify-start"
                >
                  {copy.ctaBrowse}
                  <span className="km-chip" aria-hidden>→</span>
                </button>
              </div>
            </div>

            <div data-calendar className="hidden lg:block">
              <HeroCollage
                dayIndex={dayIndex}
                segment={segment}
                monthLabel={monthLabel}
                monthCells={monthCells}
                onPickDay={setDayIndex}
                onPickSegment={setSegment}
                pin={heroPin}
              />
            </div>
          </div>
        </div>
      </section>
      )}

      {/* ---- results ---- */}
      <section className="mx-auto max-w-[1440px] px-[clamp(16px,3vw,36px)] pb-14 pt-5">
        <div ref={resultsRef} className="flex flex-wrap items-end justify-between gap-x-[26px] gap-y-3.5 scroll-mt-28">
          <div className="min-w-0">
            <h2 lang="tr" className="m-0 km-display text-[clamp(26px,3vw,40px)] uppercase leading-none tracking-[-0.01em]">
              {copy.allFields}
            </h2>
            <p className="m-0 mt-2 text-[12.5px] font-semibold text-[hsl(var(--kmf-muted))]">
              {results.length} {results.length === 1 ? "field" : "fields"} ·{" "}
              <span className="text-pitch dark:text-[#4ade80]">
                {openToday} with open slots {dayIndex === 0 ? "today" : `on ${selectedDay.short}`}
                {segment !== "any" ? ` · ${segment} only` : ""}
              </span>
            </p>
          </div>

          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <div className="relative min-w-0 flex-1 sm:flex-none">
              <SearchIcon className="pointer-events-none absolute left-[13px] top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[hsl(var(--kmf-faint))]" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={copy.searchPlaceholder}
                aria-label={copy.searchPlaceholder}
                className="h-9 w-full rounded-full border border-[hsl(var(--kmf-line))] bg-[hsl(var(--kmf-card))] pl-[34px] pr-3.5 text-base font-medium sm:text-[12.5px] text-[hsl(var(--kmf-ink))] transition-all placeholder:text-[hsl(var(--kmf-faint))] focus:border-pitch-light focus:shadow-[0_0_0_3px_rgba(34,197,94,.15)] focus:outline-none sm:w-[200px] sm:focus:w-[248px]"
              />
            </div>

            <div className="hidden flex-wrap items-center gap-2 sm:flex">
              {menus.map((menu) => (
                <FilterMenu
                  key={menu.id}
                  {...menu}
                  open={openMenu === menu.id}
                  onToggle={() => setOpenMenu(openMenu === menu.id ? null : menu.id)}
                />
              ))}
            </div>
            <FilterSheet
              menus={menus}
              open={sheetOpen}
              active={filtersActive}
              onToggle={() => setSheetOpen((v) => !v)}
              onClear={clearFilters}
              label={copy.clearFilters}
            />
          </div>
        </div>

        <div className="mb-[18px] mt-4 h-px bg-[hsl(var(--kmf-line-soft))]" />

        {results.length > 0 ? (
          <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-7 sm:gap-y-[34px] sm:[grid-template-columns:repeat(auto-fill,minmax(300px,1fr))]">
            {results.map(({ field, todaySlots, next }, i) => (
              <FieldCard
                key={field.id}
                field={field}
                slots={todaySlots}
                next={next}
                onJumpDay={setDayIndex}
                say={say}
                eager={i < 4}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-[20px] border border-dashed border-[hsl(var(--kmf-line))] bg-[hsl(var(--kmf-card))] px-6 py-16 text-center">
            <p className="m-0 text-[15.5px] text-[hsl(var(--kmf-muted))]">{copy.noResults}</p>
            <button
              type="button"
              onClick={clearFilters}
              className="mt-3.5 rounded-full border border-[hsl(var(--kmf-line))] px-[18px] py-2 text-[13px] font-semibold text-[hsl(var(--kmf-ink))] hover:bg-[hsl(var(--kmf-raise))]"
            >
              {copy.clearFilters}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}

/* -------------------------------------------------------------------------- */

/**
 * Phones: one Filters button beside the search that opens every menu as rows
 * of chips, so the filters take no room until they are wanted.
 */
export function FilterSheet({
  menus, open, active, onToggle, onClear, label, embedded = false, count = 0, always = false,
}: {
  /** A menu with `values` picks many at once; one with `value` picks one. */
  menus: { id: string; title: string; value?: string; values?: string[]; options: { value: string; label: string }[]; onPick: (value: string) => void }[];
  open: boolean;
  active: boolean;
  onToggle: () => void;
  onClear: () => void;
  label: string;
  embedded?: boolean;
  /** Active filter groups, shown on the button. */
  count?: number;
  /** Show the button at every width, not only where the chip row folds. */
  always?: boolean;
}) {
  const on = embedded ? PK_CHIP_TINT : "border-pitch/50 bg-pitch/10 text-pitch dark:text-[#4ade80]";
  const off = embedded
    ? PK_CHIP_OFF
    : "border-[hsl(var(--kmf-line))] bg-[hsl(var(--kmf-card))] text-[hsl(var(--kmf-muted))]";
  const chip = embedded
    ? PK_CHIP
    : "flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-[12px] font-semibold transition-colors";
  return (
    <div className={embedded ? `relative pk-fb__sheet${always ? " pk-fb__sheet--always" : ""}` : "relative sm:hidden"} onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-label={label}
        className={`${chip} ${active || open ? on : off} ${embedded ? "!h-[46px] !w-[46px] !justify-center !px-0" : "h-9 !px-3"}`}
      >
        <SlidersIcon className={embedded ? "h-[18px] w-[18px]" : "h-3.5 w-3.5"} />
        {count > 0 ? (
          <span aria-hidden className="pk-fb__sheetbadge">{count}</span>
        ) : active ? (
          <span aria-hidden className={embedded ? "absolute right-2 top-2 h-2 w-2 rounded-full bg-[var(--pk-green)]" : "h-1.5 w-1.5 rounded-full bg-current"} />
        ) : null}
      </button>
      {open ? (
        <div
          className={[
            "km-menu-pop absolute right-0 top-[calc(100%+8px)] z-[90] grid w-[min(92vw,22rem)] gap-3.5 rounded-2xl border p-3.5",
            embedded
              ? "border-[var(--pk-line-2)] bg-[var(--pk-card)] shadow-[0_24px_54px_rgba(2,6,23,0.28)]"
              : "border-[hsl(var(--kmf-line))] bg-[hsl(var(--kmf-card))] shadow-[0_24px_54px_hsl(var(--kmf-shadow)/0.55)]",
          ].join(" ")}
        >
          {menus.map((menu) => (
            <div key={menu.id}>
              <p className={embedded ? "pk-card__meta m-0 mb-1.5" : "m-0 mb-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[hsl(var(--kmf-faint))]"}>
                {menu.title}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {menu.options.map((o) => {
                  const picked = menu.values ? menu.values.includes(o.value) : o.value === menu.value;
                  return (
                    <button
                      key={`${menu.id}-${o.value}`}
                      type="button"
                      aria-pressed={picked}
                      onClick={() => menu.onPick(o.value)}
                      className={`${chip} ${picked ? on : off}`}
                    >
                      {o.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          <div className="flex items-center justify-between gap-2 border-t border-current/10 pt-3">
            <button type="button" onClick={onClear} className={`${chip} ${off}`}>
              {label}
            </button>
            <button type="button" onClick={onToggle} className={`${chip} ${on}`}>
              <CheckIcon className="h-3.5 w-3.5" />
              Done
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function FilterMenu({
  id, title, value, options, open, onToggle, onPick, embedded = false,
}: {
  id: string;
  title: string;
  value: string;
  options: { value: string; label: string }[];
  open: boolean;
  onToggle: () => void;
  onPick: (value: string) => void;
  embedded?: boolean;
}) {
  const active = options.find((o) => o.value === value);
  const isDefault = value === "all" || value === "rec";

  if (embedded) {
    return (
      <div className="relative" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-haspopup="listbox"
          className={`${PK_CHIP} ${isDefault ? PK_CHIP_OFF : PK_CHIP_TINT}`}
        >
          {active?.label ?? title}
          <ChevronDownIcon
            className={`h-3.5 w-3.5 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
          />
        </button>

        {open ? (
          <div
            role="listbox"
            aria-label={title}
            className="km-menu-pop absolute right-0 top-[calc(100%+8px)] z-[90] min-w-[200px] rounded-2xl border border-[var(--pk-line-2)] bg-[var(--pk-card)] p-1.5 shadow-[0_24px_54px_rgba(2,6,23,0.28)]"
          >
            <p className="pk-card__meta mx-2.5 mb-[7px] mt-1">{title}</p>
            {options.map((o) => {
              const on = o.value === value;
              return (
                <button
                  key={`${id}-${o.value}`}
                  type="button"
                  role="option"
                  aria-selected={on}
                  onClick={() => { onPick(o.value); onToggle(); }}
                  className={[
                    "flex w-full items-center justify-between gap-2.5 rounded-[10px] px-2.5 py-2 text-left text-[0.8rem] font-semibold transition-colors hover:bg-[var(--pk-hover)]",
                    on ? "text-[var(--pk-green)]" : "text-[var(--pk-ink)]",
                  ].join(" ")}
                >
                  <span>{o.label}</span>
                  {on ? <Check className="h-3.5 w-3.5" /> : null}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="relative" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-haspopup="listbox"
        className={[
          "flex h-9 items-center gap-[7px] whitespace-nowrap rounded-full border px-[13px] text-[12px] font-semibold transition-colors",
          isDefault
            ? "border-[hsl(var(--kmf-line))] bg-[hsl(var(--kmf-card))] text-[hsl(var(--kmf-muted))]"
            : "border-pitch/50 bg-pitch/10 text-pitch dark:text-[#4ade80]",
          "hover:border-pitch/50",
        ].join(" ")}
      >
        {active?.label ?? title}
        <ChevronDown className={`h-3 w-3 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open ? (
        <div
          role="listbox"
          aria-label={title}
          className="km-menu-pop absolute right-0 top-[calc(100%+8px)] z-[90] min-w-[196px] rounded-2xl border border-[hsl(var(--kmf-line))] bg-[hsl(var(--kmf-card))] p-1.5 shadow-[0_24px_54px_hsl(var(--kmf-shadow)/0.55)]"
        >
          <p className="mx-2.5 mb-[7px] mt-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[hsl(var(--kmf-faint))]">
            {title}
          </p>
          {options.map((o) => {
            const on = o.value === value;
            return (
              <button
                key={`${id}-${o.value}`}
                type="button"
                role="option"
                aria-selected={on}
                onClick={() => { onPick(o.value); onToggle(); }}
                className={[
                  "flex w-full items-center justify-between gap-2.5 rounded-[10px] px-2.5 py-2 text-left text-[12.5px] font-semibold transition-colors hover:bg-[hsl(var(--kmf-raise))]",
                  on ? "text-pitch dark:text-[#4ade80]" : "text-[hsl(var(--kmf-ink))]",
                ].join(" ")}
              >
                <span>{o.label}</span>
                {on ? <CheckIcon className="h-3.5 w-3.5" /> : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

/* -------------------------------------------------------------------------- */

/** The console's photo tile: size chip, name, area and price, status and an arrow. */
/** What a console tile or row says about a field on the picked day, and in which pill tone. */
function fieldStatus(field: FieldWithWeek, slots: number, next: string | null, say: Say) {
  const paused = field.status !== "available" ? PAUSED_LABEL[field.status] : null;
  if (paused) return { label: say(paused[0]), tone: "warn", bookable: false };
  if (slots > 0) return { label: say(`${slots} open slot${slots === 1 ? "" : "s"}`), tone: "ok", bookable: true };
  if (next) return { label: say(`Next ${next}`), tone: "muted", bookable: false };
  return { label: say("Fully booked"), tone: "warn", bookable: false };
}

function FieldTile({
  field, slots, next, say, eager = false,
}: {
  field: FieldWithWeek;
  /** Open slots on the picked day. */
  slots: number;
  /** "Wed 18:00", the next open slot later in the week, when today has none. */
  next: string | null;
  say: Say;
  eager?: boolean;
}) {
  const status = fieldStatus(field, slots, next, say);
  return (
    <Link href={`/fields/${field.id}`} className="pk-ftile pk-fbt pk-onphoto">
      {field.image_url ? (
        <Image
          src={field.image_url}
          alt=""
          aria-hidden
          fill
          draggable={false}
          loading={eager ? "eager" : undefined}
          sizes="(max-width: 560px) 100vw, (max-width: 860px) 50vw, 340px"
          className="pk-fbt__img object-cover"
        />
      ) : null}
      <span aria-hidden className="pk-fbt__scrim" />
      <span className="pk-fbt__chip">{field.field_type}</span>
      <span className="pk-fbt__foot">
        <span className="pk-fbt__name">{field.name}</span>
        <span className="pk-fbt__meta">
          {field.sub_city} · {formatBirr(field.price_per_hour)}
          {say("/hr")}
        </span>
        <span className="pk-fbt__row">
          <span className={`pk-pill pk-pill--${status.tone}`}>{status.label}</span>
          <span className={`pk-fbt__go ${status.bookable ? "" : "is-dim"}`} aria-hidden>
            <ArrowUpRight className="h-[18px] w-[18px]" />
          </span>
        </span>
      </span>
    </Link>
  );
}

/** The list view's row: thumbnail, name and address, size and sub city, price and status. */
function FieldRow({
  field, slots, next, say, eager = false,
}: {
  field: FieldWithWeek;
  slots: number;
  next: string | null;
  say: Say;
  eager?: boolean;
}) {
  const status = fieldStatus(field, slots, next, say);
  return (
    <Link href={`/fields/${field.id}`} className="pk-frow">
      <span className="pk-frow__thumb">
        {field.image_url ? (
          <Image
            src={field.image_url}
            alt=""
            aria-hidden
            fill
            draggable={false}
            loading={eager ? "eager" : undefined}
            sizes="96px"
            className="object-cover"
          />
        ) : null}
      </span>
      <span className="pk-frow__body">
        <span className="pk-frow__name">{field.name}</span>
        <span className="pk-frow__addr">
          <MapPin className="h-3.5 w-3.5 flex-shrink-0" aria-hidden />
          <span>{field.location_name}</span>
        </span>
        <span className="pk-frow__tags">
          <span className="pk-frow__tag pk-frow__tag--size">{field.field_type}</span>
          <span className="pk-frow__tag">{field.sub_city}</span>
          <span className={`pk-pill pk-pill--${status.tone} pk-frow__phone`}>{status.label}</span>
        </span>
      </span>
      <span className="pk-frow__price">
        <span>
          <b>{field.price_per_hour.toLocaleString("en-US")}</b>
          <small>{say("Br/hr")}</small>
        </span>
        <span className={`pk-pill pk-pill--${status.tone}`}>{status.label}</span>
      </span>
      <span className="pk-frow__go" aria-hidden>
        <ArrowUpRight className="h-[18px] w-[18px]" />
      </span>
    </Link>
  );
}

function FieldCard({
  field, slots, next, onJumpDay, say, eager = false,
}: {
  field: FieldWithWeek;
  slots: { id: string; start_time: string }[];
  next: { index: number; time: string } | null;
  onJumpDay: (index: number) => void;
  say: Say;
  /** The first screen's cards fetch their photo with the page. */
  eager?: boolean;
}) {
  const paused = field.status !== "available" ? PAUSED_LABEL[field.status] : null;
  const pausedLine = field.status !== "available" ? PAUSED_LINE[field.status] : null;
  const chips = slots.slice(0, 3);
  const extra = slots.length - chips.length;

  return (
    <article className="km-card-in group min-w-0 transition-transform duration-200 hover:-translate-y-1">
      <Link href={`/fields/${field.id}`} className="block no-underline">
        <div className="relative aspect-[16/10] overflow-hidden rounded-[14px] border border-[hsl(var(--kmf-line))] bg-[hsl(var(--kmf-raise))]">
          {field.image_url ? (
            <Image
              src={field.image_url}
              alt=""
              aria-hidden
              fill
              draggable={false}
              loading={eager ? "eager" : undefined}
              sizes="(max-width: 640px) 50vw, 340px"
              className="object-cover transition-transform duration-[650ms] ease-[cubic-bezier(.2,.7,.3,1)] group-hover:scale-[1.08]"
            />
          ) : null}
          <span className="absolute left-2.5 top-2.5 rounded-full bg-navy/90 px-2.5 py-1 text-[11px] font-bold text-white">
            {field.field_type}
          </span>
          {paused ? (
            <span className="absolute right-2.5 top-2.5 rounded-full bg-[hsl(var(--kmf-amber-bg))] px-2.5 py-1 text-[11px] font-bold text-[var(--kmf-amber)]">
              {paused[0]}
            </span>
          ) : null}
        </div>

        <div className="px-0.5 pt-[13px]">
          <div className="flex items-center gap-2.5 text-[12px] text-[hsl(var(--kmf-faint))]">
            <span className="flex min-w-0 items-center gap-1">
              <PinIcon className="h-3 w-3 shrink-0" />
              <span className="truncate">{field.sub_city} · {field.location_name}</span>
            </span>
            {field.rating_count > 0 ? (
              <span className="flex shrink-0 items-center gap-[3px] whitespace-nowrap">
                <StarIcon className="h-3 w-3" />
                {field.rating.toFixed(1)} ({field.rating_count})
              </span>
            ) : (
              <span className="shrink-0 font-semibold text-pitch dark:text-[#4ade80]">New</span>
            )}
          </div>

          <div className="mt-[7px] flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
            <h3 className="m-0 text-[14px] font-bold leading-[1.3] text-[hsl(var(--kmf-ink))] sm:text-[17.5px]">
              {field.name}
            </h3>
            <span className="whitespace-nowrap text-[12px] font-bold text-pitch-light sm:text-[14px]">
              {field.price_per_hour.toLocaleString("en-US")} Br
              <span className="text-[11px] font-medium text-[hsl(var(--kmf-faint))]">/hr</span>
            </span>
          </div>
        </div>
      </Link>

      {/* Chips sit outside the Link so they can act without navigating. */}
      <div className="mt-2.5 flex min-h-[28px] flex-wrap items-center gap-1.5 px-0.5">
        {pausedLine ? (
          <span className="text-[12px] font-semibold text-[var(--kmf-amber)]">{pausedLine[0]}</span>
        ) : chips.length > 0 ? (
          <>
            {chips.map((s) => (
              <Link
                key={s.id}
                href={`/fields/${field.id}`}
                className="rounded-full border border-pitch-light/40 bg-pitch-light/10 px-[11px] py-[5px] text-[12px] font-bold text-pitch no-underline transition-colors hover:bg-pitch-light/20 dark:text-[#4ade80]"
              >
                {shortTime(s.start_time)}
              </Link>
            ))}
            {extra > 0 ? (
              <span className="text-[11.5px] font-semibold text-[hsl(var(--kmf-faint))]">+{extra} more</span>
            ) : null}
          </>
        ) : next ? (
          <button
            type="button"
            onClick={() => onJumpDay(next.index)}
            className="flex items-center gap-[5px] rounded-full border border-[hsl(var(--kmf-line))] px-[11px] py-[5px] text-[12px] font-semibold text-[hsl(var(--kmf-muted))] transition-colors hover:border-pitch/50 hover:text-pitch dark:hover:text-[#4ade80]"
          >
            <ClockIcon className="h-[11px] w-[11px]" />
            Next open · {next.time}
          </button>
        ) : (
          <span className="text-[12px] text-[hsl(var(--kmf-faint))]">No open slots this week</span>
        )}
      </div>

      <div className="mt-[18px] h-px bg-[hsl(var(--kmf-line-soft))]" />
    </article>
  );
}

/* ---- icons ---- */
const s2 = { fill: "none", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

function SlidersIcon({ className }: { className?: string }) {
  return <svg viewBox="0 0 24 24" className={className} stroke="currentColor" {...s2} aria-hidden><path d="M4 6h10M18 6h2M4 12h2M10 12h10M4 18h12M20 18h0" /><circle cx="16" cy="6" r="2" /><circle cx="8" cy="12" r="2" /><circle cx="18" cy="18" r="2" /></svg>;
}
function SearchIcon({ className }: { className?: string }) {
  return <svg viewBox="0 0 24 24" className={className} stroke="currentColor" {...s2} aria-hidden><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>;
}
function ChevronDown({ className }: { className?: string }) {
  return <svg viewBox="0 0 24 24" className={className} stroke="currentColor" fill="none" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m6 9 6 6 6-6" /></svg>;
}
function CheckIcon({ className }: { className?: string }) {
  return <svg viewBox="0 0 24 24" className={className} stroke="currentColor" fill="none" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M20 6 9 17l-5-5" /></svg>;
}
function ArrowRight({ className }: { className?: string }) {
  return <svg viewBox="0 0 24 24" className={className} stroke="currentColor" fill="none" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></svg>;
}
function PinIcon({ className }: { className?: string }) {
  return <svg viewBox="0 0 24 24" className={className} stroke="currentColor" {...s2} aria-hidden><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" /><circle cx="12" cy="10" r="3" /></svg>;
}
function ClockIcon({ className }: { className?: string }) {
  return <svg viewBox="0 0 24 24" className={className} stroke="currentColor" {...s2} aria-hidden><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>;
}
function StarIcon({ className }: { className?: string }) {
  return <svg viewBox="0 0 24 24" className={className} fill="var(--kmf-star)" stroke="var(--kmf-star)" strokeWidth={1} aria-hidden><path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.12 2.12 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.12 2.12 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.12 2.12 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.12 2.12 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.12 2.12 0 0 0 1.597-1.16z" /></svg>;
}
