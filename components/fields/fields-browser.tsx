"use client";

// ---------------------------------------------------------------------------
// FieldsBrowser - the /fields directory.
//
// The whole week ships with the page, so changing day, time-of-day, or any
// filter re-derives the cards instantly with no round trip. The hero calendar
// and the filter bar write to the same state the cards read.
//
// Copy arrives already translated from the server component, which is where
// getServerT lives.
// ---------------------------------------------------------------------------

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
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
  type Segment,
} from "@/lib/fields/availability";
import { SUB_CITIES } from "@/types/database";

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
  /** Signed-in players skip the guest hero: the directory comes first. */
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

const SEGMENT_OPTIONS: { value: Segment; label: string }[] = [
  { value: "any", label: "Any time" },
  { value: "morning", label: "Morning" },
  { value: "afternoon", label: "Afternoon" },
  { value: "evening", label: "Evening" },
];

type SortKey = "rec" | "near" | "open" | "cheap" | "dear" | "rated";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** Roughly the middle of Addis, for the distance sort. */
const CITY_CENTRE = { lat: 9.0105, lng: 38.7617 };

const PAUSED_LABEL: Record<string, string> = {
  out_of_service: "Maintenance",
  under_construction: "Under construction",
  booked: "Fully booked",
};
const PAUSED_LINE: Record<string, string> = {
  out_of_service: "Under maintenance, bookings paused",
  under_construction: "Being built, not bookable yet",
  booked: "Block-booked, not bookable right now",
};

const priceLabel = (price: number) =>
  price >= 1000 ? `${Math.round(price / 100) / 10}k` : String(price);

export function FieldsBrowser({
  fields,
  todayIso,
  copy,
  signedIn = false,
  embedded = false,
  initialQuery = "",
}: FieldsBrowserProps) {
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

  // Scroll position drives the collage parallax (see .km-orb inline translate).
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const onScroll = () =>
      document.documentElement.style.setProperty("--ksy", String(window.scrollY));
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // One outside-click closes any open dropdown.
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

  /** Every field with the slots that survive the day + time-of-day pick. */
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

  const clearFilters = () => {
    setQuery(""); setArea("all"); setSize("all");
    setBand("all"); setMinRating("all"); setSort("rec");
  };

  const menus = [
    {
      id: "area", title: "Sub-city", value: area, onPick: setArea,
      options: [
        { value: "all", label: "All sub-cities" },
        ...SUB_CITIES.map((c) => ({ value: c, label: c })),
      ],
    },
    {
      id: "size", title: "Field size", value: size, onPick: setSize,
      options: [
        { value: "all", label: "Any size" },
        { value: "5v5", label: "5v5 small" },
        { value: "7v7", label: "7v7 medium" },
        { value: "11v11", label: "11v11 large" },
      ],
    },
    {
      id: "band", title: "Price", value: band, onPick: setBand,
      options: [
        { value: "all", label: "Any price" },
        { value: "under", label: "Under 1,000 Br" },
        { value: "mid", label: "1,000 to 1,400 Br" },
        { value: "over", label: "Over 1,400 Br" },
      ],
    },
    {
      id: "rating", title: "Rating", value: minRating, onPick: setMinRating,
      options: [
        { value: "all", label: "Any rating" },
        { value: "4.5", label: "4.5 and up" },
        { value: "4", label: "4.0 and up" },
        { value: "3.5", label: "3.5 and up" },
        { value: "new", label: "New fields" },
      ],
    },
    {
      id: "sort", title: "Sort by", value: sort, onPick: (v: string) => setSort(v as SortKey),
      options: [
        { value: "rec", label: "Recommended" },
        { value: "near", label: "Closest to centre" },
        { value: "open", label: "Most open slots" },
        { value: "cheap", label: "Cheap to expensive" },
        { value: "dear", label: "Expensive to cheap" },
        { value: "rated", label: "Top rated" },
      ],
    },
  ];

  return (
    <div className={`km-fields ${embedded ? "km-fields--embedded" : ""}`}>
      {signedIn ? (
        /* ---- signed-in: compact header, the directory is the page ---- */
        <section
          className={
            embedded
              ? ""
              : "border-b border-[hsl(var(--kmf-line-soft))] bg-[hsl(var(--kmf-panel))]"
          }
        >
          <div
            className={
              embedded
                ? ""
                : "mx-auto max-w-[1440px] px-[clamp(16px,3vw,36px)] pb-5 pt-[clamp(18px,2.4vw,26px)]"
            }
          >
            {!embedded && (
            <nav aria-label="Breadcrumb" className="km-fade-up flex items-center gap-2.5 text-[13.5px] font-semibold">
              <Link href="/dashboard/player" className="text-[hsl(var(--kmf-muted))] no-underline hover:text-[hsl(var(--kmf-ink))]">
                {copy.crumbHome}
              </Link>
              <ArrowRight className="h-[15px] w-[15px] text-pitch" />
              <span className="font-bold text-pitch dark:text-[#4ade80]">{copy.crumbHere}</span>
            </nav>
            )}
            <div
              className={`flex flex-wrap items-end justify-between gap-x-8 gap-y-4 ${embedded ? "" : "mt-3"}`}
            >
              {!embedded && (
              <h1
                lang="tr"
                className="km-fade-up m-0 km-display text-[clamp(32px,4vw,56px)] uppercase leading-[0.92] tracking-[0.004em] text-[hsl(var(--kmf-ink))]"
              >
                {copy.title}
              </h1>
              )}
              {/* Day + time-of-day picker: the same state the hero calendar drives. */}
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
      <section
        className={
          embedded ? "" : "mx-auto max-w-[1440px] px-[clamp(16px,3vw,36px)] pb-14 pt-5"
        }
      >
        <div ref={resultsRef} className="flex flex-wrap items-end justify-between gap-x-[26px] gap-y-3.5 scroll-mt-20">
          <div className="min-w-0">
            {!embedded && (
            <h2 lang="tr" className="m-0 km-display text-[clamp(26px,3vw,40px)] uppercase leading-none tracking-[-0.01em]">
              {copy.allFields}
            </h2>
            )}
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
  id, title, value, options, open, onToggle, onPick,
}: {
  id: string;
  title: string;
  value: string;
  options: { value: string; label: string }[];
  open: boolean;
  onToggle: () => void;
  onPick: (value: string) => void;
}) {
  const active = options.find((o) => o.value === value);
  const isDefault = value === "all" || value === "rec";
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
  field, slots, next, onJumpDay,
}: {
  field: FieldWithWeek;
  slots: { id: string; start_time: string }[];
  next: { index: number; time: string } | null;
  onJumpDay: (index: number) => void;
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
              sizes="(max-width: 768px) 100vw, 340px"
              className="object-cover transition-transform duration-[650ms] ease-[cubic-bezier(.2,.7,.3,1)] group-hover:scale-[1.08]"
            />
          ) : null}
          <span className="absolute left-2.5 top-2.5 rounded-full bg-navy/90 px-2.5 py-1 text-[11px] font-bold text-white">
            {field.field_type}
          </span>
          {paused ? (
            <span className="absolute right-2.5 top-2.5 rounded-full bg-[hsl(var(--kmf-amber-bg))] px-2.5 py-1 text-[11px] font-bold text-[var(--kmf-amber)]">
              {paused}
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
          <span className="text-[12px] font-semibold text-[var(--kmf-amber)]">{pausedLine}</span>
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
