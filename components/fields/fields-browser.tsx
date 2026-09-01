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
// the pk tokens, where the filter bar is a card, the day and time picks are
// pill chips and every field is a card with a Book pill.
//
// Copy arrives already translated from the server component, which is where
// getServerT lives. The console skin translates its own chrome, because that
// text never reaches the guest page.
// ---------------------------------------------------------------------------

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  CalendarDays,
  Check,
  ChevronDown as ChevronDownIcon,
  Clock,
  MapPin,
  RotateCcw,
  Search,
  Star,
} from "lucide-react";
import { HeroCollage } from "./hero-collage";
import { HeroMobile } from "./hero-mobile";
import type { MapField } from "./km-map";
import type { FieldWithWeek } from "@/lib/data/fields";
import {
  bookableWeek,
  byDate,
  describeDay,
  inSegment,
  shortTime,
  type DayCell,
  type Segment,
} from "@/lib/fields/availability";
import { useLanguage } from "@/lib/i18n";
import { formatBirr } from "@/lib/utils";
import { FIELD_TYPES, SUB_CITIES } from "@/types/database";

export type BrowserCopy = {
  crumbHome: string;
  crumbHere: string;
  title: string;
  lead: string;
  ctaBook: string;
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
};

/** Translate only inside the console; the guest page keeps its English literals. */
type Say = (en: string, am: string) => string;

const SEGMENT_OPTIONS: { value: Segment; label: string; am: string }[] = [
  { value: "any", label: "Any time", am: "ማንኛውም ሰዓት" },
  { value: "morning", label: "Morning", am: "ጠዋት" },
  { value: "afternoon", label: "Afternoon", am: "ከሰዓት" },
  { value: "evening", label: "Evening", am: "ማታ" },
];

type SortKey = "rec" | "near" | "open" | "cheap" | "dear" | "rated";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const AM_DAYS = ["እሁድ", "ሰኞ", "ማክሰኞ", "ረቡዕ", "ሐሙስ", "ዓርብ", "ቅዳሜ"];

/** Roughly the middle of Addis, for the distance sort. */
const CITY_CENTRE = { lat: 9.0105, lng: 38.7617 };

const PAUSED_LABEL: Record<string, [string, string]> = {
  out_of_service: ["Maintenance", "ጥገና"],
  under_construction: ["Under construction", "በግንባታ ላይ"],
  booked: ["Fully booked", "ሙሉ በሙሉ ተይዟል"],
};
const PAUSED_LINE: Record<string, [string, string]> = {
  out_of_service: ["Under maintenance, bookings paused", "በጥገና ላይ፣ ማስያዝ ቆሟል"],
  under_construction: ["Being built, not bookable yet", "በግንባታ ላይ፣ ገና አይያዝም"],
  booked: ["Block-booked, not bookable right now", "በጅምላ ተይዟል፣ አሁን አይያዝም"],
};
/** Console wording that departs from the guest literal, which stays verbatim. */
const PAUSED_LINE_CONSOLE: Record<string, string> = {
  booked: "Block booked, not bookable right now",
};

const priceLabel = (price: number) =>
  price >= 1000 ? `${Math.round(price / 100) / 10}k` : String(price);

/* ---- console chip styles ---- */
const PK_CHIP =
  "inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-[0.78rem] font-bold transition-colors";
const PK_CHIP_OFF =
  "border-[var(--pk-line-2)] bg-[var(--pk-input)] text-[var(--pk-muted)] hover:border-[rgba(34,197,94,0.4)] hover:text-[var(--pk-green)]";
const PK_CHIP_SOLID = "border-[var(--pk-green)] bg-[var(--pk-green)] text-white";
const PK_CHIP_TINT = "border-[var(--pk-green)] bg-[var(--pk-active)] text-[var(--pk-green)]";

export function FieldsBrowser({
  fields,
  todayIso,
  copy,
  signedIn = false,
  embedded = false,
  initialQuery = "",
}: FieldsBrowserProps) {
  const { t, lang } = useLanguage();
  const say: Say = (en, am) => (embedded ? t(en, am) : en);

  const [query, setQuery] = useState(initialQuery);
  const [area, setArea] = useState("all");
  const [size, setSize] = useState("all");
  const [band, setBand] = useState("all");
  const [minRating, setMinRating] = useState("all");
  const [sort, setSort] = useState<SortKey>("rec");
  const [dayIndex, setDayIndex] = useState(0);
  const [segment, setSegment] = useState<Segment>("any");
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  // The console's header search lands on this same route with a new ?q=, and
  // the mounted browser survives that navigation, so the seed is applied
  // again on every change rather than read once.
  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  // Scroll position drives the collage parallax (see .km-orb inline translate).
  // The console has no collage, so it leaves the document alone.
  useEffect(() => {
    if (embedded) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const onScroll = () =>
      document.documentElement.style.setProperty("--ksy", String(window.scrollY));
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [embedded]);

  // One click anywhere outside closes any open dropdown.
  useEffect(() => {
    if (!openMenu) return;
    const close = () => setOpenMenu(null);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, [openMenu]);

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

    const distance = (f: FieldWithWeek) => {
      if (f.latitude == null || f.longitude == null) return Number.POSITIVE_INFINITY;
      const dx = f.latitude - CITY_CENTRE.lat;
      const dy = f.longitude - CITY_CENTRE.lng;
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
  }, [enriched, query, area, size, band, minRating, sort]);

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
    if (i === 0) return say("Today", "ዛሬ");
    return embedded && lang === "am" ? AM_DAYS[d.weekday] : d.short;
  };

  const menus = [
    {
      id: "area", title: embedded ? t("Sub city", "ክፍለ ከተማ") : "Sub-city", value: area, onPick: setArea,
      options: [
        { value: "all", label: embedded ? t("All sub cities", "ሁሉም ክፍለ ከተሞች") : "All sub-cities" },
        ...SUB_CITIES.map((c) => ({ value: c, label: c })),
      ],
    },
    {
      id: "size", title: say("Field size", "የሜዳ መጠን"), value: size, onPick: setSize,
      options: [
        { value: "all", label: say("Any size", "ማንኛውም መጠን") },
        ...FIELD_TYPES.map((ty) => {
          const side = Number(ty.split("v")[0]);
          const word =
            side <= 5 ? say("small", "ትንሽ") : side <= 8 ? say("medium", "መካከለኛ") : say("large", "ትልቅ");
          return { value: ty, label: `${ty} ${word}` };
        }),
      ],
    },
    {
      id: "band", title: say("Price", "ዋጋ"), value: band, onPick: setBand,
      options: [
        { value: "all", label: say("Any price", "ማንኛውም ዋጋ") },
        { value: "under", label: say("Under 1,000 Br", "ከ1,000 ብር በታች") },
        { value: "mid", label: say("1,000 to 1,400 Br", "ከ1,000 እስከ 1,400 ብር") },
        { value: "over", label: say("Over 1,400 Br", "ከ1,400 ብር በላይ") },
      ],
    },
    {
      id: "rating", title: say("Rating", "ደረጃ"), value: minRating, onPick: setMinRating,
      options: [
        { value: "all", label: say("Any rating", "ማንኛውም ደረጃ") },
        { value: "4.5", label: say("4.5 and up", "4.5 እና ከዚያ በላይ") },
        { value: "4", label: say("4.0 and up", "4.0 እና ከዚያ በላይ") },
        { value: "3.5", label: say("3.5 and up", "3.5 እና ከዚያ በላይ") },
        { value: "new", label: say("New fields", "አዲስ ሜዳዎች") },
      ],
    },
    {
      id: "sort", title: say("Sort by", "ደርድር"), value: sort, onPick: (v: string) => setSort(v as SortKey),
      options: [
        { value: "rec", label: say("Recommended", "የሚመከር") },
        { value: "near", label: say("Closest to centre", "ወደ መሃል ቅርብ") },
        { value: "open", label: say("Most open slots", "ብዙ ክፍት ሰዓት") },
        { value: "cheap", label: say("Cheap to expensive", "ከርካሽ ወደ ውድ") },
        { value: "dear", label: say("Expensive to cheap", "ከውድ ወደ ርካሽ") },
        { value: "rated", label: say("Top rated", "ከፍተኛ ደረጃ") },
      ],
    },
  ];

  /* ====================================================================== */
  /* console skin                                                            */
  /* ====================================================================== */
  if (embedded) {
    const segmentLabel = SEGMENT_OPTIONS.find((s) => s.value === segment);
    const countLine = t(
      `${results.length} ${results.length === 1 ? "field" : "fields"}`,
      `${results.length} ${results.length === 1 ? "ሜዳ" : "ሜዳዎች"}`,
    );
    const whenLine =
      dayIndex === 0
        ? t("today", "ዛሬ")
        : t(`on ${selectedDay.short}`, `በ${AM_DAYS[selectedDay.weekday]}`);
    const openLine = t(
      `${openToday} with open slots ${whenLine}`,
      `${openToday} ${whenLine} ክፍት ሰዓት ያላቸው`,
    );
    const onlyLine =
      segment !== "any" && segmentLabel
        ? ` · ${t(`${segmentLabel.label.toLowerCase()} only`, `${segmentLabel.am} ብቻ`)}`
        : "";

    return (
      <div className="flex flex-col gap-5">
        {/* ---- day, time and filters ---- */}
        <section className="pk-card">
          <div className="pk-card__head pk-card__head--between">
            <div>
              <span className="pk-card__icon">
                <CalendarDays className="h-4 w-4" />
              </span>
              <div>
                <h2 className="pk-card__title">{t("Pick a day", "ቀን ይምረጡ")}</h2>
                <p className="pk-card__desc">
                  {t(
                    "Open slots follow the day and time you pick.",
                    "ክፍት ሰዓቶች በመረጡት ቀን እና ሰዓት ይለወጣሉ።",
                  )}
                </p>
              </div>
            </div>
            {filtersActive && (
              <button type="button" onClick={clearFilters} className="pk-ghostbtn">
                <RotateCcw className="h-3.5 w-3.5" />
                {copy.clearFilters}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {week.map((d, i) => {
              const on = i === dayIndex;
              return (
                <button
                  key={d.iso}
                  type="button"
                  onClick={() => setDayIndex(i)}
                  aria-pressed={on}
                  title={d.label}
                  className={`${PK_CHIP} ${on ? PK_CHIP_SOLID : PK_CHIP_OFF}`}
                >
                  {dayName(d, i)}
                  <span
                    className={[
                      "rounded-full px-1.5 text-[0.62rem] font-bold leading-4",
                      on ? "bg-white/20 text-white" : "bg-[var(--pk-active)] text-[var(--pk-green)]",
                    ].join(" ")}
                  >
                    {openByDay[i]}
                  </span>
                </button>
              );
            })}
            <span aria-hidden className="mx-1 h-6 w-px bg-[var(--pk-line-2)]" />
            {SEGMENT_OPTIONS.map((seg) => {
              const on = segment === seg.value;
              return (
                <button
                  key={seg.value}
                  type="button"
                  onClick={() => setSegment(seg.value)}
                  aria-pressed={on}
                  className={`${PK_CHIP} ${on ? PK_CHIP_TINT : PK_CHIP_OFF}`}
                >
                  {t(seg.label, seg.am)}
                </button>
              );
            })}
          </div>

          <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-[var(--pk-line)] pt-3.5">
            <label className="relative min-w-[200px] flex-1 sm:w-[240px] sm:flex-none">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--pk-faint)]" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={copy.searchPlaceholder}
                aria-label={copy.searchPlaceholder}
                className="h-9 w-full rounded-full border border-[var(--pk-line-2)] bg-[var(--pk-input)] pl-9 pr-3.5 text-[0.8rem] font-medium text-[var(--pk-ink)] outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-[var(--pk-faint)] focus:border-[rgba(34,197,94,0.6)] focus:shadow-[0_0_0_3px_rgba(34,197,94,0.15)]"
              />
            </label>
            {menus.map((menu) => (
              <FilterMenu
                key={menu.id}
                {...menu}
                embedded
                open={openMenu === menu.id}
                onToggle={() => setOpenMenu(openMenu === menu.id ? null : menu.id)}
              />
            ))}
          </div>
        </section>

        {/* ---- results ---- */}
        <div ref={resultsRef} className="flex flex-wrap items-center justify-between gap-2 px-1 scroll-mt-20">
          <p className="m-0 text-[0.8rem] font-semibold text-[var(--pk-muted)]">
            {countLine} ·{" "}
            <span className="text-[var(--pk-green)]">{openLine}</span>
            {onlyLine}
          </p>
          <p className="pk-card__meta m-0">
            {new Date(`${selectedDay.iso}T12:00:00Z`).toLocaleDateString(
              lang === "am" ? "am-ET" : "en-US",
              { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" },
            )}
          </p>
        </div>

        {results.length > 0 ? (
          <div className="grid gap-5 [grid-template-columns:repeat(auto-fill,minmax(280px,1fr))]">
            {results.map(({ field, todaySlots, next }) => (
              <FieldCard
                key={field.id}
                field={field}
                slots={todaySlots}
                next={next}
                onJumpDay={setDayIndex}
                embedded
                say={say}
              />
            ))}
          </div>
        ) : (
          <div className="pk-empty">
            <p className="pk-empty__title">{copy.noResults}</p>
            <p className="pk-empty__sub">
              {t(
                "Try another day, a wider price band, or clear everything.",
                "ሌላ ቀን፣ ሰፊ የዋጋ ክልል ይሞክሩ፣ ወይም ሁሉንም ያጽዱ።",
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
              <div className="km-fade-up flex flex-wrap items-center gap-1.5" style={{ animationDelay: "0.1s" }}>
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
      <section className="border-b border-[hsl(var(--kmf-line-soft))] bg-[hsl(var(--kmf-panel))]">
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
                className="km-fade-up m-0 max-w-[560px] km-display text-[clamp(48px,5.4vw,80px)] uppercase leading-[0.9] tracking-[0.004em] text-[hsl(var(--kmf-ink))] [text-wrap:balance]"
              >
                {copy.title}
              </h1>
              <p
                className="km-fade-up m-0 mt-4 max-w-[500px] text-[16px] leading-[1.7] text-[hsl(var(--kmf-muted))] [text-wrap:pretty]"
                style={{ animationDelay: "0.12s" }}
              >
                {copy.lead}
              </p>
              {/* Phones get the swipe carousel here, between the lead and the
                  buttons; the collage in the next column is hidden for them. */}
              <div className="mt-6 lg:hidden">
                <HeroMobile
                  week={week}
                  dayIndex={dayIndex}
                  segment={segment}
                  monthLabel={monthLabel}
                  onPickDay={setDayIndex}
                  onPickSegment={setSegment}
                  onBrowse={scrollToResults}
                  pin={heroPin}
                  ctaLabel={copy.ctaSeeOpen}
                />
              </div>

              <div
                className="km-fade-up mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2.5"
                style={{ animationDelay: "0.22s" }}
              >
                <Link
                  href="/login"
                  className="flex w-full items-center justify-center rounded-full border border-white/30 bg-[linear-gradient(180deg,rgba(255,255,255,.25),rgba(255,255,255,0)_46%),linear-gradient(180deg,#1db457,#15803d)] px-[30px] py-[14px] text-[14px] font-bold text-white no-underline shadow-[0_0_24px_rgba(34,197,94,.38),0_12px_30px_rgba(22,163,74,.3),inset_0_1px_0_rgba(255,255,255,.45),inset_0_-9px_16px_rgba(0,0,0,.28)] transition-transform hover:-translate-y-0.5 hover:text-white sm:w-auto"
                >
                  {copy.ctaBook}
                </Link>
                <button
                  type="button"
                  onClick={scrollToResults}
                  className="flex w-full items-center justify-center rounded-full border border-[hsl(var(--kmf-line))] bg-[hsl(var(--kmf-card))] px-[26px] py-[14px] text-[14px] font-bold text-[hsl(var(--kmf-ink))] transition-transform hover:-translate-y-0.5 sm:w-auto sm:bg-[hsl(var(--kmf-raise))]"
                >
                  {copy.ctaBrowse}
                </button>
              </div>
            </div>

            <div className="hidden lg:block">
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
        <div ref={resultsRef} className="flex flex-wrap items-end justify-between gap-x-[26px] gap-y-3.5 scroll-mt-20">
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

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <SearchIcon className="pointer-events-none absolute left-[13px] top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[hsl(var(--kmf-faint))]" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={copy.searchPlaceholder}
                aria-label={copy.searchPlaceholder}
                className="h-9 w-[200px] rounded-full border border-[hsl(var(--kmf-line))] bg-[hsl(var(--kmf-card))] pl-[34px] pr-3.5 text-[12.5px] font-medium text-[hsl(var(--kmf-ink))] transition-all placeholder:text-[hsl(var(--kmf-faint))] focus:w-[248px] focus:border-pitch-light focus:shadow-[0_0_0_3px_rgba(34,197,94,.15)] focus:outline-none"
              />
            </div>

            {menus.map((menu) => (
              <FilterMenu
                key={menu.id}
                {...menu}
                open={openMenu === menu.id}
                onToggle={() => setOpenMenu(openMenu === menu.id ? null : menu.id)}
              />
            ))}
          </div>
        </div>

        <div className="mb-[18px] mt-4 h-px bg-[hsl(var(--kmf-line-soft))]" />

        {results.length > 0 ? (
          <div className="grid gap-x-7 gap-y-[34px] [grid-template-columns:repeat(auto-fill,minmax(300px,1fr))]">
            {results.map(({ field, todaySlots, next }) => (
              <FieldCard
                key={field.id}
                field={field}
                slots={todaySlots}
                next={next}
                onJumpDay={setDayIndex}
                say={say}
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

function FieldCard({
  field, slots, next, onJumpDay, say, embedded = false,
}: {
  field: FieldWithWeek;
  slots: { id: string; start_time: string }[];
  next: { index: number; time: string } | null;
  onJumpDay: (index: number) => void;
  say: Say;
  embedded?: boolean;
}) {
  const paused = field.status !== "available" ? PAUSED_LABEL[field.status] : null;
  const pausedLine = field.status !== "available" ? PAUSED_LINE[field.status] : null;
  const chips = slots.slice(0, 3);
  const extra = slots.length - chips.length;

  if (embedded) {
    const bookable = !pausedLine && chips.length > 0;
    return (
      <article className="pk-card group flex min-w-0 flex-col overflow-hidden !p-0 transition-colors duration-200 hover:border-[rgba(34,197,94,0.4)]">
        <Link href={`/fields/${field.id}`} className="block no-underline">
          <div className="relative aspect-[16/10] overflow-hidden bg-[var(--pk-input)]">
            {field.image_url ? (
              <Image
                src={field.image_url}
                alt=""
                aria-hidden
                fill
                sizes="(max-width: 768px) 100vw, 340px"
                className="object-cover transition-transform duration-[650ms] ease-[cubic-bezier(.2,.7,.3,1)] group-hover:scale-[1.06]"
              />
            ) : null}
            <span className="absolute left-3 top-3 rounded-full bg-[rgba(11,18,32,0.82)] px-2.5 py-1 text-[0.68rem] font-bold text-white">
              {field.field_type}
            </span>
            {paused ? (
              <span className="pk-badge pk-badge--warning absolute right-3 top-3 !bg-[var(--pk-card)]">
                {say(paused[0], paused[1])}
              </span>
            ) : null}
          </div>

          <div className="px-4 pt-3.5">
            <div className="flex items-center gap-2.5 text-[0.74rem] text-[var(--pk-faint)]">
              <span className="flex min-w-0 items-center gap-1">
                <MapPin className="h-3 w-3 shrink-0" />
                <span className="truncate">{field.sub_city} · {field.location_name}</span>
              </span>
              {field.rating_count > 0 ? (
                <span className="flex shrink-0 items-center gap-[3px] whitespace-nowrap">
                  <Star className="h-3 w-3 fill-current text-[#f59e0b]" />
                  {field.rating.toFixed(1)} ({field.rating_count})
                </span>
              ) : (
                <span className="shrink-0 font-semibold text-[var(--pk-green)]">{say("New", "አዲስ")}</span>
              )}
            </div>

            <div className="mt-1.5 flex items-baseline justify-between gap-3">
              <h3 className="m-0 text-[1.02rem] font-bold leading-[1.3] text-[var(--pk-ink-2)]">
                {field.name}
              </h3>
              <span className="whitespace-nowrap text-[0.9rem] font-bold text-[var(--pk-green)]">
                {formatBirr(field.price_per_hour)}
                <span className="text-[0.68rem] font-medium text-[var(--pk-faint)]">{say("/hr", "/ሰዓት")}</span>
              </span>
            </div>
          </div>
        </Link>

        {/* Chips sit outside the Link so they can act without navigating. */}
        <div className="mt-auto flex items-center justify-between gap-3 px-4 pb-4 pt-3">
          <div className="flex min-h-[28px] min-w-0 flex-wrap items-center gap-1.5">
            {pausedLine ? (
              <span className="text-[0.75rem] font-semibold text-[#b45309] dark:text-[#fbbf24]">
                {say(PAUSED_LINE_CONSOLE[field.status] ?? pausedLine[0], pausedLine[1])}
              </span>
            ) : chips.length > 0 ? (
              <>
                {chips.map((s) => (
                  <Link
                    key={s.id}
                    href={`/fields/${field.id}`}
                    className="rounded-full border border-[rgba(34,197,94,0.35)] bg-[var(--pk-active)] px-2.5 py-1 text-[0.72rem] font-bold text-[var(--pk-green)] no-underline transition-colors hover:border-[var(--pk-green)]"
                  >
                    {shortTime(s.start_time)}
                  </Link>
                ))}
                {extra > 0 ? (
                  <span className="text-[0.7rem] font-semibold text-[var(--pk-faint)]">
                    {say(`+${extra} more`, `+${extra} ተጨማሪ`)}
                  </span>
                ) : null}
              </>
            ) : next ? (
              <button
                type="button"
                onClick={() => onJumpDay(next.index)}
                className={`${PK_CHIP} ${PK_CHIP_OFF} !h-8 !px-3 !text-[0.72rem]`}
              >
                <Clock className="h-3 w-3" />
                {say("Next open", "ቀጣይ ክፍት")} · {next.time}
              </button>
            ) : (
              <span className="text-[0.75rem] text-[var(--pk-faint)]">
                {say("No open slots this week", "በዚህ ሳምንት ክፍት ሰዓት የለም")}
              </span>
            )}
          </div>
          {bookable ? (
            <Link href={`/fields/${field.id}`} className="pk-btn pk-btn--primary pk-btn--sm shrink-0">
              {say("Book", "ያስይዙ")}
            </Link>
          ) : (
            <Link href={`/fields/${field.id}`} className="pk-ghostbtn shrink-0 !px-3.5 !py-[0.45rem] !text-[0.78rem]">
              {say("View", "ይመልከቱ")}
            </Link>
          )}
        </div>
      </article>
    );
  }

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
              sizes="(max-width: 768px) 100vw, 340px"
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

          <div className="mt-[7px] flex items-baseline justify-between gap-3">
            <h3 className="m-0 text-[17.5px] font-bold leading-[1.3] text-[hsl(var(--kmf-ink))]">
              {field.name}
            </h3>
            <span className="whitespace-nowrap text-[14px] font-bold text-pitch-light">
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
