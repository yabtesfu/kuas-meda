"use client";

import Image, { type ImageLoader } from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { PlaceFilter } from "@/components/places/place-filter";
import { fieldInPlace, fieldPlace, placeText, placeValueLabel } from "@/lib/locations";
import {
  ArrowDownAZ,
  ArrowDownWideNarrow,
  ArrowRight,
  ArrowUpRight,
  ArrowUpWideNarrow,
  Award,
  Banknote,
  Bike,
  CalendarCheck,
  CalendarDays,
  CalendarRange,
  CalendarSearch,
  Car,
  Check,
  ChevronDown,
  ClipboardList,
  Clock,
  Coins,
  Crown,
  Footprints,
  Gem,
  LayoutGrid,
  LocateFixed,
  CalendarX2,
  RotateCcw,
  DoorOpen,
  Map as MapIcon,
  MapPin,
  Medal,
  Moon,
  Navigation,
  Route,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  Sun,
  Sunrise,
  ThumbsUp,
  Trophy,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import type { FieldWithWeek } from "@/lib/data/fields";
import {
  bookableWeek,
  describeDay,
  inSegment,
  shortTime,
  type Segment,
} from "@/lib/fields/availability";
import { useT } from "@/lib/i18n";
import { comparePrice, fieldPhoto, fieldSizes, formatBirr, hasPrice, takesSize } from "@/lib/utils";
import { FIELD_TYPES } from "@/types/database";
import styles from "./fields-guest.module.css";

// How close to the top of the window the mouse has to come before the hidden header slides back.
const PEEK_EDGE = 14;

const huddleLoader: ImageLoader = ({ src, width }) =>
  width <= 800 ? src.replace(/\.webp$/, "-800.webp") : src;

/* ---- hero particles: lanes rise through the hero, dots sway and twinkle ---- */

type Particle = { orb: boolean; style: CSSProperties };

// Seeded, and rounded to two places, so the server and the browser draw the
// same 40 and hydration agrees. CSS shows 24 on a phone and 32 below 1100px.
const PARTICLES: Particle[] = (() => {
  let seed = 20261118;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const r2 = (n: number) => Math.round(n * 100) / 100;
  const out: Particle[] = [];
  for (let i = 0; i < 40; i++) {
    const orb = i % 13 === 0;
    const size = orb ? 90 + rnd() * 120 : rnd() < 0.7 ? 2 + rnd() * 3 : 5 + rnd() * 5;
    const d = orb ? 34 + rnd() * 22 : 11 + rnd() * 17;
    const delay = -rnd() * d;
    const tone = rnd();
    const o = orb ? 0.16 + rnd() * 0.16 : 0.35 + rnd() * 0.6;
    const x = 2 + rnd() * 96;
    const y = 6 + rnd() * 86;
    const sway = orb ? 40 + rnd() * 70 : 8 + rnd() * 34;
    const sd = 3 + rnd() * 5;
    out.push({
      orb,
      style: {
        "--x": `${r2(x)}%`,
        "--y": `${r2(y)}%`,
        "--s": `${r2(size)}px`,
        "--o": r2(o),
        "--d": `${r2(d)}s`,
        "--delay": `${r2(delay)}s`,
        "--sx": `${r2(sway)}px`,
        "--sd": `${r2(orb ? sd * 3 : sd)}s`,
        "--c": tone < 0.5 ? "255, 255, 255" : tone < 0.82 ? "187, 247, 208" : "74, 222, 128",
      } as CSSProperties,
    });
  }
  return out;
})();

/* ---- filters ---- */

type Sort = "rec" | "dist" | "price" | "dear" | "rating" | "open" | "name";
type When = "all" | "today" | "tomorrow" | "weekend" | "pick";

type Filters = {
  sub: string;
  dist: string;
  when: When;
  pickDate: string;
  part: Segment;
  size: string;
  price: string;
  rating: string;
  sort: Sort;
  openOnly: boolean;
};

const NO_FILTERS: Filters = {
  sub: "all",
  dist: "all",
  when: "all",
  pickDate: "",
  part: "any",
  size: "all",
  price: "all",
  rating: "all",
  sort: "rec",
  openOnly: false,
};

type MenuKey = "sub" | "dist" | "when" | "part" | "size" | "price" | "rating" | "sort";

// Each filter option wears an icon on a two colour chip. The hues only
// tell the options apart; selection is still marked in pitch green.
// Each filter keeps its own hue on its pill's chip; hues label the filters, pitch green stays the accent.
const PILL_HUES: Record<string, string> = {
  when: "14, 165, 233",
  part: "245, 158, 11",
  open: "16, 185, 129",
  near: "59, 130, 246",
  size: "101, 163, 13",
  price: "234, 88, 12",
  sub: "225, 29, 72",
  rating: "202, 138, 4",
  sort: "13, 148, 136",
};

const OPTION_ICONS: Record<MenuKey, Record<string, LucideIcon> & { _: LucideIcon }> = {
  sub: { all: MapIcon, near: LocateFixed, _: MapPin },
  dist: { all: Route, "2": Footprints, "5": Bike, "10": Car, _: Route },
  when: { all: CalendarDays, today: Sun, tomorrow: Sunrise, weekend: CalendarRange, pick: CalendarSearch, _: CalendarDays },
  part: { any: Clock, morning: Sunrise, afternoon: Sun, evening: Moon, _: Clock },
  size: { all: LayoutGrid, _: Users },
  price: { all: Wallet, low: Coins, mid: Banknote, high: Gem, _: Wallet },
  rating: { all: Star, "4.5": Trophy, "4": Award, "3.5": Medal, new: Sparkles, _: Star },
  sort: { rec: ThumbsUp, dist: Navigation, price: ArrowDownWideNarrow, dear: ArrowUpWideNarrow, rating: Crown, open: CalendarCheck, name: ArrowDownAZ, _: ThumbsUp },
};

const OPTION_HUES = [
  ["#22c55e", "#0ea5e9"],
  ["#f59e0b", "#f43f5e"],
  ["#8b5cf6", "#ec4899"],
  ["#06b6d4", "#6366f1"],
  ["#84cc16", "#14b8a6"],
  ["#f97316", "#eab308"],
  ["#6366f1", "#a855f7"],
  ["#14b8a6", "#22c55e"],
  ["#ef4444", "#f97316"],
  ["#0ea5e9", "#22d3ee"],
];

/** An option's icon chip, then its label with any hint after " · ". */
function OptionFace({ menu, value, label, index }: { menu: MenuKey; value: string; label: string; index: number }) {
  const Icon = OPTION_ICONS[menu][value] ?? OPTION_ICONS[menu]._;
  const [h1, h2] = OPTION_HUES[index % OPTION_HUES.length];
  const [main, hint] = label.split(" · ");
  return (
    <>
      <span aria-hidden className={styles.optIcon} style={{ "--h1": h1, "--h2": h2 } as CSSProperties}>
        <Icon className="h-4 w-4" />
      </span>
      <span className={styles.optText}>
        <span className={styles.optLabel}>{main}</span>
        {hint && <span className={styles.optHint}>{hint}</span>}
      </span>
    </>
  );
}

// ?filter= values the landing and older links send, by the menu they open.
const LINKED_MENUS: Record<string, MenuKey> = {
  area: "sub",
  size: "size",
  band: "price",
  rating: "rating",
  sort: "sort",
  day: "when",
  time: "part",
};

const PAUSED: Record<string, string> = {
  out_of_service: "Maintenance",
  under_construction: "Being built",
  booked: "Fully booked",
};

type Point = { lat: number; lng: number };

function kmBetween(a: Point, b: Point) {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

function useMinWidth(px: number) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(`(min-width: ${px}px)`);
    const sync = () => setOn(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, [px]);
  return on;
}

type FieldsGuestProps = {
  fields: FieldWithWeek[];
  todayIso: string;
  signedIn: boolean;
  initialQuery?: string;
  initialFilter?: string;
};

export function FieldsGuest({
  fields,
  todayIso,
  signedIn,
  initialQuery = "",
  initialFilter,
}: FieldsGuestProps) {
  const t = useT();
  const heroRef = useRef<HTMLElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const wide = useMinWidth(900);

  const [q, setQ] = useState(initialQuery);
  const [f, setF] = useState<Filters>(NO_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [menu, setMenu] = useState<MenuKey | null>(null);
  // The phone opens one filter at a time in a bottom sheet.
  const [sheet, setSheet] = useState<MenuKey | null>(null);
  const [navSlot, setNavSlot] = useState<HTMLElement | null>(null);
  const [selId, setSelId] = useState<string | null>(null);
  const [here, setHere] = useState<Point | null>(null);
  // Set when the guest picks a place with no fields: distances are measured from it.
  const [nearName, setNearName] = useState<string | null>(null);
  const [geo, setGeo] = useState<"idle" | "asking" | "denied">("idle");
  const [heroStill, setHeroStill] = useState(false);
  // Once the hero's search has scrolled away, the header offers a search
  // icon and a filter bar rides under it; the header itself leaves on the
  // way down and comes back on the way up.
  const [pastSearch, setPastSearch] = useState(false);
  const [peek, setPeek] = useState(false);
  const [navSearch, setNavSearch] = useState(false);
  const set = (patch: Partial<Filters>) => setF((p) => ({ ...p, ...patch }));

  const week = useMemo(() => bookableWeek(todayIso), [todayIso]);

  /** The days the date filter covers, and how the page names them. */
  const { days, dayWord } = useMemo(() => {
    const pick = week.find((d) => d.iso === f.pickDate);
    switch (f.when) {
      case "tomorrow":
        return { days: [week[1].iso], dayWord: t("tomorrow") };
      case "weekend": {
        const weekend = week.filter((d) => {
          const wd = new Date(`${d.iso}T12:00:00Z`).getUTCDay();
          return wd === 0 || wd === 6;
        });
        return { days: weekend.map((d) => d.iso), dayWord: t("this weekend") };
      }
      case "pick":
        return pick
          ? { days: [pick.iso], dayWord: `${t("on")} ${pick.short} ${pick.dayOfMonth}` }
          : { days: [week[0].iso], dayWord: t("today") };
      case "today":
      default:
        return { days: [week[0].iso], dayWord: t("today") };
    }
  }, [f.when, f.pickDate, week, t]);

  // Ask for the browser's location once a filter needs it. Without one, the
  // distance filters and sort step back rather than pretend.
  const locate = (fresh = false) => {
    const off = () => {
      setGeo("denied");
      setF((p) => ({
        ...p,
        sub: p.sub === "near" ? "all" : p.sub,
        dist: "all",
        sort: p.sort === "dist" ? "rec" : p.sort,
      }));
    };
    if ((here && !fresh) || geo === "asking") return;
    if (!("geolocation" in navigator)) return off();
    setGeo("asking");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setHere({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setGeo("idle");
      },
      off,
      { timeout: 12000, maximumAge: 600000 },
    );
  };

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    const list = fields
      .map((field) => {
        const live = !(field.status in PAUSED);
        const slots = live
          ? field.week_slots.filter(
              (s) => s.status === "available" && inSegment(s.start_time, f.part),
            )
          : [];
        // `open` is what the page counts (the chosen days); a time of day on
        // its own asks whether the field has that time anywhere this week.
        const open = slots.filter((s) => days.includes(s.date));
        const fits = f.when === "all" && f.part !== "any" ? slots.length > 0 : open.length > 0;
        const km =
          here && field.latitude != null && field.longitude != null
            ? kmBetween(here, { lat: field.latitude, lng: field.longitude })
            : null;
        return { field, open, fits, km };
      })
      .filter(({ field, open, fits, km }) => {
        if (
          term &&
          !`${field.name} ${placeText(field)} ${field.location_name}`.toLowerCase().includes(term)
        )
          return false;
        if (!fieldInPlace(field, f.sub)) return false;
        if (f.dist !== "all" && km != null && km > Number(f.dist)) return false;
        if (f.size !== "all" && !takesSize(field, f.size)) return false;
        const price = field.price_per_hour;
        if (f.price !== "all" && !hasPrice(price)) return false;
        if (f.price === "low" && price > 1000) return false;
        if (f.price === "mid" && (price <= 1000 || price > 1400)) return false;
        if (f.price === "high" && price <= 1400) return false;
        if (f.rating === "new" && field.rating_count > 0) return false;
        if (f.rating !== "all" && f.rating !== "new" && field.rating < Number(f.rating)) return false;
        if ((f.when !== "all" || f.part !== "any") && !fits) return false;
        if (f.openOnly && open.length === 0) return false;
        return true;
      });

    const sort = f.sub === "near" && f.sort === "rec" ? "dist" : f.sort;
    const far = Number.POSITIVE_INFINITY;
    list.sort((a, b) => {
      switch (sort) {
        case "dist": return (a.km ?? far) - (b.km ?? far);
        case "price": return comparePrice(a.field.price_per_hour, b.field.price_per_hour);
        case "dear": return comparePrice(a.field.price_per_hour, b.field.price_per_hour, -1);
        case "rating": return b.field.rating - a.field.rating;
        case "open": return b.open.length - a.open.length;
        case "name": return a.field.name.localeCompare(b.field.name);
        default:
          // Open first, then better rated, then cheaper.
          return (
            Number(b.open.length > 0) - Number(a.open.length > 0) ||
            b.field.rating - a.field.rating ||
            comparePrice(a.field.price_per_hour, b.field.price_per_hour)
          );
      }
    });
    return list;
  }, [fields, q, f, days, here]);

  const openCount = rows.filter((r) => r.open.length > 0).length;
  const sel = rows.find((r) => r.field.id === selId) ?? null;
  const panelSide = wide && !!sel;
  const filtering =
    q.trim() !== "" || (Object.keys(NO_FILTERS) as (keyof Filters)[]).some((k) => f[k] !== NO_FILTERS[k]);

  const clearAll = () => {
    setQ("");
    setF(NO_FILTERS);
    setMenu(null);
  };

  /* ---- menus ---- */

  const subs = useMemo(
    () => Array.from(new Set(fields.map((x) => x.sub_city))).sort(),
    [fields],
  );
  const sizes = useMemo(
    () => FIELD_TYPES.filter((ty) => fields.some((x) => fieldSizes(x).includes(ty))),
    [fields],
  );
  const minDate = week[0].iso;
  const maxDate = week[week.length - 1].iso;

  const menus: {
    key: MenuKey;
    title: string;
    options: [string, string][];
    onPick?: (v: string) => void;
  }[] = [
    {
      key: "sub",
      title: t("Location"),
      options: [
        ["all", t("Anywhere · all of Addis Ababa")],
        ["near", t("Fields near me · uses your location")],
        ...subs.map((s): [string, string] => [s, `${s} · ${t("sub city")}`]),
      ],
      onPick: (v) => {
        set({ sub: v, dist: "all" });
        if (v === "near") locate();
      },
    },
    {
      key: "dist",
      title: t("Distance"),
      options: [
        ["all", t("Any distance")],
        ["2", t("Within 2 km")],
        ["5", t("Within 5 km")],
        ["10", t("Within 10 km")],
      ],
      onPick: (v) => {
        set(v === "all" ? { dist: v } : { dist: v, sub: "near" });
        if (v !== "all") locate();
      },
    },
    {
      key: "when",
      title: t("Date"),
      options: [
        ["all", t("Any day")],
        ["today", t("Today")],
        ["tomorrow", t("Tomorrow")],
        ["weekend", t("This weekend")],
        ["pick", t("Pick a date")],
      ],
      onPick: (v) =>
        set(v === "pick" ? { when: "pick", pickDate: f.pickDate || week[0].iso } : { when: v as When }),
    },
    {
      key: "part",
      title: t("Time of day"),
      options: [
        ["any", t("Any time · all day")],
        ["morning", t("Morning · before 12 PM")],
        ["afternoon", t("Afternoon · 12 PM to 5 PM")],
        ["evening", t("Evening · after 5 PM")],
      ],
    },
    {
      key: "size",
      title: t("Field size"),
      options: [["all", t("Any size")], ...sizes.map((s): [string, string] => [s, s])],
    },
    {
      key: "price",
      title: t("Price"),
      options: [
        ["all", t("Any price")],
        ["low", t("Up to 1,000 Br")],
        ["mid", t("1,001 to 1,400 Br")],
        ["high", t("Over 1,400 Br")],
      ],
    },
    {
      key: "rating",
      title: t("Rating"),
      options: [
        ["all", t("Any rating")],
        ["4.5", t("4.5 and up")],
        ["4", t("4.0 and up")],
        ["3.5", t("3.5 and up")],
        ["new", t("New fields")],
      ],
    },
    {
      key: "sort",
      title: t("Sort"),
      options: [
        ["rec", t("Recommended")],
        ["dist", t("Nearest first")],
        ["price", t("Lowest price")],
        ["dear", t("Highest price")],
        ["rating", t("Top rated")],
        ["open", t("Most open slots")],
        ["name", t("Name A to Z")],
      ],
      onPick: (v) => {
        set({ sort: v as Sort });
        if (v === "dist") locate();
      },
    },
  ];

  const pick = (key: MenuKey, value: string) => {
    const m = menus.find((x) => x.key === key);
    if (m?.onPick) m.onPick(value);
    else set({ [key]: value } as Partial<Filters>);
  };

  const chipLabel = (key: MenuKey, title: string, options: [string, string][]) => {
    const value = f[key] as string;
    if (value === NO_FILTERS[key]) return title;
    if (key === "when" && f.when === "pick") return dayWord.replace(/^on /, "");
    if (key === "sub") return placeValueLabel(value) ?? (value === "near" ? (nearName ? t(`Near ${nearName}`) : t("Near me")) : value);
    return (options.find((o) => o[0] === value)?.[1] ?? title).split(" · ")[0];
  };

  // The phone's filter row: a chevron pill opens that filter's sheet, the
  // others switch on and off in place.
  const menuPill = (key: MenuKey) => {
    const m = menus.find((x) => x.key === key)!;
    const on = f[key] !== NO_FILTERS[key];
    const icons = OPTION_ICONS[key];
    return { key, label: chipLabel(key, m.title, m.options), on, menu: key, icon: (on && icons[f[key] as string]) || icons._ };
  };
  const nearOn = f.sub === "near" || f.dist !== "all" || f.sort === "dist";
  const phonePills: { key: string; label: string; on: boolean; icon: LucideIcon; menu?: MenuKey; onClick?: () => void }[] = [
    menuPill("when"),
    menuPill("part"),
    { key: "open", label: `${t("Open")} ${dayWord}`, on: f.openOnly, icon: DoorOpen, onClick: () => set({ openOnly: !f.openOnly }) },
    {
      key: "near",
      label: t("Distance"),
      on: nearOn,
      icon: LocateFixed,
      onClick: () => {
        if (nearOn) set({ sub: "all", dist: "all", sort: f.sort === "dist" ? "rec" : f.sort });
        else {
          set({ sub: "near", dist: "all" });
          locate();
        }
      },
    },
    menuPill("size"),
    menuPill("price"),
    menuPill("sub"),
    menuPill("rating"),
    menuPill("sort"),
  ];

  const pillRow = phonePills.map((p) => (
    <button
      key={p.key}
      type="button"
      aria-pressed={p.on}
      aria-haspopup={p.menu ? "dialog" : undefined}
      onClick={p.menu ? () => setSheet(p.menu!) : p.onClick}
      className={styles.pill}
      style={{ "--hue": PILL_HUES[p.key] } as React.CSSProperties}
    >
      <span className={styles.pillIc} aria-hidden>
        <p.icon />
      </span>
      {p.label}
      {p.menu && <ChevronDown className={styles.pillChev} aria-hidden />}
    </button>
  ));

  /* ---- effects ---- */

  // A link like /fields?filter=area opens that menu (the sheet on a phone).
  useEffect(() => {
    const key = initialFilter ? LINKED_MENUS[initialFilter] : undefined;
    if (!key) return;
    searchRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    if (window.matchMedia("(min-width: 1024px)").matches) {
      setFiltersOpen(true);
      setMenu(key);
    } else setSheet(key);
  }, [initialFilter]);

  // The header's search icon goes into the slot of whichever header layout
  // is showing (site-header.tsx draws one per layout).
  const desktopNav = useMinWidth(1024);
  useEffect(() => {
    setNavSlot(document.getElementById(desktopNav ? "site-nav-slot-wide" : "site-nav-slot"));
  }, [desktopNav]);

  useEffect(() => {
    const el = searchRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) =>
      setPastSearch(!e.isIntersecting && e.boundingClientRect.top < 0),
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!pastSearch) setNavSearch(false);
  }, [pastSearch]);

  // Once the hero's search has scrolled away the filter bar is the page's ceiling and the header
  // stays out of the way whichever way the page scrolls (globals.css slides it on body[data-nav-hidden]).
  // It comes back over the bar only while the pointer rests at the top edge or on the header,
  // while focus is inside it, or while its search is open.
  const navHidden = pastSearch && !peek && !navSearch;
  useEffect(() => {
    document.body.toggleAttribute("data-nav-hidden", navHidden);
  }, [navHidden]);
  useEffect(() => () => document.body.removeAttribute("data-nav-hidden"), []);

  useEffect(() => {
    if (!pastSearch) {
      setPeek(false);
      return;
    }
    const header = document.querySelector<HTMLElement>(".site-header");
    let leave = 0;
    const show = () => {
      window.clearTimeout(leave);
      leave = 0;
      setPeek(true);
    };
    const hideSoon = () => {
      if (!leave) leave = window.setTimeout(() => ((leave = 0), setPeek(false)), 260);
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      if (e.clientY <= PEEK_EDGE || header?.contains(e.target as Node)) show();
      else hideSoon();
    };
    const onFocusIn = () => show();
    const onFocusOut = (e: FocusEvent) => {
      if (!header?.contains(e.relatedTarget as Node)) hideSoon();
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    header?.addEventListener("focusin", onFocusIn);
    header?.addEventListener("focusout", onFocusOut);
    return () => {
      window.clearTimeout(leave);
      window.removeEventListener("pointermove", onMove);
      header?.removeEventListener("focusin", onFocusIn);
      header?.removeEventListener("focusout", onFocusOut);
    };
  }, [pastSearch]);

  // One click outside closes an open menu.
  useEffect(() => {
    if (!menu) return;
    const close = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest("[data-menu]")) setMenu(null);
    };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, [menu]);

  // Escape closes the innermost layer.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (menu) setMenu(null);
      else if (sheet) setSheet(null);
      else if (selId) setSelId(null);
      else if (navSearch) setNavSearch(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menu, sheet, selId, navSearch]);

  // The sheet and the phone preview hold the page still underneath.
  const locked = !!sheet || (!!sel && !panelSide);
  useEffect(() => {
    if (!locked) return;
    const html = document.documentElement;
    const before = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      html.style.overflow = before;
    };
  }, [locked]);

  // The site header wears its on-dark look over the hero, then hands back to
  // the theme once the hero has gone under it, as on the landing. The hero's
  // particles and drift pause while it is off screen.
  useEffect(() => {
    const hero = heroRef.current;
    if (!hero) return;
    const body = document.body;
    const still = new IntersectionObserver(([e]) => setHeroStill(!e.isIntersecting));
    still.observe(hero);
    let chrome: IntersectionObserver | null = null;
    const watch = () => {
      chrome?.disconnect();
      const header = document.querySelector(".site-header");
      const bottom = header ? Math.round(header.getBoundingClientRect().bottom) : 96;
      chrome = new IntersectionObserver(
        ([e]) => body.toggleAttribute("data-chrome-released", !e.isIntersecting),
        { rootMargin: `-${bottom}px 0px 0px 0px` },
      );
      chrome.observe(hero);
    };
    watch();
    window.addEventListener("resize", watch);
    return () => {
      still.disconnect();
      chrome?.disconnect();
      window.removeEventListener("resize", watch);
      body.removeAttribute("data-chrome-released");
    };
  }, []);

  // Sections below the list rise in once as they come into view.
  useEffect(() => {
    const root = rootRef.current;
    if (!root || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((en) => {
          if (!en.isIntersecting) return;
          io.unobserve(en.target);
          en.target.animate(
            [{ opacity: 0, transform: "translateY(22px)" }, { opacity: 1, transform: "none" }],
            { duration: 700, easing: "cubic-bezier(0.16, 1, 0.3, 1)", fill: "backwards" },
          );
        }),
      { rootMargin: "0px 0px -8% 0px" },
    );
    root.querySelectorAll("[data-reveal]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  /* ---- render ---- */

  // Every menu as a desktop chip, or one menu (`only`) as the phone sheet's body.
  const filterMenus = (only?: MenuKey) =>
    menus.filter((m) => !only || m.key === only).map((m) => {
      const value = f[m.key] as string;
      const on = value !== NO_FILTERS[m.key];
      const dateInput = m.key === "when" && f.when === "pick" && (
        <input
          type="date"
          value={f.pickDate}
          min={minDate}
          max={maxDate}
          onChange={(e) => set({ pickDate: e.target.value })}
          aria-label={t("Pick a date")}
          className={styles.dateInput}
        />
      );
      const places = m.key === "sub" && (
        <PlaceFilter
          fields={fields}
          value={value}
          onChange={(v) => {
            set({ sub: v, dist: "all" });
            setSheet(null);
            setMenu(null);
          }}
          onNear={() => {
            setNearName(null);
            set({ sub: "near", dist: "all" });
            locate(!!nearName);
            setSheet(null);
            setMenu(null);
          }}
          onNearPlace={(a) => {
            setHere({ lat: a.lat!, lng: a.lng! });
            setNearName(a.name);
            set({ sub: "near", dist: "all", sort: "dist" });
            setSheet(null);
            setMenu(null);
          }}
          className={styles.places}
        />
      );
      if (only) {
        if (places) return <div key={m.key} className={styles.sheetGroup}>{places}</div>;
        return (
          <div key={m.key} className={styles.sheetGroup}>
            <div className={styles.optGrid}>
              {m.options.map(([v, label], i) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={value === v}
                  onClick={() => {
                    pick(m.key, v);
                    if (!(m.key === "when" && v === "pick")) setSheet(null);
                  }}
                  className={styles.optCard}
                >
                  <OptionFace menu={m.key} value={v} label={label} index={i} />
                  {value === v && <Check className={styles.optCheck} aria-hidden />}
                </button>
              ))}
            </div>
            {dateInput}
          </div>
        );
      }
      return (
        <div key={m.key} data-menu className={styles.chipWrap}>
          <button
            type="button"
            aria-expanded={menu === m.key}
            data-on={on || undefined}
            onClick={() => setMenu(menu === m.key ? null : m.key)}
            className={styles.chip}
          >
            <span className={styles.chipText}>{chipLabel(m.key, m.title, m.options)}</span>
            <ChevronDown className="h-4 w-4" aria-hidden />
          </button>
          {menu === m.key && places && <div className={`${styles.menu} ${styles.placeMenu}`}>{places}</div>}
          {menu === m.key && !places && (
            <div role="listbox" aria-label={m.title} className={styles.menu}>
              {m.options.map(([v, label], i) => (
                <button
                  key={v}
                  type="button"
                  role="option"
                  aria-selected={value === v}
                  onClick={() => {
                    pick(m.key, v);
                    if (!(m.key === "when" && v === "pick")) setMenu(null);
                  }}
                  className={styles.option}
                >
                  <OptionFace menu={m.key} value={v} label={label} index={i} />
                  {value === v && <Check className={styles.optCheck} aria-hidden />}
                </button>
              ))}
              {dateInput}
            </div>
          )}
        </div>
      );
    });

  const geoNote =
    geo === "asking"
      ? t("Finding your location…")
      : geo === "denied"
        ? t("Location is off, so distance is not used.")
        : null;

  return (
    <div ref={rootRef} data-site-page className={styles.root}>
      {/* ---- 01 hero ---- */}
      <section
        ref={heroRef}
        data-hero-stage="pitch"
        data-still={heroStill || undefined}
        className={styles.hero}
      >
        {/* Photo, scrim and particles are clipped in their own stage, so the
            filter menus can open past the hero's edge. */}
        <div aria-hidden className={styles.heroStage}>
          {/* A CSS background, so each theme loads only its own photo. */}
          <div className={styles.heroPhoto} />
          <span className={styles.heroWord}>{t("Kuas Meda")}</span>
          <span className={styles.heroScrim} />
          <span className={styles.particles}>
            {PARTICLES.map((p, i) => (
              <span key={i} className={styles.pt} style={p.style}>
                <span className={p.orb ? styles.orb : styles.dot} />
              </span>
            ))}
          </span>
        </div>

        <nav aria-label={t("Breadcrumb")} className={`${styles.crumbs} ${styles.rise}`} style={{ "--i": 0 } as CSSProperties}>
          <Link href="/">{t("Home")}</Link>
          <span aria-hidden>→</span>
          <span aria-current="page">{t("Book a field")}</span>
        </nav>
        {/* lang="tr" uppercases i to İ (FİND, FİELD); the sr-only twin is what a
            screen reader hears. */}
        <h1 className={`${styles.title} ${styles.rise}`} style={{ "--i": 1 } as CSSProperties}>
          <span aria-hidden lang="tr">
            <span>{t("Find the field")}</span> <span>{t("you're looking for")}</span>
          </span>
          <span className="sr-only">{t("Find the field you're looking for")}</span>
        </h1>
        <p className={`${styles.lead} ${styles.rise}`} style={{ "--i": 2 } as CSSProperties}>
          {t(
            "Every bookable pitch in Addis Ababa in one place. Compare sizes, prices and open slots, then book the hour in seconds.",
          )}
        </p>
        <div ref={searchRef} className={`${styles.searchCard} ${styles.rise}`} style={{ "--i": 3 } as CSSProperties}>
          <div className={styles.searchRow}>
            <label className={styles.search}>
              <span aria-hidden className={styles.searchIcon}>
                <Search className="h-[18px] w-[18px]" />
              </span>
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={t("Search fields, sub cities or areas")}
                aria-label={t("Search fields")}
              />
            </label>
            <button
              type="button"
              aria-expanded={filtersOpen}
              aria-label={t("Filters")}
              onClick={() => {
                setFiltersOpen(!filtersOpen);
                setMenu(null);
              }}
              className={styles.filterBtn}
            >
              <SlidersHorizontal className="h-[18px] w-[18px]" aria-hidden />
              <span className={styles.filterWord}>{t("Filters")}</span>
            </button>
          </div>

            <div className={styles.quickRow}>{pillRow}</div>

          {filtersOpen && <div className={styles.chips}>{filterMenus()}</div>}
        </div>
      </section>

      {/* ---- 02 search and list ---- */}
      <section ref={listRef} id="fields" className={styles.results}>
        <div className={styles.listHead}>
          <div className={styles.countRow}>
            <span className={styles.counts}>
              <span className={styles.countMain}>
                <span className={styles.countNum}>{rows.length}</span>
                <span className={styles.countOf}>
                  {t("of")} {fields.length} {t("fields")}
                </span>
              </span>
              <span className={styles.openNow}>
                <span aria-hidden className={styles.openDot} />
                {openCount} {t("open")} {dayWord}
              </span>
              {geoNote && <span className={styles.geoNote}>{geoNote}</span>}
            </span>
            <div className={styles.countActions}>
              <button
                type="button"
                aria-pressed={f.openOnly}
                onClick={() => set({ openOnly: !f.openOnly })}
                className={`${styles.pill} ${styles.openOnly}`}
                style={{ "--hue": PILL_HUES.open } as React.CSSProperties}
              >
                <span className={styles.pillIc} aria-hidden>
                  <DoorOpen />
                </span>
                {t("Open")} {dayWord}
              </button>
              <button type="button" onClick={clearAll} data-idle={!filtering || undefined} className={styles.clear}>
                <RotateCcw aria-hidden />
                {t("Clear all")}
              </button>
            </div>
          </div>
        </div>

        <div className={styles.layout} data-panel={panelSide || undefined}>
          <div className={`${styles.listCol} ${styles.rise}`} style={{ "--i": 5 } as CSSProperties}>
            <div aria-hidden className={styles.head}>
              <span>{t("Field")}</span>
              <span className={styles.wideCol}>{t("Area")}</span>
              <span>{t("Size")}</span>
              <span>{t("Price")}</span>
              <span className={styles.wideCol}>{f.when === "all" || f.when === "today" ? t("Today") : t("Open")}</span>
              <span />
            </div>
            <ul className={styles.rows}>
              {rows.map(({ field, open, km }) => {
                const paused = PAUSED[field.status];
                const openPill = (
                  <span className={styles.openPill} data-open={open.length > 0 || undefined}>
                    {open.length > 0 ? <CalendarCheck aria-hidden /> : <CalendarX2 aria-hidden />}
                    {/* Guests only ever receive open slots, so none open is all the page knows. */}
                    {paused ? t(paused) : open.length > 0 ? `${open.length} ${t("open")}` : t("None open")}
                  </span>
                );
                return (
                  <li key={field.id}>
                    <button
                      type="button"
                      aria-pressed={selId === field.id}
                      onClick={() => setSelId(field.id)}
                      className={styles.row}
                    >
                      <span className={styles.rowMain}>
                        <span className={styles.thumb}>
                          <Image src={fieldPhoto(field)} alt="" fill sizes="72px" className={styles.cover} />
                        </span>
                        <span className={styles.rowText}>
                          <span className={styles.rowName}>{field.name}</span>
                          <span className={styles.rowArea}>
                            <MapPin className={styles.areaPin} aria-hidden />
                            <span className={styles.areaText}>
                              <span className={styles.subInline}>{fieldPlace(field)} · </span>
                              {field.location_name}
                            </span>
                          </span>
                          <span className={styles.rowMeta}>
                            {km != null && (
                              <span>
                                <MapPin className="h-[13px] w-[13px]" aria-hidden />
                                {km.toFixed(1)} km
                              </span>
                            )}
                            <span className={styles.star}>
                              <Star className="h-[13px] w-[13px]" aria-hidden />
                              {field.rating_count > 0 ? field.rating.toFixed(1) : t("New")}
                            </span>
                          </span>
                        </span>
                      </span>
                      <span className={`${styles.rowSub} ${styles.wideCol}`}>{fieldPlace(field)}</span>
                      <span className={styles.rowSize}>
                        <span className={styles.size}>{field.field_type}</span>
                      </span>
                      <span className={styles.rowPrice}>
                        {hasPrice(field.price_per_hour) ? (
                          <>
                            <strong>{formatBirr(field.price_per_hour)}</strong>
                            <span className={styles.wideOnly}>{t("per hour")}</span>
                            <span className={styles.phoneOnly}>/{t("hr")}</span>
                          </>
                        ) : (
                          <span>{t("No price yet")}</span>
                        )}
                      </span>
                      <span className={styles.rowStatus}>{openPill}</span>
                      <span className={styles.rowTags}>
                        <span>{field.field_type}</span>
                        <span>{fieldPlace(field)}</span>
                      </span>
                      <span className={`${styles.rowOpen} ${styles.wideCol}`}>{openPill}</span>
                      <span className={styles.go}>
                        <ArrowRight className="h-[18px] w-[18px]" aria-hidden />
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {rows.length === 0 && (
              <p className={styles.empty}>
                {fields.length === 0
                  ? t("No fields are listed yet.")
                  : t("No fields match these filters. Try clearing one.")}
              </p>
            )}
          </div>

          {sel && panelSide && (
            <Preview
              key={sel.field.id}
              field={sel.field}
              open={sel.open}
              dayWord={dayWord}
              onClose={() => setSelId(null)}
            />
          )}
        </div>
      </section>

      {/* ---- 03 for operators ---- */}
      <OperatorsSection fields={fields} todayIso={todayIso} />

      {/* ---- 04 for players ---- */}
      <PlayersSection fields={fields} signedIn={signedIn} />

      {/* The filter bar under the header once the hero's search is gone. */}
      <div
        aria-hidden={!pastSearch}
        inert={!pastSearch}
        data-shown={pastSearch || undefined}
        className={styles.filterBar}
      >
        <div className={styles.filterBarRow}>{pillRow}</div>
      </div>

      {sheet && (
        <BottomSheet
          key={sheet}
          label={menus.find((m) => m.key === sheet)?.title ?? ""}
          closeLabel={t("Close filters")}
          onClose={() => setSheet(null)}
          head={<span className={styles.sheetHeading}>{menus.find((m) => m.key === sheet)?.title}</span>}
          foot={(close) => (
            <>
              <button
                type="button"
                onClick={() => pick(sheet, NO_FILTERS[sheet] as string)}
                className={styles.sheetClear}
              >
                {t("Reset")}
              </button>
              <button type="button" onClick={close} className={styles.sheetShow}>
                {t("Show")} {rows.length} {rows.length === 1 ? t("field") : t("fields")}
              </button>
            </>
          )}
        >
          {filterMenus(sheet)}
        </BottomSheet>
      )}

      {sel && !wide && (
        <BottomSheet
          key={sel.field.id}
          label={sel.field.name}
          closeLabel={t("Close preview")}
          onClose={() => setSelId(null)}
          head={
            <span className={styles.peekHead}>
              <span className={styles.peekThumb}>
                <Image src={fieldPhoto(sel.field)} alt="" fill sizes="64px" className={styles.cover} />
              </span>
              <span className={styles.peekTitle}>
                <strong>{sel.field.name}</strong>
                <span>
                  {fieldPlace(sel.field)} · {sel.field.location_name}
                </span>
              </span>
            </span>
          }
          foot={() => (
            <Link href={`/fields/${sel.field.id}`} className={styles.previewBook}>
              {t("Book this field")}
              <span aria-hidden>→</span>
            </Link>
          )}
        >
          <div className={styles.peekFacts}>
            <span className={styles.size}>{sel.field.field_type}</span>
            <span className={styles.star}>
              <Star className="h-[14px] w-[14px]" aria-hidden />
              {sel.field.rating_count > 0 ? sel.field.rating.toFixed(1) : t("New")}
            </span>
            {sel.km != null && (
              <span>
                <Navigation className="h-[14px] w-[14px]" aria-hidden />
                {sel.km.toFixed(1)} km
              </span>
            )}
            <span className={styles.peekPrice}>
              {hasPrice(sel.field.price_per_hour) ? (
                <>
                  <strong>{formatBirr(sel.field.price_per_hour)}</strong>/{t("hr")}
                </>
              ) : (
                t("No price yet")
              )}
            </span>
          </div>
          <OpenSlots field={sel.field} open={sel.open} dayWord={dayWord} />
        </BottomSheet>
      )}

      {navSlot &&
        pastSearch &&
        createPortal(
          navSearch ? (
            <form
              role="search"
              data-open
              className={styles.navSearch}
              onSubmit={(e) => {
                e.preventDefault();
                (document.activeElement as HTMLElement | null)?.blur();
                listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
            >
              <Search className="h-4 w-4" aria-hidden />
              <input
                type="search"
                autoFocus
                enterKeyHint="search"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  const r = listRef.current?.getBoundingClientRect();
                  if (r && (r.bottom < 160 || r.top > window.innerHeight)) {
                    listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }
                }}
                onBlur={(e) => {
                  if (!e.currentTarget.value) setNavSearch(false);
                }}
                placeholder={t("Search fields")}
                aria-label={t("Search fields")}
              />
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setNavSearch(false)}
                aria-label={t("Close search")}
                className={styles.navSearchClose}
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setNavSearch(true)}
              aria-label={t("Search fields")}
              className={styles.navSearchBtn}
            >
              <Search className="h-[18px] w-[18px]" aria-hidden />
            </button>
          ),
          navSlot,
        )}
    </div>
  );
}

/* ---- the open slots, in the preview and the phone's sheet ---- */

function OpenSlots({
  field,
  open,
  dayWord,
}: {
  field: FieldWithWeek;
  open: FieldWithWeek["week_slots"];
  dayWord: string;
}) {
  const t = useT();
  const paused = PAUSED[field.status];
  // Slots of more than one day read with their day.
  const multiDay = new Set(open.map((s) => s.date)).size > 1;
  return (
    <div className={styles.previewBlock}>
      <span className={styles.previewLabel}>
        {t("Open slots")} {dayWord}
      </span>
      {paused ? (
        <p className={styles.previewNote}>{t(paused)}</p>
      ) : open.length > 0 ? (
        <div className={styles.slots}>
          {open.map((s) => (
            <span key={s.id} className={styles.slot}>
              {multiDay && `${describeDay(s.date).short} `}
              {shortTime(s.start_time)}
            </span>
          ))}
        </div>
      ) : (
        <p className={styles.previewNote}>{t("No open slots")}</p>
      )}
    </div>
  );
}

/* ---- the preview beside the list, from 900px ---- */

function Preview({
  field,
  open,
  dayWord,
  onClose,
}: {
  field: FieldWithWeek;
  open: FieldWithWeek["week_slots"];
  dayWord: string;
  onClose: () => void;
}) {
  const t = useT();
  const href = `/fields/${field.id}`;

  return (
    <aside aria-label={t("Field preview")} className={styles.preview}>
      <div className={styles.previewPhoto}>
        <Image src={fieldPhoto(field)} alt="" fill sizes="30vw" className={styles.cover} />
        <button type="button" onClick={onClose} aria-label={t("Close preview")} className={styles.previewClose}>
          <X className="h-[18px] w-[18px]" aria-hidden />
        </button>
        <span className={styles.previewSize}>{field.field_type}</span>
      </div>
      <div className={styles.previewName}>
        <Link href={href}>
          {field.name}
          <ArrowUpRight className="h-[18px] w-[18px]" aria-hidden />
        </Link>
        <span>
          {fieldPlace(field)} · {field.location_name}
        </span>
      </div>
      <div className={styles.previewPrice}>
        <span>{t("Per hour")}</span>
        <strong>{hasPrice(field.price_per_hour) ? formatBirr(field.price_per_hour) : t("Not listed yet")}</strong>
      </div>
      <OpenSlots field={field} open={open} dayWord={dayWord} />
      {field.description && (
        <div className={styles.previewBlock}>
          <span className={styles.previewLabel}>{t("About this pitch")}</span>
          <p className={styles.previewAbout}>{field.description}</p>
        </div>
      )}
      <Link href={href} className={styles.previewBook}>
        {t("Book this field")}
        <span aria-hidden>→</span>
      </Link>
    </aside>
  );
}

/* ---- the phone's bottom sheet ---- */

/**
 * A sheet from the foot of a phone screen (a centred card from 640px). It
 * opens at the height of its content. Its grip and head drag it: up
 * stretches it and it springs back, down a short way or with a flick closes
 * it. A tap outside closes it too.
 */
function BottomSheet({
  label,
  closeLabel,
  onClose,
  head,
  foot,
  children,
}: {
  label: string;
  closeLabel: string;
  onClose: () => void;
  head: ReactNode;
  foot?: (close: () => void) => ReactNode;
  children: ReactNode;
}) {
  const t = useT();
  const sheetRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; y: number; h: number; dy: number; at: number; v: number } | null>(null);
  const [leaving, setLeaving] = useState(false);

  const close = () => {
    const el = sheetRef.current;
    if (leaving || !el) return;
    setLeaving(true);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.style.transition = "transform 0.24s cubic-bezier(0.4, 0, 1, 1)";
    el.style.transform = "translateY(110%)";
    window.setTimeout(onClose, still ? 0 : 240);
  };

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    const el = sheetRef.current;
    if (!el || leaving || e.button !== 0 || (e.target as HTMLElement).closest("button, a")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    el.style.transition = "none";
    drag.current = { id: e.pointerId, y: e.clientY, h: el.offsetHeight, dy: 0, at: e.timeStamp, v: 0 };
  };

  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const el = sheetRef.current;
    if (!d || !el || e.pointerId !== d.id) return;
    const dy = e.clientY - d.y;
    d.v = (dy - d.dy) / Math.max(1, e.timeStamp - d.at);
    d.dy = dy;
    d.at = e.timeStamp;
    if (dy >= 0) {
      el.style.height = "";
      el.style.maxHeight = "";
      el.style.transform = `translateY(${dy}px)`;
    } else {
      // Up stretches the sheet, with more resistance the further it goes.
      el.style.transform = "";
      el.style.maxHeight = "none";
      el.style.height = `${Math.min(window.innerHeight, d.h + Math.sqrt(-dy) * 7)}px`;
    }
  };

  const onUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const el = sheetRef.current;
    if (!d || !el || e.pointerId !== d.id) return;
    drag.current = null;
    if (d.dy > 110 || (d.dy > 24 && d.v > 0.5)) {
      close();
      return;
    }
    el.style.transition = "";
    el.style.transform = "";
    if (el.style.height) {
      el.style.height = `${d.h}px`;
      const settle = () => {
        el.style.height = "";
        el.style.maxHeight = "";
      };
      el.addEventListener("transitionend", settle, { once: true });
      window.setTimeout(settle, 500);
    }
  };

  return (
    <div className={styles.sheetLayer} data-leaving={leaving || undefined}>
      <button type="button" aria-label={closeLabel} onClick={close} className={styles.scrim} />
      <div ref={sheetRef} role="dialog" aria-modal="true" aria-label={label} className={styles.sheet}>
        <div
          className={styles.sheetDrag}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
        >
          <span aria-hidden className={styles.grip} />
          <div className={styles.sheetHead}>
            {head}
            <button type="button" autoFocus onClick={close} aria-label={t("Close")} className={styles.iconBtn}>
              <X className="h-[18px] w-[18px]" aria-hidden />
            </button>
          </div>
        </div>
        <div className={styles.sheetBody}>{children}</div>
        {foot && <div className={styles.sheetFoot}>{foot(close)}</div>}
      </div>
    </div>
  );
}

/* ---- 03: the operator pitch, around a booking ticket ---- */

function OperatorsSection({ fields, todayIso }: { fields: FieldWithWeek[]; todayIso: string }) {
  const t = useT();
  // The ticket shows a real field: the largest one listed, booked full for
  // the coming Saturday.
  const field = fields
    .filter((f) => hasPrice(f.price_per_hour))
    .sort((a, b) => FIELD_TYPES.indexOf(b.field_type) - FIELD_TYPES.indexOf(a.field_type))[0];
  const size = field?.field_type ?? "7v7";
  const players = Number(size.split("v")[0]) * 2;
  const price = field?.price_per_hour ?? 1200;
  const saturday = useMemo(() => {
    const d = new Date(`${todayIso}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + ((6 - d.getUTCDay() + 7) % 7 || 7));
    return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
  }, [todayIso]);

  return (
    <section className={styles.ops}>
      <div className={styles.split}>
        <div data-reveal className={styles.opsCopy}>
          <span className={styles.tag}>
            <ClipboardList className="h-4 w-4" aria-hidden />
            {t("Field operators")}
          </span>
          <h2 className={styles.opsTitle}>
            <span>{t("Fill every hour")}</span>
            <span>{t("without a single")}</span>
            <span className={styles.opsAccent}>{t("phone call")}</span>
          </h2>
          <p className={styles.opsLead}>
            {t(
              "Publish your open slots once. Players book and split the hour themselves, and you see who paid, player by player, the moment it happens.",
            )}
          </p>
          <Link href="/support" className={styles.deepBtn}>
            {t("List your field")} <span aria-hidden>→</span>
          </Link>
        </div>

        <div data-reveal className={styles.opsBox}>
          <Image
            loader={huddleLoader}
            src="/fields-page/huddle.webp"
            alt={t("Players in a huddle on a floodlit pitch")}
            fill
            sizes="(min-width: 768px) 50vw, 100vw"
            className={`${styles.cover} ${styles.opsPhoto}`}
          />
          <span aria-hidden className={styles.opsShade} />
          <span className={styles.kickoff}>
            <span aria-hidden className={styles.kickoffDot} />
            {t("Tonight · Kickoff 18:00")}
          </span>
          <div className={styles.ticket}>
            <div className={styles.ticketHead}>
              <span aria-hidden className={styles.ticketCheck}>
                <Check className="h-[22px] w-[22px]" />
              </span>
              <span className={styles.ticketWho}>
                <span className={styles.ticketTitle}>{t("Slot booked")}</span>
                <span className={styles.ticketField}>
                  {field ? `${field.name} · ${fieldPlace(field)}` : "Kuas Meda"}
                </span>
              </span>
              <span className={styles.size}>{size}</span>
            </div>
            <div className={styles.ticketFacts}>
              <span>
                <span className={styles.factLabel}>
                  <CalendarDays className="h-3 w-3" aria-hidden />
                  {t("Date")}
                </span>
                <span className={styles.factValue}>{saturday}</span>
              </span>
              <span>
                <span className={styles.factLabel}>
                  <Clock className="h-3 w-3" aria-hidden />
                  {t("Time")}
                </span>
                <span className={styles.factValue}>18:00 {t("to")} 19:00</span>
              </span>
              <span>
                <span className={styles.factLabel}>
                  <Users className="h-3 w-3" aria-hidden />
                  {t("Players")}
                </span>
                <span className={styles.factValue}>
                  {players} {t("joined")}
                </span>
              </span>
            </div>
            <div aria-hidden className={styles.perforation} />
            <div className={styles.ticketFoot}>
              <span className={styles.paid}>
                <span className={styles.factLabel}>{t("Total paid")}</span>
                <span className={styles.paidLine}>
                  <span className={styles.paidTotal}>{formatBirr(price)}</span>
                  <span className={styles.paidEach}>
                    {formatBirr(Math.round(price / players))} {t("each")}
                  </span>
                </span>
              </span>
              <span aria-hidden className={styles.faces}>
                {[1, 2, 3, 4].map((n) => (
                  <span key={n} style={{ backgroundImage: `url(/landing/players/${n}.webp)` }} />
                ))}
                <span className={styles.facesMore}>+{players - 4}</span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---- 04: the player pitch, a band over the pitch that runs into the footer ---- */

const DECK_SECONDS = 3.2;

function PlayersSection({ fields, signedIn }: { fields: FieldWithWeek[]; signedIn: boolean }) {
  const t = useT();
  const deckRef = useRef<HTMLElement>(null);

  // One card per size on offer: the cheapest field of that size, split
  // across a full lineup.
  const deck = useMemo(
    () =>
      FIELD_TYPES.flatMap((size) => {
        const cheapest = fields
          .filter((x) => x.field_type === size && hasPrice(x.price_per_hour))
          .sort((a, b) => a.price_per_hour - b.price_per_hour)[0];
        if (!cheapest) return [];
        const players = Number(size.split("v")[0]) * 2;
        return [
          {
            size,
            from: formatBirr(cheapest.price_per_hour),
            each: Math.round(cheapest.price_per_hour / players),
            where: `${cheapest.name} · ${players} ${t("players")}`,
          },
        ];
      }),
    [fields, t],
  );
  const [front, setFront] = useState(0);

  // Deal the next card every few seconds while the deck is on screen.
  useEffect(() => {
    const el = deckRef.current;
    if (!el || deck.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer = 0;
    const io = new IntersectionObserver(([e]) => {
      window.clearInterval(timer);
      if (e.isIntersecting)
        timer = window.setInterval(() => setFront((i) => (i + 1) % deck.length), DECK_SECONDS * 1000);
    });
    io.observe(el);
    return () => {
      io.disconnect();
      window.clearInterval(timer);
    };
  }, [deck.length]);

  return (
    <section ref={deckRef} className={styles.players}>
      <Image
        src="/field-photos/japan-bole-football-court/1.webp"
        alt=""
        fill
        sizes="100vw"
        className={`${styles.cover} ${styles.playersPhoto}`}
      />
      <span aria-hidden className={styles.playersTint} />

      <div className={styles.playersInner}>
        <div data-reveal className={styles.playersHead}>
          <h2 className={styles.playersTitle}>
            <span>{t("Level up your")}</span> <span className={styles.playersAccent}>{t("match day")}</span>
          </h2>
          <p className={styles.playersLead}>
            {t("Pick a size, see what each player pays, and lock the hour for your whole group.")}
          </p>
          <ul className={styles.perks}>
            <li>
              <CalendarDays className="h-4 w-4" aria-hidden />
              {t("Live slots")}
            </li>
            <li>
              <Users className="h-4 w-4" aria-hidden />
              {t("Split pay")}
            </li>
            <li>
              <ShieldCheck className="h-4 w-4" aria-hidden />
              {t("Fair queue")}
            </li>
          </ul>
          {signedIn ? (
            <a href="#fields" className={styles.playersBtn}>
              {t("Browse fields")} <span aria-hidden>→</span>
            </a>
          ) : (
            <Link href="/signup" className={styles.playersBtn}>
              {t("Get started")} <span aria-hidden>→</span>
            </Link>
          )}
        </div>

        <div className={styles.deckStage}>
          <div className={styles.deck}>
            {deck.map((d, i) => {
              const k = (i - front + deck.length) % deck.length;
              const pos = k < 3 ? String(k) : k === deck.length - 1 ? "out" : "back";
              return (
                <div key={d.size} data-pos={pos} aria-hidden={k !== 0} className={styles.deckCard}>
                  <div className={styles.deckTop}>
                    <span className={styles.deckSize}>{d.size}</span>
                    <span className={styles.deckFrom}>
                      {t("from")} {d.from}
                      <span aria-hidden className={styles.deckIcon}>
                        <Users className="h-4 w-4" />
                      </span>
                    </span>
                  </div>
                  <div className={styles.deckBottom}>
                    <span className={styles.deckEach}>
                      {d.each}
                      <span> {t("Br each")}</span>
                    </span>
                    <span className={styles.deckWhere}>
                      <MapPin className="h-[15px] w-[15px]" aria-hidden />
                      {d.where}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
