"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition, type CSSProperties, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  Info,
  ArrowDownNarrowWide,
  ArrowUpDown,
  ArrowUpRight,
  ArrowUpWideNarrow,
  Banknote,
  CalendarCheck,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Coins,
  Gem,
  LayoutGrid,
  List,
  MapPin,
  Moon,
  Navigation,
  Plus,
  Search,
  Shapes,
  Sparkles,
  Star,
  Sun,
  Sunrise,
  Timer,
  X,
  type LucideIcon,
} from "lucide-react";
import { ChromeBell } from "@/components/player/player-shell";
import { PickMenu } from "@/components/player/pick-menu";
import { PitchIcon } from "@/components/player/player-rail";
import { DisplayTitle } from "@/components/display-title";
import { FieldArt } from "@/components/player/field-art";
import { fmtKm, kmTo, LocationPill, usePlayerLocation } from "@/components/player/player-location";
import { useT } from "@/lib/i18n";
import { cn, initials } from "@/lib/utils";
import { addDays } from "@/lib/fields/availability";
import { AREA_PREFIX, PLACES, fieldInPlace, fieldPlace, neighbourhood, placeText } from "@/lib/locations";
import type { FieldWithWeek } from "@/lib/data/fields";
import type { ExploreGroup } from "@/lib/data/groups";
import type { MatchRow } from "@/lib/data/player";
import type { BookingWithRelations, FieldSlot, PlayerPreferences, Profile } from "@/types/database";
import type { PlayerEvent } from "@/lib/data/events";
import { addPlayerEvent, deletePlayerEvent } from "@/app/dashboard/player/event-actions";
import { getScheduleWeek } from "@/app/dashboard/player/console-actions";

type Pane = "fields" | "matches";
type TimeKey = "any" | "morning" | "afternoon" | "evening";
type Sort = "recommended" | "closest" | "available" | "price-asc" | "price-desc" | "rating";
type Price = "any" | "under1000" | "1000to1500" | "over1500";

export interface PlayProps {
  profile: Profile;
  fields: FieldWithWeek[];
  /** The player's own group with its members and next match, or null. */
  myGroup: ExploreGroup | null;
  /** Other groups still recruiting, with their next match: the pickups. */
  openGroups: ExploreGroup[];
  upcoming: MatchRow[];
  history: MatchRow[];
  prefs: PlayerPreferences;
  todayIso: string;
  /** The player's own live bookings from today on. */
  bookings: BookingWithRelations[];
  /** The player's own events this week. */
  events: PlayerEvent[];
  /** True until supabase/migration-player-events.sql has run. */
  eventsNeedMigration: boolean;
  initialPane: Pane;
}

const money = (n: number) => Number(n).toLocaleString("en-US");
const hm = (t: string) => t.slice(0, 5);
const hours = (t: string) => Number(t.slice(0, 2)) + Number(t.slice(3, 5)) / 60;
const fmtDay = (ymd: string, o: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en", { ...o, timeZone: "UTC" }).format(new Date(`${ymd}T12:00:00Z`));
const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
const pad = (h: number) => `${String(Math.floor(h) % 24).padStart(2, "0")}:${h % 1 ? "30" : "00"}`;
const partOf = (t: string): TimeKey => (hours(t) < 12 ? "morning" : hours(t) < 17 ? "afternoon" : "evening");

const HUE = { green: "34, 197, 94", sky: "56, 189, 248", amber: "245, 158, 11", violet: "167, 139, 250" } as const;
const TIME_LOOK: Record<TimeKey, { icon: LucideIcon; hue: string; hint: string }> = {
  any: { icon: Clock3, hue: HUE.green, hint: "Every hour of the day" },
  morning: { icon: Sunrise, hue: HUE.amber, hint: "Before noon" },
  afternoon: { icon: Sun, hue: HUE.sky, hint: "Noon to 17:00" },
  evening: { icon: Moon, hue: HUE.violet, hint: "From 17:00" },
};

const SUB_HUE = ["34, 197, 94", "56, 189, 248", "34, 197, 94", "167, 139, 250", "245, 158, 11", "56, 189, 248", "34, 197, 94", "167, 139, 250", "245, 158, 11", "56, 189, 248"];
const LX = ["18%", "50%", "82%", "30%", "68%"];

/**
 * Spots on the squad board: each half has its keeper by the goal and the rest
 * in columns towards the halfway line, filled alternately from both ends.
 */
function squadSpots(max: number): { x: number; y: number }[] {
  const perSide = Math.max(1, Math.ceil(max / 2));
  const outfield = perSide - 1;
  const rows = outfield > 6 ? 3 : 2;
  const cols = Math.max(1, Math.ceil(outfield / rows));
  const side = (left: boolean) => {
    const out: { x: number; y: number }[] = [{ x: left ? 9 : 91, y: 50 }];
    for (let i = 0; i < outfield; i++) {
      const c = Math.floor(i / rows);
      const r = i % rows;
      const x = cols === 1 ? 33 : 25 + (c * 16) / Math.max(1, cols - 1);
      const ys = rows === 2 ? (c % 2 ? [30, 70] : [27, 73]) : [20, 50, 80];
      out.push({ x: left ? x : 100 - x, y: ys[r] });
    }
    return out;
  };
  const a = side(true);
  const b = side(false);
  const order: { x: number; y: number }[] = [];
  for (let i = 0; i < perSide; i++) order.push(a[i], b[i]);
  return order.slice(0, max);
}

export function PlayPage({ profile, fields, myGroup, openGroups, upcoming, history, prefs, todayIso, bookings, events, eventsNeedMigration, initialPane }: PlayProps) {
  const t = useT();
  const [pane, setPane] = useState<Pane>(initialPane);
  // The sidebar's Fields and Matches links change ?view= on this same page.
  useEffect(() => setPane(initialPane), [initialPane]);

  const loc = usePlayerLocation();
  const point = loc?.point ?? null;
  const kmOf = (f: { latitude: number | null; longitude: number | null } | null | undefined) =>
    point && f?.latitude != null && f?.longitude != null ? kmTo(point, f.latitude, f.longitude) : null;
  const [nowH, setNowH] = useState<number | null>(null);
  useEffect(() => {
    const s = new Date().toLocaleTimeString("en-GB", { timeZone: "Africa/Addis_Ababa", hour: "2-digit", minute: "2-digit", hour12: false });
    setNowH(hours(s));
  }, []);
  const week = Array.from({ length: 7 }, (_, i) => addDays(todayIso, i));
  const dow = (ymd: string, i: number) => (i === 0 ? t("Today") : fmtDay(ymd, { weekday: "short" }));
  const isOpen = (s: FieldSlot) => s.status === "available" && (s.date > todayIso || (s.date === todayIso && (nowH == null || hours(s.start_time) >= nowH)));

  // ---- the player's matches, and other groups' recruiting ones -------------
  const myMatches = upcoming.filter((m) => m.status === "upcoming" && m.date >= todayIso).sort((a, b) => `${a.date}${a.start}`.localeCompare(`${b.date}${b.start}`));
  const nextMatch = myMatches[0] ?? null;
  const fieldById = useMemo(() => new Map(fields.map((f) => [f.id, f])), [fields]);
  const myGroupIds = new Set(myMatches.map((m) => m.groupId));
  if (myGroup) myGroupIds.add(myGroup.id);
  const pickups = openGroups
    .filter((g) => !myGroupIds.has(g.id) && g.current_players < g.max_players && g.next_match?.slot && g.next_match.slot.date >= todayIso)
    .map((g) => ({ group: g, slot: g.next_match!.slot!, field: g.field ?? fieldById.get(g.next_match!.slot!.field_id) ?? null }));

  // ============================ FIELDS =====================================
  const [sub, setSub] = useState<string>("all");
  const [area, setArea] = useState<string | null>(null);
  const [time, setTime] = useState<TimeKey>("any");
  const [size, setSize] = useState<string>("all");
  const [price, setPrice] = useState<Price>("any");
  const [sort, setSort] = useState<Sort>("recommended");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (searching) searchRef.current?.focus();
  }, [searching]);

  const subs = [...new Set(fields.map((f) => f.sub_city))].sort((a, b) => fields.filter((f) => f.sub_city === b).length - fields.filter((f) => f.sub_city === a).length || a.localeCompare(b));
  // The neighbourhoods of the chosen sub city that have fields, with their counts.
  const hoods = useMemo(() => {
    const n = new Map<string, number>();
    for (const f of fields) {
      const hood = f.sub_city === sub ? neighbourhood(f.area) : null;
      if (hood) n.set(hood.id, (n.get(hood.id) ?? 0) + 1);
    }
    return [...n].map(([id, count]) => ({ id, name: PLACES.areas.find((a) => a.id === id)?.name ?? id, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }, [fields, sub]);
  const pickSub = (key: string) => {
    setSub(key);
    setArea(null);
  };
  const sizes = [...new Set(fields.map((f) => f.field_type))].sort();
  const openToday = (f: FieldWithWeek) => f.status === "available" ? f.week_slots.filter((s) => s.date === todayIso && isOpen(s) && (time === "any" || partOf(s.start_time) === time)) : [];
  const nextOpening = (f: FieldWithWeek) =>
    f.status === "available"
      ? f.week_slots
          .filter((s) => isOpen(s) && (time === "any" || partOf(s.start_time) === time))
          .sort((a, b) => `${a.date}${a.start_time}`.localeCompare(`${b.date}${b.start_time}`))[0] ?? null
      : null;
  const priceOk = (p: number) => price === "any" || (price === "under1000" ? p < 1000 : price === "over1500" ? p > 1500 : p >= 1000 && p <= 1500);
  const q = query.trim().toLowerCase();
  const shown = fields
    .filter((f) => (sub === "all" || f.sub_city === sub) && (!area || fieldInPlace(f, AREA_PREFIX + area)) && (size === "all" || f.field_type === size) && priceOk(Number(f.price_per_hour)))
    .filter((f) => !q || `${f.name} ${placeText(f)} ${f.location_name}`.toLowerCase().includes(q))
    .map((f) => ({ f, km: kmOf(f), open: openToday(f).length, next: nextOpening(f) }))
    .sort((a, b) => {
      const byKm = (a.km ?? Infinity) - (b.km ?? Infinity);
      switch (sort) {
        case "closest":
          return byKm || a.f.name.localeCompare(b.f.name);
        case "available":
          return b.open - a.open || byKm;
        case "price-asc":
          return Number(a.f.price_per_hour) - Number(b.f.price_per_hour);
        case "price-desc":
          return Number(b.f.price_per_hour) - Number(a.f.price_per_hour);
        case "rating":
          return Number(b.f.rating) - Number(a.f.rating);
        default: {
          const score = (x: typeof a) =>
            (x.open ? 4 : 0) + (prefs.sub_cities.includes(x.f.sub_city) ? 3 : 0) + (prefs.field_size === x.f.field_type ? 2 : 0) + (x.km != null ? Math.max(0, 3 - x.km / 2) : 0);
          return score(b) - score(a) || a.f.name.localeCompare(b.f.name);
        }
      }
    });
  const openCount = shown.filter((x) => x.open > 0).length;
  const availLine = (f: FieldWithWeek, open: number, next: FieldSlot | null) =>
    f.week_slots.length === 0
      ? t("No hours listed this week")
      : open > 0
      ? t(`${open} open ${open === 1 ? "slot" : "slots"} today`)
      : next
        ? t(`Next opening ${next.date === todayIso ? "today" : fmtDay(next.date, { weekday: "short" })} ${hm(next.start_time)}`)
        : t("Fully booked this week");
  const filtered = sub !== "all" || area !== null || time !== "any" || size !== "all" || price !== "any" || !!q;
  const clearAll = () => {
    setSub("all");
    setArea(null);
    setTime("any");
    setSize("all");
    setPrice("any");
    setQuery("");
    setSearching(false);
  };

  // ============================ MATCHES ====================================
  const [agendaTab, setAgendaTab] = useState<"upcoming" | "played">("upcoming");
  const played = history.filter((h) => h.status === "attended");
  const members = (myGroup?.members ?? []).filter((m) => m.status === "active");
  const max = myGroup?.max_players ?? 10;
  const spots = squadSpots(max);
  const order = [...members].sort((a, b) => Number(b.player_id === profile.id) - Number(a.player_id === profile.id));
  const filled = myGroup ? myGroup.current_players : 0;
  const nextField = nextMatch ? fieldById.get(nextMatch.fieldId) : null;
  const later = myMatches.slice(1).filter((m) => m.date <= week[6]);
  const kickoff = (m: MatchRow) => {
    const d = daysBetween(todayIso, m.date);
    return d === 0 ? t("Kick off today") : d === 1 ? t("Kick off tomorrow") : t(`Kick off in ${d} days`);
  };
  const spotsLeft = myGroup ? Math.max(0, myGroup.max_players - myGroup.current_players) : 0;
  const groupHref = myGroup ? `/groups/${myGroup.id}` : "/groups";

  // ============================ SCHEDULE ===================================
  // The week on show, any of the next eight; later weeks load their slots and events once.
  const [weekOffset, setWeekOffset] = useState(0);
  const [extra, setExtra] = useState<Record<string, { slots: FieldSlot[]; events: PlayerEvent[] }>>({});
  const [loadingWeek, setLoadingWeek] = useState(false);
  const sWeek = Array.from({ length: 7 }, (_, i) => addDays(todayIso, weekOffset * 7 + i));
  useEffect(() => {
    if (weekOffset === 0 || extra[sWeek[0]]) return;
    let live = true;
    setLoadingWeek(true);
    getScheduleWeek(sWeek[0])
      .then((w) => live && setExtra((x) => ({ ...x, [sWeek[0]]: w })))
      .catch(() => {})
      .finally(() => live && setLoadingWeek(false));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weekOffset]);
  const loaded = weekOffset === 0 ? null : extra[sWeek[0]];
  const slotsOf = (f: FieldWithWeek, ymd: string): FieldSlot[] =>
    ymd <= week[6] ? f.week_slots.filter((x) => x.date === ymd) : (loaded?.slots ?? []).filter((x) => x.field_id === f.id && x.date === ymd);
  const allEvents = [...events, ...Object.values(extra).flatMap((w) => w.events)].filter((e, i, arr) => arr.findIndex((x) => x.id === e.id) === i);

  const [mode, setMode] = useState<"day" | "week">("day");
  const [day, setDay] = useState(0);
  const [step, setStep] = useState<"60" | "30">("60");
  const [pick, setPick] = useState<"near" | "areas" | "open">("near");
  const [col, setCol] = useState(0);
  const [sel, setSel] = useState<string | null>(null);
  const dayIso = sWeek[day];
  const END = 24;
  const ranked = [...fields]
    .filter((f) => f.status === "available")
    .map((f) => ({ f, km: kmOf(f), openN: slotsOf(f, dayIso).filter(isOpen).length }))
    .sort((a, b) => {
      if (pick === "open") return b.openN - a.openN || (a.km ?? Infinity) - (b.km ?? Infinity);
      if (pick === "areas") return Number(prefs.sub_cities.includes(b.f.sub_city)) - Number(prefs.sub_cities.includes(a.f.sub_city)) || (a.km ?? Infinity) - (b.km ?? Infinity);
      return (a.km ?? Infinity) - (b.km ?? Infinity) || a.f.name.localeCompare(b.f.name);
    });
  const C = Math.max(0, Math.min(col, ranked.length - 4));
  const cols = ranked.slice(C, C + 4);
  const [wFieldId, setWFieldId] = useState<string | null>(null);
  const wField = ranked.find((r) => r.f.id === wFieldId) ?? ranked[0] ?? null;
  type Kind = "mine" | "pickup" | "taken" | "open";
  type Block = { key: string; kind: Kind; slot: FieldSlot; field: FieldWithWeek; km: number | null; title: string; group?: ExploreGroup; match?: MatchRow };
  const blocksFor = (f: FieldWithWeek, km: number | null, ymd: string): Block[] =>
    slotsOf(f, ymd).map((x) => {
      const mine = myMatches.find((m) => m.fieldId === f.id && m.date === x.date && hm(m.start) === hm(x.start_time));
      if (mine) return { key: x.id, kind: "mine" as Kind, slot: x, field: f, km, title: mine.title, match: mine };
      if (bookings.some((bk) => bk.slot_id === x.id)) return { key: x.id, kind: "mine" as Kind, slot: x, field: f, km, title: t("Your booking") };
      const pu = pickups.find((p) => p.slot.id === x.id);
      if (pu) return { key: x.id, kind: "pickup" as Kind, slot: x, field: f, km, title: `${pu.group.current_players} ${t("of")} ${pu.group.max_players}`, group: pu.group };
      return { key: x.id, kind: (isOpen(x) ? "open" : "taken") as Kind, slot: x, field: f, km, title: isOpen(x) ? t("Open") : t("Booked") };
    });
  // Day view: the player's plan beside four fields. Week view: one field across seven days.
  const colBlocks =
    mode === "day" ? cols.map(({ f, km }) => blocksFor(f, km, dayIso)) : wField ? sWeek.map((ymd) => blocksFor(wField.f, wField.km, ymd)) : [];
  const endOf = (x: FieldSlot) => (x.end_time.startsWith("00:00") ? 24 : hours(x.end_time));
  // The grid opens at 16:00, earlier when a slot or an event of the player starts earlier.
  const earliest = Math.min(16, ...colBlocks.flat().map((b) => Math.floor(hours(b.slot.start_time))));
  const START = Math.max(6, earliest);
  const rowH = step === "60" ? 56 : 112;
  // The player's own column: their events, their bookings and their group's matches.
  const [adding, setAdding] = useState<{ start: string } | null>(null);
  const planFor = (ymd: string): PlanBlock[] => [
    ...allEvents
      .filter((e) => e.date === ymd)
      .map((e) => ({ key: `e:${e.id}`, kind: "event" as const, start: hours(e.start_time), end: e.end_time.startsWith("00:00") ? 24 : hours(e.end_time), title: e.title, sub: e.note, event: e })),
    ...bookings
      .filter((b) => b.slot?.date === ymd)
      .map((b) => ({
        key: `b:${b.id}`,
        kind: "booking" as const,
        start: hours(b.slot!.start_time),
        end: b.slot!.end_time.startsWith("00:00") ? 24 : hours(b.slot!.end_time),
        title: b.field?.name ?? t("Your booking"),
        sub: b.status === "approved" ? t("Booked") : b.status === "held" ? t("Held while you pay") : t("Waiting for the field"),
        booking: b,
      })),
    ...myMatches
      .filter((m) => m.date === ymd && !bookings.some((b) => b.slot?.date === ymd && hm(b.slot.start_time) === hm(m.start) && b.field_id === m.fieldId))
      .map((m) => ({ key: `m:${m.id}`, kind: "match" as const, start: hours(m.start), end: m.end.startsWith("00:00") ? 24 : hours(m.end), title: m.title, sub: m.fieldName, match: m })),
  ].sort((a, b) => a.start - b.start);
  const plan = planFor(dayIso);
  const planSelected = plan.find((b) => b.key === sel) ?? null;
  const allBlocks = colBlocks.flat();
  const selected = allBlocks.find((b) => b.key === sel) ?? null;
  const gamesOn = (ymd: string) => myMatches.filter((m) => m.date === ymd).length;
  const planOn = (ymd: string) => planFor(ymd).length;
  const pickupsOn = (ymd: string) => pickups.filter((p) => p.slot.date === ymd).length;
  const openHours = allBlocks.filter((b) => b.kind === "open").length;
  const range = `${fmtDay(sWeek[0], { month: "short", day: "numeric" })} ${t("to")} ${fmtDay(sWeek[6], sWeek[6].slice(5, 7) === sWeek[0].slice(5, 7) ? { day: "numeric" } : { month: "short", day: "numeric" })}`;
  const shiftWeek = (n: number) => {
    setWeekOffset((w) => Math.min(8, Math.max(0, w + n)));
    setSel(null);
    setAdding(null);
  };

  // ============================ PHONE AGENDA ===============================
  const [mday, setMday] = useState<number | null>(null);
  const [mchip, setMchip] = useState<"all" | "group" | "pickup">("all");
  const agendaDays = sWeek.map((ymd, i) => ({
    ymd,
    i,
    fixtures: mchip === "pickup" ? [] : myMatches.filter((m) => m.date === ymd),
    picks: mchip === "group" ? [] : pickups.filter((p) => p.slot.date === ymd),
    own: mchip === "pickup" ? [] : planFor(ymd).filter((b) => b.kind !== "match"),
  }));
  const visibleDays = mday == null ? agendaDays : agendaDays.filter((d) => d.i === mday);
  const agendaRows: ({ gap: string } | { day: (typeof agendaDays)[number] })[] = [];
  let run: string[] = [];
  const wd = (ymd: string) => `${fmtDay(ymd, { weekday: "short" })} ${fmtDay(ymd, { day: "numeric" })}`;
  const flush = () => {
    if (!run.length) return;
    const a = run[0];
    const b = run[run.length - 1];
    agendaRows.push({
      gap:
        a === b ? `${wd(a)}, ${t("nothing on")}` : `${wd(a)} ${t("to")} ${wd(b)}, ${t("nothing on")}`,
    });
    run = [];
  };
  for (const d of visibleDays) {
    if (d.fixtures.length + d.picks.length + d.own.length === 0) run.push(d.ymd);
    else {
      flush();
      agendaRows.push({ day: d });
    }
  }
  flush();
  const weekBusy = agendaDays.some((d) => d.fixtures.length + d.picks.length + d.own.length > 0);
  const [mAdding, setMAdding] = useState(false);
  const toFields = () => {
    setPane("fields");
    document.getElementById("fields")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const relDay = (ymd: string) => {
    const d = daysBetween(todayIso, ymd);
    return d === 0 ? t("today") : d === 1 ? t("tomorrow") : t(`in ${d} days`);
  };

  // ============================ RENDER =====================================
  const timeLabel: Record<TimeKey, string> = { any: t("Any time"), morning: t("Morning"), afternoon: t("Afternoon"), evening: t("Evening") };

  const fieldsSection = (
    <section aria-labelledby="pl-h-fields" className="pk-pl__fields" hidden={pane !== "fields"}>
      <div className="pk-pl__fhead">
        <h2 id="pl-h-fields">{t("Fields")}</h2>
      </div>
      <div className="pk-pl__fgrid">
        <nav aria-label={t("Location")} className="pk-pl__cats">
          <p className="pk-pl__cathead">{t("Location")}</p>
          <div className="pk-pl__catlist">
            {[{ key: "all", label: t("All fields"), n: fields.length }, ...subs.map((s) => ({ key: s, label: s, n: fields.filter((f) => f.sub_city === s).length }))].map((c, i) => (
              <div key={c.key} className="pk-pl__catitem">
                <button type="button" aria-pressed={sub === c.key && !area} aria-expanded={c.key === "all" ? undefined : sub === c.key} className={cn("pk-pl__cat", sub === c.key && "is-on", sub === c.key && area && "is-parent")} onClick={() => pickSub(c.key)}>
                  <span className="pk-pl__catchip" style={{ "--row-hue": SUB_HUE[i % SUB_HUE.length] } as CSSProperties} aria-hidden>
                    <MapPin className="h-[17px] w-[17px]" strokeWidth={1.8} />
                  </span>
                  <span className="pk-pl__catname">{c.label}</span>
                  <span className="pk-pl__catn">{c.n}</span>
                  <ChevronRight className="pk-pl__catgo h-4 w-4" aria-hidden />
                </button>
                {sub === c.key && c.key !== "all" && hoods.length > 0 && (
                  <div role="group" aria-label={t(`Neighbourhoods in ${c.key}`)} className="pk-pl__hoods">
                    {hoods.map((h) => (
                      <button key={h.id} type="button" aria-pressed={area === h.id} className={cn("pk-pl__hood", area === h.id && "is-on")} onClick={() => setArea(area === h.id ? null : h.id)}>
                        <span>{h.name}</span>
                        <span className="pk-pl__catn">{h.count}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </nav>
        {sub !== "all" && hoods.length > 0 && (
          <div role="group" aria-label={t(`Neighbourhoods in ${sub}`)} className="pk-pl__hoodrow">
            <button type="button" aria-pressed={!area} className={cn("pk-pl__hoodpill", !area && "is-on")} onClick={() => setArea(null)}>
              {t(`All of ${sub}`)}
            </button>
            {hoods.map((h) => (
              <button key={h.id} type="button" aria-pressed={area === h.id} className={cn("pk-pl__hoodpill", area === h.id && "is-on")} onClick={() => setArea(h.id)}>
                {h.name} <span>{h.count}</span>
              </button>
            ))}
          </div>
        )}

        <div className="pk-pl__results">
          <div className="pk-pl__filters">
            <div className="pk-pl__row">
              {searching ? (
                <label className="pk-pl__search">
                  <Search className="h-4 w-4" aria-hidden />
                  <span className="sr-only">{t("Search fields")}</span>
                  <input ref={searchRef} type="search" value={query} placeholder={t("Field name or area")} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === "Escape" && (setQuery(""), setSearching(false))} />
                  <button
                    type="button"
                    aria-label={t("Close search")}
                    onClick={() => {
                      setQuery("");
                      setSearching(false);
                    }}
                  >
                    <X className="h-4 w-4" aria-hidden />
                  </button>
                </label>
              ) : (
                <>
                  <button type="button" className="pk-pl__searchbtn" aria-label={t("Search fields")} aria-expanded={false} onClick={() => setSearching(true)}>
                    <Search className="h-[17px] w-[17px]" aria-hidden />
                  </button>
                  <span className="pk-pl__sep" aria-hidden />
                  <div role="group" aria-label={t("Time of day")} className="pk-pl__times">
                    {(Object.keys(timeLabel) as TimeKey[]).map((k) => {
                      const { icon: TIcon, hue, hint } = TIME_LOOK[k];
                      return (
                        <button
                          key={k}
                          type="button"
                          aria-pressed={time === k}
                          className={cn("pk-pl__time", time === k && "is-on")}
                          style={{ "--hue": hue } as CSSProperties}
                          onClick={() => setTime(k)}
                          title={t(hint)}
                        >
                          <span className="pk-pl__timeic" aria-hidden>
                            <TIcon className="h-3.5 w-3.5" strokeWidth={2} />
                          </span>
                          {timeLabel[k]}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
            <div className="pk-pl__row">
              <div role="group" aria-label={t("Pitch size")} className="pk-pl__seg">
                {["all", ...sizes].map((z) => (
                  <button key={z} type="button" aria-pressed={size === z} className={cn(size === z && "is-on")} onClick={() => setSize(z)}>
                    {z === "all" ? <Shapes className="h-3.5 w-3.5" aria-hidden /> : <PitchIcon className="h-3.5 w-3.5" />}
                    {z === "all" ? t("All sizes") : z}
                  </button>
                ))}
              </div>
              <span className="pk-pl__sep" aria-hidden />
              <PickMenu
                label={t("Price")}
                title={t("Price per hour")}
                icon={Banknote}
                value={price}
                quiet="any"
                onChange={setPrice}
                options={[
                  { value: "any", label: t("Any price"), hint: t("Every field"), icon: Banknote, hue: HUE.green },
                  { value: "under1000", label: t("Under 1,000 Br/hr"), hint: t("The cheapest pitches"), icon: Coins, hue: HUE.sky },
                  { value: "1000to1500", label: t("1,000 to 1,500 Br/hr"), hint: t("Most fields sit here"), icon: Coins, hue: HUE.amber },
                  { value: "over1500", label: t("Over 1,500 Br/hr"), hint: t("Bigger or premium pitches"), icon: Gem, hue: HUE.violet },
                ]}
              />
              <PickMenu
                label={t("Sort")}
                title={t("Sort fields by")}
                icon={ArrowUpDown}
                value={sort}
                quiet="recommended"
                onChange={setSort}
                options={[
                  { value: "recommended", label: t("Recommended"), hint: t("Open hours, your areas, then distance"), icon: Sparkles, hue: HUE.green },
                  { value: "closest", label: t("Closest"), hint: point ? t("From where you are") : t("Set your location first"), icon: Navigation, hue: HUE.sky },
                  { value: "available", label: t("Most available"), hint: t("Most open hours today"), icon: CalendarCheck, hue: HUE.green },
                  { value: "price-asc", label: t("Price, low to high"), hint: t("Cheapest first"), icon: ArrowDownNarrowWide, hue: HUE.amber },
                  { value: "price-desc", label: t("Price, high to low"), hint: t("Priciest first"), icon: ArrowUpWideNarrow, hue: HUE.amber },
                  { value: "rating", label: t("Highest rated"), hint: t("What players thought"), icon: Star, hue: HUE.violet },
                ]}
              />
              <div role="group" aria-label={t("Layout")} className="pk-pl__seg pk-pl__layout">
                <button type="button" aria-label={t("Grid view")} aria-pressed={view === "grid"} className={cn(view === "grid" && "is-on")} onClick={() => setView("grid")}>
                  <LayoutGrid className="h-4 w-4" aria-hidden />
                </button>
                <button type="button" aria-label={t("List view")} aria-pressed={view === "list"} className={cn(view === "list" && "is-on")} onClick={() => setView("list")}>
                  <List className="h-4 w-4" aria-hidden />
                </button>
              </div>
            </div>
          </div>

          <p className="pk-pl__count" aria-live="polite">
            <b>
              {shown.length} {t(shown.length === 1 ? "field" : "fields")}
            </b>
            , <span>{openCount} {t("open")}</span>
            {filtered && (
              <>
                {". "}
                <button type="button" onClick={clearAll}>
                  {t("Clear filters")}
                </button>
              </>
            )}
          </p>

          {shown.length === 0 && (
            <div className="pk-pl__none">
              <p>{t("No fields match these filters")}</p>
              <p>{t("Try another area or pitch size.")}</p>
            </div>
          )}

          {view === "grid" ? (
            <div className="pk-pl__cards">
              {shown.map(({ f, km, open, next }, i) => (
                <Link key={f.id} href={`/fields/${f.id}`} className="pk-pl__card" aria-label={f.name}>
                  <FieldArt field={f} lx={LX[i % LX.length]} />
                  <span className="pk-hm3__cardfade" aria-hidden />
                  <span className="pk-hm3__size">{f.field_type}</span>
                  <span className="pk-pl__cardtext">
                    <b>{f.name}</b>
                    <span className="pk-pl__cardplace">
                      <MapPin className="h-3.5 w-3.5" aria-hidden />
                      {fieldPlace(f)}
                    </span>
                    <span className="pk-pl__cardfacts">
                      {km != null && <span>{fmtKm(km)}</span>}
                      <span>{money(f.price_per_hour)} Br/hr</span>
                    </span>
                    <span className="pk-pl__cardfoot">
                      <span className={cn("pk-pl__avail", open > 0 && "is-open", !open && next && "is-later")}>{availLine(f, open, next)}</span>
                      <span className="pk-pl__go" aria-hidden>
                        <ArrowUpRight className="h-4 w-4" />
                      </span>
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <div className="pk-pl__list">
              {shown.map(({ f, km, open, next }, i) => (
                <Link key={f.id} href={`/fields/${f.id}`} className="pk-pl__lrow">
                  <FieldArt field={f} width={256} lx={LX[i % LX.length]} className="pk-pl__lthumb" />
                  <span className="pk-pl__lmid">
                    <b>{f.name}</b>
                    <span className="pk-pl__addr">
                      <MapPin className="h-3.5 w-3.5" aria-hidden />
                      <span>{km != null ? `${f.location_name}, ${fmtKm(km)}` : f.location_name}</span>
                    </span>
                    <span className="pk-pl__tags">
                      <span className="pk-hm3__chip">{f.field_type}</span>
                      <span className="pk-pl__tag">{fieldPlace(f)}</span>
                    </span>
                  </span>
                  <span className="pk-pl__lprice">
                    <span>
                      <b>{money(f.price_per_hour)}</b> Br/hr
                    </span>
                    <span className={cn("pk-pill", open > 0 ? "pk-pill--ok" : next ? "pk-pill--muted" : "pk-pill--warn")}>{availLine(f, open, next)}</span>
                  </span>
                  <span className="pk-pl__lgo" aria-hidden>
                    <ArrowUpRight className="h-4 w-4" />
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );

  const board = (
    <div className="pk-mt">
      <div className="pk-mt__pitch" role="group" aria-label={myGroup ? t(`${myGroup.title} squad, ${filled} of ${max} spots filled`) : t("Your squad")}>
        <svg viewBox="0 0 600 290" preserveAspectRatio="none" aria-hidden className="pk-mt__lines">
          <g fill="none" stroke="#fff" strokeOpacity="0.22" strokeWidth="2">
            <rect x="14" y="12" width="572" height="266" rx="6" />
            <line x1="300" y1="12" x2="300" y2="278" />
            <ellipse cx="300" cy="145" rx="52" ry="38" />
            <rect x="14" y="78" width="66" height="134" />
            <rect x="520" y="78" width="66" height="134" />
          </g>
        </svg>
        {spots.map((p, k) => {
          const m = order[k];
          const style = { left: `${p.x}%`, top: `${p.y}%` } as CSSProperties;
          if (m) {
            const name = m.player?.full_name ?? t("Player");
            return (
              <span key={k} className={cn("pk-mt__tok", m.player_id === profile.id && "is-me")} style={style} title={name}>
                {m.player?.avatar_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={m.player.avatar_url} alt="" />
                ) : (
                  initials(name)
                )}
                <span className="sr-only">{name}</span>
              </span>
            );
          }
          if (myGroup && k < filled) {
            return (
              <span key={k} className="pk-mt__tok" style={style}>
                <span className="sr-only">{t("A player")}</span>
              </span>
            );
          }
          return (
            <Link key={k} href={myGroup ? groupHref : "/groups"} className="pk-mt__tok pk-mt__open" style={style} aria-label={myGroup ? t("Invite a player to this spot") : t("Find a group to join")}>
              <Plus className="h-4 w-4" aria-hidden />
            </Link>
          );
        })}
        {myGroup && (
          <span className="pk-mt__label">
            {myGroup.title}, {filled} {t("of")} {max}
          </span>
        )}
      </div>

      <div className="pk-mt__info">
        {myGroup && nextMatch ? (
          <>
            <div className="pk-mt__when">
              <DisplayTitle
                as="p"
                text={`${fmtDay(nextMatch.date, { weekday: "short", day: "numeric", month: "short" })}, ${hm(nextMatch.start)}`}
                className="pk-mt__big"
              />
              <span>{kickoff(nextMatch)}</span>
            </div>
            <div className="pk-mt__what">
              <b>{nextMatch.title}</b>
              <span>
                {nextMatch.fieldName}, {nextMatch.subCity}
                {nextField ? `, ${nextField.field_type}` : ""}, {filled} {t("of")} {max} {t("in")}
              </span>
            </div>
            <div className="pk-mt__acts">
              <Link href={`/groups/${nextMatch.groupId}?tab=chat`} className="pk-kb pk-kb--primary pk-kb--sm pk-kb--noic pk-kb--nogo">
                <span className="pk-kb__t">{t("Group chat")}</span>
              </Link>
              {spotsLeft > 0 && (
                <Link href={groupHref} className="pk-kb pk-kb--soft pk-kb--sm pk-kb--noic pk-kb--nogo">
                  <span className="pk-kb__t">{spotsLeft === 1 ? t("Invite the last one") : spotsLeft === 2 ? t("Invite the last two") : t("Invite players")}</span>
                </Link>
              )}
            </div>
          </>
        ) : myGroup ? (
          <>
            <div className="pk-mt__what">
              <b className="is-big">{t("No match booked yet")}</b>
              <span>{t(`${myGroup.title} has ${filled} of ${max} players. Fill the open spots, then book a field together.`)}</span>
            </div>
            <div className="pk-mt__bar" role="img" aria-label={t(`${filled} of ${max} spots filled`)} style={{ gridTemplateColumns: `repeat(${max}, minmax(0, 1fr))` }}>
              {Array.from({ length: max }, (_, k) => (
                <span key={k} className={cn(k < filled && "is-on")} />
              ))}
            </div>
            <div className="pk-mt__acts">
              <Link href={groupHref} className="pk-kb pk-kb--primary pk-kb--sm pk-kb--noic pk-kb--nogo">
                <span className="pk-kb__t">{t("Invite players")}</span>
              </Link>
              <button type="button" onClick={toFields} className="pk-kb pk-kb--soft pk-kb--sm pk-kb--noic pk-kb--nogo">
                <span className="pk-kb__t">{t("Book a field")}</span>
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="pk-mt__what">
              <b className="is-big">{t("No group yet")}</b>
              <span>{t("Join an open group that needs players, or start your own and book a field together.")}</span>
            </div>
            <div className="pk-mt__acts">
              <Link href="/groups" className="pk-kb pk-kb--primary pk-kb--sm pk-kb--noic pk-kb--nogo">
                <span className="pk-kb__t">{t("Find an open group")}</span>
              </Link>
              <Link href="/groups/create" className="pk-kb pk-kb--soft pk-kb--sm pk-kb--noic pk-kb--nogo">
                <span className="pk-kb__t">{t("Create a group")}</span>
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );

  const matchesSection = (
    <section aria-labelledby="pl-h-matches" className="pk-pl__matches" hidden={pane !== "matches"}>
      <div className="pk-pl__mhead">
        <h2 id="pl-h-matches">{t("Matches")}</h2>
        <div role="group" aria-label={t("Show matches")} className="pk-pl__seg pk-pl__seg--card">
          <button type="button" aria-pressed={agendaTab === "upcoming"} className={cn(agendaTab === "upcoming" && "is-on")} onClick={() => setAgendaTab("upcoming")}>
            {t("Upcoming")} <span>{myMatches.length}</span>
          </button>
          <button type="button" aria-pressed={agendaTab === "played"} className={cn(agendaTab === "played" && "is-on")} onClick={() => setAgendaTab("played")}>
            {t("Played")} <span>{played.length}</span>
          </button>
        </div>
      </div>
      {agendaTab === "upcoming" ? (
        <>
          {board}
          {later.length > 0 && (
            <div className="pk-pl__later">
              <h3>{t("Later this week")}</h3>
              {later.map((m) => (
                <Link key={m.id} href={`/groups/${m.groupId}?tab=matches`} className="pk-pl__lmatch">
                  <span className="pk-pl__datetile">
                    <small>{fmtDay(m.date, { weekday: "short" })}</small>
                    <b>{fmtDay(m.date, { day: "numeric" })}</b>
                  </span>
                  <span className="pk-pl__lmtext">
                    <b>{m.title}</b>
                    <span>
                      {hm(m.start)}, {m.fieldName}, {m.subCity}
                    </span>
                  </span>
                  <span className="pk-pl__lmend">{myGroup && m.groupId === myGroup.id ? `${filled} ${t("of")} ${max} ${t("in")}` : ""}</span>
                </Link>
              ))}
            </div>
          )}
        </>
      ) : played.length ? (
        <div className="pk-pl__later">
          {played.slice(0, 12).map((m) => (
            <Link key={m.id} href={`/groups/${m.groupId}?tab=matches`} className="pk-pl__lmatch">
              <span className="pk-pl__datetile">
                <small>{fmtDay(m.date, { month: "short" })}</small>
                <b>{fmtDay(m.date, { day: "numeric" })}</b>
              </span>
              <span className="pk-pl__lmtext">
                <b>{m.title}</b>
                <span>
                  {hm(m.start)}, {m.fieldName}, {m.subCity}
                </span>
              </span>
              <span className="pk-pl__lmend">{t("Rate your team")}</span>
            </Link>
          ))}
        </div>
      ) : (
        <div className="pk-pl__empty">
          <p>{t("No matches played yet")}</p>
          <p>{t("After each game, who played and your ratings land here.")}</p>
        </div>
      )}
    </section>
  );

  // A slot drawn as a card, after the user's calendar reference: open hours bright with their price,
  // booked ones receding, the player's own and pickups tagged.
  const slotCard = (b: Block, top: number, height: number) => {
    const startH = hm(b.slot.start_time);
    return (
      <button
        key={b.key}
        type="button"
        className={cn("pk-sd__blk", `is-${b.kind}`, sel === b.key && "is-sel")}
        style={{ top, height }}
        aria-pressed={sel === b.key}
        aria-label={`${b.kind === "open" ? t("Open") : b.kind === "taken" ? t("Booked") : b.title}, ${b.field.name}, ${startH} ${t("to")} ${pad(endOf(b.slot))}`}
        onClick={() => {
          setSel(b.key);
          setAdding(null);
        }}
      >
        <span className="pk-sd__blktop">
          <b>{startH}</b>
          {b.kind === "mine" && <span className="pk-sd__tag">{t("Yours")}</span>}
          {b.kind === "pickup" && <span className="pk-sd__tag is-pickup">{t("Pickup")}</span>}
          {b.kind === "taken" && <Info className="h-3.5 w-3.5 pk-sd__info" aria-hidden />}
        </span>
        <small>{b.kind === "open" ? `${money(b.slot.price)} Br` : b.kind === "taken" ? t("Booked") : b.title}</small>
      </button>
    );
  };
  const hourRows = Array.from({ length: END - START }, (_, i) => START + i);

  const scheduleDesktop = (
    <section id="schedule" aria-labelledby="pl-h-dsch" className="pk-sd pk-pl__anchor">
      <div className="pk-sd__head">
        <h2 id="pl-h-dsch">{t("Schedule")}</h2>
        <div role="group" aria-label={t("View")} className="pk-pl__seg pk-sd__mode">
          <button type="button" aria-pressed={mode === "day"} className={cn(mode === "day" && "is-on")} onClick={() => (setMode("day"), setSel(null))}>
            {t("Daily")}
          </button>
          <button type="button" aria-pressed={mode === "week"} className={cn(mode === "week" && "is-on")} onClick={() => (setMode("week"), setSel(null), setAdding(null))}>
            {t("Weekly")}
          </button>
        </div>
        {mode === "week" ? (
          <PickMenu
            label={t("Field")}
            title={t("Show the week of")}
            icon={MapPin}
            value={wField?.f.id ?? ""}
            onChange={(v) => (setWFieldId(v), setSel(null))}
            options={ranked.slice(0, 12).map(({ f, km }, i) => ({
              value: f.id,
              label: f.name,
              hint: km != null ? `${f.sub_city}, ${fmtKm(km)}` : f.sub_city,
              icon: PitchIcon as unknown as LucideIcon,
              hue: [HUE.green, HUE.sky, HUE.amber, HUE.violet][i % 4],
            }))}
          />
        ) : (
          <PickMenu
            label={t("Fields")}
            title={t("Which fields to show")}
            icon={MapPin}
            value={pick}
            quiet="near"
            onChange={(v) => (setPick(v), setCol(0))}
            options={[
              { value: "near", label: t("Near you"), hint: point ? t("Closest first") : t("Set your location to sort by distance"), icon: Navigation, hue: HUE.sky },
              { value: "areas", label: t("Your areas"), hint: t("The sub cities in your preferences"), icon: MapPin, hue: HUE.green },
              { value: "open", label: t("Most open"), hint: t("Fields with the most free hours that day"), icon: CalendarCheck, hue: HUE.amber },
            ]}
          />
        )}
        <PickMenu
          label={t("Intervals")}
          title={t("Row height")}
          icon={Timer}
          value={step}
          quiet="60"
          onChange={setStep}
          options={[
            { value: "60", label: t("1 hr"), hint: t("A row per hour"), icon: Clock3, hue: HUE.green },
            { value: "30", label: t("30 min"), hint: t("Taller rows, easier to read"), icon: Timer, hue: HUE.sky },
          ]}
        />
        <div className="pk-sd__range" role="group" aria-label={t("Week")}>
          <button type="button" aria-label={t("Previous week")} disabled={weekOffset === 0} onClick={() => shiftWeek(-1)}>
            <ChevronLeft className="h-4 w-4" aria-hidden />
          </button>
          <span className="pk-sd__rangelabel" aria-live="polite">
            <CalendarDays className="h-4 w-4" aria-hidden />
            {range}
            {loadingWeek && <span className="sr-only">{t("Loading the week")}</span>}
          </span>
          <button type="button" aria-label={t("Next week")} disabled={weekOffset >= 8} onClick={() => shiftWeek(1)}>
            <ChevronRight className="h-4 w-4" aria-hidden />
          </button>
        </div>
        <button
          type="button"
          className="pk-kb pk-kb--primary pk-kb--sm pk-kb--noic pk-kb--nogo pk-sd__add"
          onClick={() => {
            setSel(null);
            setMode("day");
            setAdding({ start: "18:00" });
          }}
        >
          <span className="pk-kb__t">
            <Plus className="h-4 w-4" aria-hidden /> {t("Add event")}
          </span>
        </button>
      </div>

      {mode === "day" && (
        <div className="pk-sd__days" role="group" aria-label={t("Pick a day")}>
          {sWeek.map((ymd, i) => {
            const n = planOn(ymd);
            return (
              <button
                key={ymd}
                type="button"
                aria-pressed={day === i}
                className={cn(day === i && "is-on")}
                onClick={() => {
                  setDay(i);
                  setSel(null);
                  setAdding(null);
                }}
              >
                <span>
                  <small>{ymd === todayIso ? t("Today") : fmtDay(ymd, { weekday: "short" })}</small>
                  <b>{fmtDay(ymd, { month: "short", day: "numeric" })}</b>
                </span>
                {n > 0 && (
                  <span className="pk-sd__count" aria-label={t(`${n} on your plan`)}>
                    {n}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      <div className="pk-sd__wrap">
        <div className={cn("pk-sd__scroll", loadingWeek && "is-loading")}>
          <div className={cn("pk-sd__grid", mode === "week" ? "is-week" : "is-day")} style={{ "--hh": `${rowH}px`, "--rows": END - START } as CSSProperties}>
            <div className="pk-sd__corner">
              {mode === "day" && (
                <button type="button" aria-label={t("Earlier fields")} disabled={C === 0} onClick={() => setCol(Math.max(0, C - 1))}>
                  <ChevronLeft className="h-4 w-4" aria-hidden />
                </button>
              )}
            </div>
            {mode === "day" ? (
              <>
                <div className="pk-sd__colhead is-plan">
                  <span>
                    <b>{t("Your plan")}</b>
                    <small>{t("Tap an hour to add")}</small>
                  </span>
                </div>
                {cols.map(({ f, km }, ci) => (
                  <div key={f.id} className="pk-sd__colhead">
                    <span>
                      <b>{f.name}</b>
                      <small>{km != null ? `${f.sub_city}, ${fmtKm(km)}` : f.sub_city}</small>
                    </span>
                    {ci === cols.length - 1 && (
                      <button type="button" aria-label={t("More fields")} disabled={C + 4 >= ranked.length} onClick={() => setCol(C + 1)}>
                        <ChevronRight className="h-4 w-4" aria-hidden />
                      </button>
                    )}
                  </div>
                ))}
              </>
            ) : (
              sWeek.map((ymd) => (
                <div key={ymd} className={cn("pk-sd__colhead is-day", ymd === todayIso && "is-today")}>
                  <span>
                    <b>{`${fmtDay(ymd, { weekday: "short" })} ${fmtDay(ymd, { day: "numeric" })}`}</b>
                    <small>{ymd === todayIso ? t("Today") : fmtDay(ymd, { month: "short" })}</small>
                  </span>
                </div>
              ))
            )}
            <div className="pk-sd__hours">
              {hourRows.map((h, i) => (
                <span key={h} style={{ top: i * rowH + 8 }}>
                  {pad(h)}
                </span>
              ))}
            </div>
            {mode === "day" && (
              <div
                className="pk-sd__col is-plan"
                onClick={(e) => {
                  if (e.target !== e.currentTarget) return;
                  const h = Math.min(END - 1, START + Math.floor(e.nativeEvent.offsetY / rowH));
                  setSel(null);
                  setAdding({ start: pad(h) });
                }}
              >
                {plan.map((b) => {
                  const s0 = Math.max(START, b.start);
                  const e0 = Math.min(END, b.end);
                  if (e0 <= START || s0 >= END) return null;
                  return (
                    <button
                      key={b.key}
                      type="button"
                      className={cn("pk-sd__blk", b.kind === "event" ? "is-event" : "is-mine", sel === b.key && "is-sel")}
                      style={{ top: (s0 - START) * rowH + 3, height: Math.max(rowH / 2, (e0 - s0) * rowH) - 6 }}
                      aria-pressed={sel === b.key}
                      aria-label={`${b.title}, ${pad(b.start)} ${t("to")} ${pad(b.end)}`}
                      onClick={() => {
                        setSel(b.key);
                        setAdding(null);
                      }}
                    >
                      <span className="pk-sd__blktop">
                        <b>{pad(b.start)}</b>
                        <span className={cn("pk-sd__tag", b.kind === "event" && "is-event")}>{b.kind === "event" ? t("Event") : t("Yours")}</span>
                      </span>
                      <small>{b.title}</small>
                    </button>
                  );
                })}
              </div>
            )}
            {colBlocks.map((blocks, ci) => (
              <div key={mode === "day" ? cols[ci]?.f.id : sWeek[ci]} className={cn("pk-sd__col", mode === "week" && sWeek[ci] === todayIso && "is-today")}>
                {blocks.map((b) => {
                  const s0 = Math.max(START, hours(b.slot.start_time));
                  const e0 = Math.min(END, endOf(b.slot));
                  if (e0 <= START) return null;
                  return slotCard(b, (s0 - START) * rowH + 3, (e0 - s0) * rowH - 6);
                })}
              </div>
            ))}
          </div>
        </div>

        <aside aria-label={t("Details")} className="pk-sd__side">
          {adding ? (
            <EventForm days={sWeek} day={dayIso} start={adding.start} disabled={eventsNeedMigration} onDone={() => setAdding(null)} />
          ) : planSelected ? (
            <PlanDetails block={planSelected} />
          ) : selected ? (
            <SlotDetails block={selected} myGroup={myGroup} profileId={profile.id} />
          ) : (
            <>
              <div className="pk-sd__card">
                <h3>{mode === "day" ? fmtDay(dayIso, { weekday: "long", month: "short", day: "numeric" }) : wField?.f.name ?? t("This week")}</h3>
                <dl className="pk-sd__facts">
                  <div>
                    <dt>{t("Your plan")}</dt>
                    <dd>{mode === "day" ? planOn(dayIso) : sWeek.reduce((n, d) => n + planOn(d), 0)}</dd>
                  </div>
                  <div>
                    <dt>{t("Open pickups")}</dt>
                    <dd>{mode === "day" ? pickupsOn(dayIso) : sWeek.reduce((n, d) => n + pickupsOn(d), 0)}</dd>
                  </div>
                  <div>
                    <dt>{t("Open hours")}</dt>
                    <dd>{openHours || t("None")}</dd>
                  </div>
                  <div>
                    <dt>{mode === "day" ? t("Fields shown") : t("Week")}</dt>
                    <dd>{mode === "day" ? cols.length : range}</dd>
                  </div>
                </dl>
              </div>
              <div className="pk-sd__card">
                {openHours ? (
                  <>
                    <h3>{t(`${openHours} open ${openHours === 1 ? "hour" : "hours"}`)}</h3>
                    <p>{t("Pick a bright card in the grid to see the hour and book it.")}</p>
                  </>
                ) : (
                  <>
                    <h3>{t("Nothing free here")}</h3>
                    <p>{mode === "day" ? t("Every field shown is taken that day. Try another day or another set of fields.") : t("This field is taken all week. Try the next week or another field.")}</p>
                    {mode === "day" && day < 6 ? (
                      <button type="button" className="pk-kb pk-kb--soft pk-kb--sm pk-kb--noic pk-kb--nogo" onClick={() => setDay(day + 1)}>
                        <span className="pk-kb__t">{t("Try the next day")}</span>
                      </button>
                    ) : weekOffset < 8 ? (
                      <button type="button" className="pk-kb pk-kb--soft pk-kb--sm pk-kb--noic pk-kb--nogo" onClick={() => shiftWeek(1)}>
                        <span className="pk-kb__t">{t("Try the next week")}</span>
                      </button>
                    ) : null}
                  </>
                )}
              </div>
            </>
          )}
        </aside>
      </div>
    </section>
  );

  const schedulePhone = (
    <section aria-labelledby="pl-h-msch" className="pk-pm">
      <div className="pk-pm__head">
        <h2 id="pl-h-msch">{weekOffset === 0 ? t("This week") : weekOffset === 1 ? t("Next week") : t(`In ${weekOffset} weeks`)}</h2>
        <span>
          <button type="button" className="pk-pm__wk" aria-label={t("Previous week")} disabled={weekOffset === 0} onClick={() => shiftWeek(-1)}>
            <ChevronLeft className="h-4 w-4" aria-hidden />
          </button>
          {range}
          <button type="button" className="pk-pm__wk" aria-label={t("Next week")} disabled={weekOffset >= 8} onClick={() => shiftWeek(1)}>
            <ChevronRight className="h-4 w-4" aria-hidden />
          </button>
        </span>
      </div>
      <div className="pk-pm__days" role="group" aria-label={t("Pick a day")}>
        {agendaDays.map((d) => (
          <button
            key={d.ymd}
            type="button"
            aria-pressed={mday === d.i}
            aria-label={fmtDay(d.ymd, { weekday: "long", month: "short", day: "numeric" })}
            className={cn(mday === d.i && "is-on")}
            onClick={() => setMday(mday === d.i ? null : d.i)}
          >
            <small>{dow(d.ymd, d.i)}</small>
            <b>{fmtDay(d.ymd, { day: "numeric" })}</b>
            <i className={cn((gamesOn(d.ymd) || pickupsOn(d.ymd)) && "is-busy")} aria-hidden />
          </button>
        ))}
      </div>
      {mAdding && <EventForm days={sWeek} day={sWeek[mday ?? 0]} start="18:00" disabled={eventsNeedMigration} onDone={() => setMAdding(false)} pickDay />}
      <div className="pk-pm__chips" role="group" aria-label={t("Show")}>
        <button type="button" className="pk-nchip pk-pm__addchip" aria-expanded={mAdding} onClick={() => setMAdding((v) => !v)}>
          <Plus className="h-3.5 w-3.5" aria-hidden /> {t("Add event")}
        </button>
        {(
          [
            ["all", t("All")],
            ["group", t("Group matches")],
            ["pickup", t("Pickup")],
          ] as const
        ).map(([k, label]) => (
          <button key={k} type="button" aria-pressed={mchip === k} className={cn("pk-nchip", mchip === k && "is-on")} onClick={() => setMchip(k)}>
            {label}
          </button>
        ))}
      </div>
      {!weekBusy ? (
        <div className="pk-pm__free">
          <span>{t("Your week is free.")}</span>
          <button type="button" onClick={toFields} className="pk-kb pk-kb--primary pk-kb--sm pk-kb--noic pk-kb--nogo">
            <span className="pk-kb__t">{t("Find a field")}</span>
          </button>
        </div>
      ) : (
        <ol className="pk-pm__agenda">
          {agendaRows.map((r, i) =>
            "gap" in r ? (
              <li key={`g${i}`} className="pk-pm__gap">
                <span>{r.gap}</span>
                <i aria-hidden />
              </li>
            ) : (
              <li key={r.day.ymd} className="pk-pm__day">
                <div className="pk-pm__dayhead">
                  <DisplayTitle as="h3" text={`${fmtDay(r.day.ymd, { weekday: "short" })} ${fmtDay(r.day.ymd, { day: "numeric" })}`} className="pk-pm__daylabel" />
                  <span>{relDay(r.day.ymd)}</span>
                </div>
                {r.day.fixtures.map((m) => {
                  const f = fieldById.get(m.fieldId);
                  const mineGroup = myGroup && m.groupId === myGroup.id ? myGroup : null;
                  return (
                    <Link key={m.id} href={`/groups/${m.groupId}?tab=matches`} className="pk-pm__fixture">
                      <span className="pk-pm__team">
                        <DisplayTitle as="span" text={m.title} className="pk-pm__teamname" />
                        {mineGroup && (
                          <small>
                            {mineGroup.current_players} {t("of")} {mineGroup.max_players} {t("in")}
                          </small>
                        )}
                      </span>
                      <span className="pk-pm__kick">
                        <b>{hm(m.start)}</b>
                        <small>
                          {m.fieldName}, {m.subCity}
                        </small>
                      </span>
                      <span className="pk-pm__team is-end">
                        <DisplayTitle as="span" text={f?.field_type ?? m.subCity} className="pk-pm__teamname" />
                        {mineGroup && <small>{mineGroup.max_players - mineGroup.current_players > 0 ? t(`${mineGroup.max_players - mineGroup.current_players} spots open`) : t("Full")}</small>}
                      </span>
                    </Link>
                  );
                })}
                {r.day.own.map((b) => (
                  <PlanRow key={b.key} block={b} />
                ))}
                {r.day.picks.map(({ group, slot, field }) => {
                  const pct = Math.round((group.current_players / group.max_players) * 100);
                  const len = endOf(slot) - hours(slot.start_time);
                  return (
                    <article key={group.id} className="pk-pm__pickup">
                      <span className="pk-pm__start">
                        <b>{hm(slot.start_time)}</b>
                        <small>{len === 1 ? t("1 hr") : len % 1 ? `${Math.round(len * 60)} min` : t(`${len} hr`)}</small>
                      </span>
                      <span className="pk-pm__ptext">
                        <b>
                          {group.title}
                          {field ? `, ${field.field_type}` : ""}
                        </b>
                        <span>{field ? `${field.name}, ${field.sub_city}` : ""}</span>
                        <span className="pk-pm__fill">
                          <i>
                            <i style={{ width: `${pct}%` }} />
                          </i>
                          {group.current_players} {t("of")} {group.max_players} {t("players")}
                        </span>
                      </span>
                      <Link href={`/groups/${group.id}`} className="pk-pm__join" aria-label={t(`Join ${group.title}`)}>
                        <Plus className="h-5 w-5" aria-hidden />
                      </Link>
                    </article>
                  );
                })}
              </li>
            ),
          )}
        </ol>
      )}
    </section>
  );

  return (
    <div className="pk-pl">
      <header className="pk-pl__head">
        <DisplayTitle as="h1" text={t("Play")} className="pk-pl__title" />
        <div className="pk-pl__tools">
          <LocationPill className="pk-pl__loc" />
          <span className="pk-pl__bell">
            <ChromeBell />
          </span>
        </div>
      </header>

      {schedulePhone}

      <div id="matches" className="pk-pl__switch pk-pl__anchor" role="tablist" aria-label={t("Fields or matches")}>
        <span id="fields" className="pk-pl__anchor" aria-hidden />
        {(
          [
            ["fields", t("Fields")],
            ["matches", t("Matches")],
          ] as const
        ).map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={pane === k} className={cn(pane === k && "is-on")} onClick={() => setPane(k)}>
            {label}
          </button>
        ))}
      </div>

      {matchesSection}
      {fieldsSection}
      {scheduleDesktop}
    </div>
  );
}

function SlotDetails({ block, myGroup, profileId }: { block: { kind: "mine" | "pickup" | "taken" | "open"; slot: FieldSlot; field: FieldWithWeek; km: number | null; title: string; group?: ExploreGroup }; myGroup: ExploreGroup | null; profileId: string }) {
  const t = useT();
  const s = block.slot;
  const end = s.end_time === "00:00" ? "24:00" : hm(s.end_time);
  const group = block.kind === "mine" ? myGroup : block.group ?? null;
  const status =
    block.kind === "mine"
      ? t("Booked for your group")
      : block.kind === "pickup" && block.group
        ? t(`${block.group.max_players - block.group.current_players} spots left`)
        : block.kind === "open"
          ? t("Open to book")
          : t("Taken");
  const people = (group?.members ?? []).filter((m) => m.status === "active").slice(0, 4);
  let action: ReactNode = null;
  if (block.kind === "open")
    action = (
      <Link href={`/fields/${block.field.id}`} className="pk-kb pk-kb--primary pk-kb--sm pk-kb--noic pk-kb--nogo">
        <span className="pk-kb__t">{t("Book this slot")}</span>
      </Link>
    );
  else if (block.kind === "pickup" && block.group)
    action = (
      <Link href={`/groups/${block.group.id}`} className="pk-kb pk-kb--primary pk-kb--sm pk-kb--noic pk-kb--nogo">
        <span className="pk-kb__t">{t("Ask to join")}</span>
      </Link>
    );
  else if (block.kind === "mine" && myGroup)
    action = (
      <Link href={`/groups/${myGroup.id}`} className="pk-kb pk-kb--soft pk-kb--sm pk-kb--noic pk-kb--nogo">
        <span className="pk-kb__t">{t("Invite players")}</span>
      </Link>
    );
  return (
    <>
      <div className="pk-sd__card">
        <h3>{block.kind === "mine" || block.kind === "pickup" ? t("Match") : block.kind === "open" ? t("Open slot") : t("Taken slot")}</h3>
        <dl className="pk-sd__facts">
          <div>
            <dt>{t("Date")}</dt>
            <dd>{fmtDay(s.date, { weekday: "short", month: "short", day: "numeric" })}</dd>
          </div>
          <div>
            <dt>{t("Time")}</dt>
            <dd>
              {hm(s.start_time)} {t("to")} {end}
            </dd>
          </div>
          <div>
            <dt>{t("Field")}</dt>
            <dd>{block.field.name}</dd>
          </div>
          <div>
            <dt>{t("Area")}</dt>
            <dd>{block.km != null ? `${block.field.sub_city}, ${fmtKm(block.km)}` : block.field.sub_city}</dd>
          </div>
          <div>
            <dt>{t("Price")}</dt>
            <dd>{money(s.price)} Br</dd>
          </div>
          <div>
            <dt>{t("Status")}</dt>
            <dd>{status}</dd>
          </div>
        </dl>
      </div>
      {(group || action) && (
        <div className="pk-sd__card">
          {group && (
            <h3 className="is-sm">
              {group.title}, {group.current_players} {t("of")} {group.max_players} {t("in")}
            </h3>
          )}
          {people.map((m) => (
            <div key={m.id} className="pk-sd__person">
              <span className={cn("pk-sd__face", m.player_id === profileId && "is-me")} aria-hidden>
                {initials(m.player?.full_name ?? "?")}
              </span>
              <span>
                <b>{m.player?.full_name ?? t("Player")}</b>
                <small>{m.role_in_group === "captain" ? t("Organizer") : m.role_in_group === "admin" ? t("Admin") : t("Player")}</small>
              </span>
              {group && Number(group.price_per_player) > 0 && <em>{money(group.price_per_player)} Br</em>}
            </div>
          ))}
          {group && group.current_players > people.length && (
            <p>{t(`${group.current_players - people.length} more ${group.current_players - people.length === 1 ? "player is" : "players are"} in.`)}</p>
          )}
          {action}
        </div>
      )}
    </>
  );
}

type PlanBlock = {
  key: string;
  kind: "event" | "booking" | "match";
  start: number;
  end: number;
  title: string;
  sub: string;
  event?: PlayerEvent;
  booking?: BookingWithRelations;
  match?: MatchRow;
};

const clock = (h: number) => (h >= 24 ? "24:00" : `${String(Math.floor(h)).padStart(2, "0")}:${h % 1 ? "30" : "00"}`);
const TIMES = Array.from({ length: 36 }, (_, i) => clock(6 + i / 2));

/** Adds one of the player's own events: a name, a day, a start and an end, and a note if they like. */
function EventForm({ days, day, start, disabled, onDone, pickDay = false }: { days: string[]; day: string; start: string; disabled: boolean; onDone: () => void; pickDay?: boolean }) {
  const t = useT();
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(day);
  const [from, setFrom] = useState(start);
  const startIdx = Math.max(0, TIMES.indexOf(from));
  const [to, setTo] = useState(TIMES[Math.min(TIMES.length - 1, startIdx + 2)] ?? "00:00");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start$] = useTransition();
  useEffect(() => {
    setDate(day);
    setFrom(start);
    const i = Math.max(0, TIMES.indexOf(start));
    setTo(TIMES[Math.min(TIMES.length - 1, i + 2)] ?? "00:00");
  }, [day, start]);
  const ends = [...TIMES.filter((x) => x > from), "00:00"];
  const save = () =>
    start$(async () => {
      setError(null);
      const res = await addPlayerEvent({ title, date, start: from, end: to === "24:00" ? "00:00" : to, note });
      if (!res.ok) {
        setError(t(res.error ?? "Could not save the event."));
        return;
      }
      router.refresh();
      onDone();
    });
  return (
    <form
      className="pk-sd__card pk-ev"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <h3>{t("Add to your plan")}</h3>
      {disabled ? (
        <p>{t("Your own events need a database update first. Ask an admin to run the player events update.")}</p>
      ) : (
        <>
          <label className="pk-ev__field">
            <span>{t("What")}</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} required placeholder={t("Training run, a friendly elsewhere")} />
          </label>
          {pickDay ? (
            <div className="pk-ev__field">
              <span>{t("Day")}</span>
              <PickMenu
                label={t("Day")}
                title={t("Which day")}
                icon={CalendarDays}
                value={date}
                onChange={setDate}
                options={days.map((d) => ({ value: d, label: fmtDay(d, { weekday: "long", month: "short", day: "numeric" }) }))}
                className="pk-ev__pick"
              />
            </div>
          ) : (
            <p className="pk-ev__day">{fmtDay(date, { weekday: "long", month: "short", day: "numeric" })}</p>
          )}
          <div className="pk-ev__times">
            <div className="pk-ev__field">
              <span>{t("From")}</span>
              <PickMenu
                label={t("From")}
                title={t("Starts at")}
                icon={Clock3}
                value={from}
                onChange={(v) => {
                  setFrom(v);
                  if (to !== "00:00" && to <= v) setTo(TIMES[Math.min(TIMES.length - 1, TIMES.indexOf(v) + 2)] ?? "00:00");
                }}
                options={TIMES.map((x) => ({ value: x, label: x }))}
                className="pk-ev__pick"
              />
            </div>
            <div className="pk-ev__field">
              <span>{t("To")}</span>
              <PickMenu
                label={t("To")}
                title={t("Ends at")}
                icon={Clock3}
                value={to}
                onChange={setTo}
                options={ends.map((x) => ({ value: x, label: x === "00:00" ? t("Midnight") : x }))}
                className="pk-ev__pick"
              />
            </div>
          </div>
          <label className="pk-ev__field">
            <span>{t("Note")}</span>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={280} rows={2} placeholder={t("Optional")} />
          </label>
          {error && <p className="pk-ev__error" role="alert">{error}</p>}
        </>
      )}
      <div className="pk-ev__acts">
        {!disabled && (
          <button type="submit" disabled={pending || !title.trim()} className="pk-kb pk-kb--primary pk-kb--sm pk-kb--noic pk-kb--nogo">
            <span className="pk-kb__t">{pending ? t("Saving") : t("Save event")}</span>
          </button>
        )}
        <button type="button" onClick={onDone} className="pk-kb pk-kb--soft pk-kb--sm pk-kb--noic pk-kb--nogo">
          <span className="pk-kb__t">{t("Cancel")}</span>
        </button>
      </div>
    </form>
  );
}

function RemoveEvent({ id }: { id: string }) {
  const t = useT();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <button
        type="button"
        disabled={pending}
        className="pk-kb pk-kb--soft pk-kb--sm pk-kb--noic pk-kb--nogo pk-ev__remove"
        onClick={() =>
          start(async () => {
            const res = await deletePlayerEvent(id);
            if (res.ok) router.refresh();
            else setError(t(res.error ?? "Could not remove the event."));
          })
        }
      >
        <span className="pk-kb__t">{pending ? t("Removing") : t("Remove event")}</span>
      </button>
      {error && <p className="pk-ev__error" role="alert">{error}</p>}
    </>
  );
}

function PlanDetails({ block }: { block: PlanBlock }) {
  const t = useT();
  const b = block.booking;
  const m = block.match;
  return (
    <div className="pk-sd__card">
      <h3>{block.kind === "event" ? t("Your event") : block.kind === "booking" ? t("Your booking") : t("Your match")}</h3>
      <dl className="pk-sd__facts">
        <div>
          <dt>{t("What")}</dt>
          <dd>{block.title}</dd>
        </div>
        <div>
          <dt>{t("Time")}</dt>
          <dd>
            {clock(block.start)} {t("to")} {clock(block.end)}
          </dd>
        </div>
        {b && (
          <>
            <div>
              <dt>{t("Status")}</dt>
              <dd>{block.sub}</dd>
            </div>
            <div>
              <dt>{t("Payment")}</dt>
              <dd>{b.payment_status === "paid" ? t("Paid") : b.payment_status === "refunded" ? t("Refunded") : t("Not paid yet")}</dd>
            </div>
          </>
        )}
        {m && (
          <div>
            <dt>{t("Field")}</dt>
            <dd>
              {m.fieldName}, {m.subCity}
            </dd>
          </div>
        )}
      </dl>
      {block.kind === "event" && block.sub && <p>{block.sub}</p>}
      {block.event && <RemoveEvent id={block.event.id} />}
      {b?.field && (
        <Link href={`/fields/${b.field.id}`} className="pk-kb pk-kb--soft pk-kb--sm pk-kb--noic pk-kb--nogo">
          <span className="pk-kb__t">{t("Open the field")}</span>
        </Link>
      )}
      {m && (
        <Link href={`/groups/${m.groupId}?tab=matches`} className="pk-kb pk-kb--soft pk-kb--sm pk-kb--noic pk-kb--nogo">
          <span className="pk-kb__t">{t("Open the match")}</span>
        </Link>
      )}
    </div>
  );
}

/** One of the player's own events or bookings in the phone agenda. */
function PlanRow({ block }: { block: PlanBlock }) {
  const t = useT();
  const len = block.end - block.start;
  return (
    <article className={cn("pk-pm__pickup pk-pm__own", block.kind === "event" && "is-event")}>
      <span className="pk-pm__start">
        <b>{clock(block.start)}</b>
        <small>{len === 1 ? t("1 hr") : len % 1 ? `${Math.round(len * 60)} min` : t(`${len} hr`)}</small>
      </span>
      <span className="pk-pm__ptext">
        <b>{block.title}</b>
        <span>{block.kind === "event" ? block.sub || t("Your event") : block.sub}</span>
      </span>
      {block.event && <RemoveEventIcon id={block.event.id} title={block.title} />}
    </article>
  );
}

function RemoveEventIcon({ id, title }: { id: string; title: string }) {
  const t = useT();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      className="pk-pm__join is-quiet"
      disabled={pending}
      aria-label={t(`Remove ${title}`)}
      onClick={() =>
        start(async () => {
          const res = await deletePlayerEvent(id);
          if (res.ok) router.refresh();
        })
      }
    >
      <X className="h-5 w-5" aria-hidden />
    </button>
  );
}
