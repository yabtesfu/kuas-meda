"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition, type CSSProperties, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDownNarrowWide,
  ArrowUpDown,
  ArrowUpRight,
  ArrowUpWideNarrow,
  Banknote,
  CalendarCheck,
  CalendarDays,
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
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { ChromeBell } from "@/components/player/player-shell";
import { PickMenu } from "@/components/player/pick-menu";
import { PitchIcon } from "@/components/player/player-rail";
import { DisplayTitle } from "@/components/display-title";
import { FieldArt } from "@/components/player/field-art";
import { SubCityIcon } from "@/components/places/sub-city-icon";
import { fmtKm, kmTo, LocationPill, usePlayerLocation } from "@/components/player/player-location";
import { useT } from "@/lib/i18n";
import { cn, comparePrice, hasPrice, initials, takesSize } from "@/lib/utils";
import { addDays } from "@/lib/fields/availability";
import { AREA_PREFIX, PLACES, fieldInPlace, fieldPlace, neighbourhood, placeText } from "@/lib/locations";
import type { FieldWithWeek } from "@/lib/data/fields";
import type { ExploreGroup } from "@/lib/data/groups";
import type { MatchRow } from "@/lib/data/player";
import type { BookingWithRelations, FieldSlot, PlayerPreferences, Profile } from "@/types/database";
import type { PlayerEvent } from "@/lib/data/events";
import { addPlayerEvent, deletePlayerEvent } from "@/app/dashboard/player/event-actions";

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
  /** Their last bookings that are over or were cancelled, newest first. */
  recent: BookingWithRelations[];
  /** The player's own events for the next eight weeks. */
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

export function PlayPage({ profile, fields, myGroup, openGroups, upcoming, history, prefs, todayIso, bookings, recent, events, eventsNeedMigration, initialPane }: PlayProps) {
  const t = useT();
  const [pane, setPane] = useState<Pane>(initialPane);
  // Set once the player switches panes, so the pane slides in on a switch but not on arrival.
  const [moved, setMoved] = useState(false);
  const switchPane = (k: Pane) => {
    setMoved(true);
    setPane(k);
  };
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

  // Every sub city of Addis Ababa, those with fields first, so the list shows the whole city.
  const subCount = (s: string) => fields.filter((f) => f.sub_city === s).length;
  const subs = [...new Set([...PLACES.subCities.map((s) => s.name), ...fields.map((f) => f.sub_city)])].sort((a, b) => subCount(b) - subCount(a) || a.localeCompare(b));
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
    .filter((f) => (sub === "all" || f.sub_city === sub) && (!area || fieldInPlace(f, AREA_PREFIX + area)) && (size === "all" || takesSize(f, size)) && priceOk(Number(f.price_per_hour)))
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
          return comparePrice(a.f.price_per_hour, b.f.price_per_hour);
        case "price-desc":
          return comparePrice(a.f.price_per_hour, b.f.price_per_hour, -1);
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

  // ============================ YOUR PLAN ==================================
  // Three lists in place of the old schedule: what is coming up (the player's own
  // events and their group's matches), the fields they booked, and their last bookings.
  type Coming = { key: string; date: string; start: string; end: string; title: string; line: string; kind: "event" | "match"; href?: string; event?: PlayerEvent };
  const coming: Coming[] = [
    ...events
      .filter((e) => e.date >= todayIso)
      .map((e) => ({ key: `e:${e.id}`, date: e.date, start: hm(e.start_time), end: e.end_time.startsWith("00:00") ? "24:00" : hm(e.end_time), title: e.title, line: e.note ?? "", kind: "event" as const, event: e })),
    ...myMatches.map((m) => ({ key: `m:${m.id}`, date: m.date, start: hm(m.start), end: hm(m.end), title: m.title, line: `${m.fieldName}, ${m.subCity}`, kind: "match" as const, href: `/groups/${m.groupId}?tab=matches` })),
  ].sort((a, b) => `${a.date}${a.start}`.localeCompare(`${b.date}${b.start}`));
  const booked = [...bookings].sort((a, b) => `${a.slot?.date}${a.slot?.start_time}`.localeCompare(`${b.slot?.date}${b.slot?.start_time}`));
  const [adding, setAdding] = useState(false);
  const [allComing, setAllComing] = useState(false);
  const addDaysList = Array.from({ length: 56 }, (_, i) => addDays(todayIso, i));
  const toFields = () => {
    setPane("fields");
    document.getElementById("fields")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const relDay = (ymd: string) => {
    const d = daysBetween(todayIso, ymd);
    return d === 0 ? t("Today") : d === 1 ? t("Tomorrow") : d < 7 ? fmtDay(ymd, { weekday: "long" }) : t(`In ${d} days`);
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
            {[{ key: "all", label: t("All fields"), n: fields.length }, ...subs.map((s) => ({ key: s, label: s, n: subCount(s) }))].map((c, i) => (
              <div key={c.key} className={cn("pk-pl__catitem", c.n === 0 && "is-empty")}>
                <button type="button" aria-pressed={sub === c.key && !area} aria-expanded={c.key === "all" ? undefined : sub === c.key} className={cn("pk-pl__cat", sub === c.key && "is-on", sub === c.key && area && "is-parent")} onClick={() => pickSub(c.key)}>
                  <span className="pk-pl__catchip" style={{ "--row-hue": SUB_HUE[i % SUB_HUE.length] } as CSSProperties} aria-hidden>
                    {c.key === "all" ? <MapPin className="h-[17px] w-[17px]" strokeWidth={1.8} /> : <SubCityIcon name={c.key} className="h-[17px] w-[17px]" strokeWidth={1.8} />}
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
                      <span>{hasPrice(f.price_per_hour) ? `${money(f.price_per_hour)} Br/hr` : t("No price yet")}</span>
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
                      {hasPrice(f.price_per_hour) ? (
                        <>
                          <b>{money(f.price_per_hour)}</b> Br/hr
                        </>
                      ) : (
                        t("No price yet")
                      )}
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

  const dateTile = (ymd: string) => (
    <span className="pk-yp__date" aria-hidden>
      <small>{fmtDay(ymd, { month: "short" })}</small>
      <b>{fmtDay(ymd, { day: "numeric" })}</b>
    </span>
  );
  const shownComing = allComing ? coming : coming.slice(0, 5);

  const planSection = (
    <section id="plan" aria-label={t("Your plan")} className="pk-yp pk-pl__anchor">
      <article className="pk-yp__card" aria-labelledby="pl-h-coming">
        <header className="pk-yp__head">
          <span className="pk-yp__ic" style={{ "--hue": HUE.violet } as CSSProperties} aria-hidden>
            <CalendarDays className="h-4 w-4" />
          </span>
          <h2 id="pl-h-coming">{t("Upcoming events")}</h2>
          <span className="pk-yp__count">{coming.length}</span>
          <button type="button" className="pk-yp__add" aria-expanded={adding} onClick={() => setAdding((v) => !v)}>
            {adding ? <X className="h-3.5 w-3.5" aria-hidden /> : <Plus className="h-3.5 w-3.5" aria-hidden />}
            {adding ? t("Close") : t("Add event")}
          </button>
        </header>
        {adding && <EventForm days={addDaysList} day={todayIso} start="18:00" disabled={eventsNeedMigration} onDone={() => setAdding(false)} pickDay />}
        {coming.length ? (
          <ol className="pk-yp__list">
            {shownComing.map((c) => {
              const body = (
                <>
                  {dateTile(c.date)}
                  <span className="pk-yp__text">
                    <b>{c.title}</b>
                    <span>
                      {relDay(c.date)}, {c.start} {t("to")} {c.end}
                      {c.line ? `, ${c.line}` : ""}
                    </span>
                  </span>
                  <span className={cn("pk-yp__tag", c.kind === "match" ? "is-match" : "is-event")}>{c.kind === "match" ? t("Group match") : t("Your event")}</span>
                </>
              );
              return (
                <li key={c.key} className="pk-yp__row">
                  {c.href ? (
                    <Link href={c.href} className="pk-yp__link">
                      {body}
                    </Link>
                  ) : (
                    <div className="pk-yp__link">{body}</div>
                  )}
                  {c.event && <RemoveEventIcon id={c.event.id} title={c.title} />}
                </li>
              );
            })}
          </ol>
        ) : (
          !adding && (
            <div className="pk-yp__empty">
              <p>{t("Nothing planned yet")}</p>
              <p>{t("Add a training run or a game elsewhere, and your group's matches land here too.")}</p>
            </div>
          )
        )}
        {coming.length > 5 && (
          <button type="button" className="pk-yp__more" onClick={() => setAllComing((v) => !v)}>
            {allComing ? t("Show fewer") : t(`Show all ${coming.length}`)}
          </button>
        )}
      </article>

      <article className="pk-yp__card" aria-labelledby="pl-h-booked">
        <header className="pk-yp__head">
          <span className="pk-yp__ic" style={{ "--hue": HUE.green } as CSSProperties} aria-hidden>
            <CalendarCheck className="h-4 w-4" />
          </span>
          <h2 id="pl-h-booked">{t("Booked events")}</h2>
          <span className="pk-yp__count">{booked.length}</span>
        </header>
        {booked.length ? (
          <ol className="pk-yp__list">
            {booked.map((b) => {
              const tone = b.status === "approved" ? "ok" : "warn";
              const label = b.status === "approved" ? t("Booked") : b.status === "held" ? t("Held while you pay") : t("Waiting for the field");
              return (
                <li key={b.id} className="pk-yp__row">
                  <Link href={b.field ? `/fields/${b.field.id}` : "/fields"} className="pk-yp__link">
                    {b.slot ? dateTile(b.slot.date) : null}
                    <span className="pk-yp__text">
                      <b>{b.field?.name ?? t("Your booking")}</b>
                      <span>
                        {b.slot ? `${relDay(b.slot.date)}, ${hm(b.slot.start_time)} ${t("to")} ${hm(b.slot.end_time)}` : ""}
                        {b.payment_status === "paid" ? `, ${t("paid")}` : ""}
                      </span>
                    </span>
                    <span className={cn("pk-yp__tag", `is-${tone}`)}>{label}</span>
                  </Link>
                </li>
              );
            })}
          </ol>
        ) : (
          <div className="pk-yp__empty">
            <p>{t("No field booked yet")}</p>
            <p>{t("Pick an open hour on any field and it shows up here.")}</p>
            <button type="button" onClick={toFields} className="pk-yp__cta">
              <Search className="h-3.5 w-3.5" aria-hidden />
              {t("Find a field")}
            </button>
          </div>
        )}
      </article>

      <article className="pk-yp__card" aria-labelledby="pl-h-recent">
        <header className="pk-yp__head">
          <span className="pk-yp__ic" style={{ "--hue": HUE.sky } as CSSProperties} aria-hidden>
            <Timer className="h-4 w-4" />
          </span>
          <h2 id="pl-h-recent">{t("Recent bookings")}</h2>
          <span className="pk-yp__count">{recent.length}</span>
        </header>
        {recent.length ? (
          <ol className="pk-yp__list">
            {recent.map((b) => {
              const label =
                b.status === "cancelled" ? t("Cancelled") : b.status === "no_show" ? t("No show") : b.status === "completed" || b.status === "approved" ? t("Played") : t("Expired");
              return (
                <li key={b.id} className="pk-yp__row">
                  <Link href={b.field ? `/fields/${b.field.id}` : "/fields"} className="pk-yp__link">
                    {b.slot ? dateTile(b.slot.date) : null}
                    <span className="pk-yp__text">
                      <b>{b.field?.name ?? t("A field")}</b>
                      <span>
                        {b.slot ? `${hm(b.slot.start_time)} ${t("to")} ${hm(b.slot.end_time)}` : ""}
                        {b.field ? `, ${fieldPlace(b.field)}` : ""}
                      </span>
                    </span>
                    <span className={cn("pk-yp__tag", b.status === "cancelled" || b.status === "no_show" ? "is-muted" : "is-done")}>{label}</span>
                  </Link>
                </li>
              );
            })}
          </ol>
        ) : (
          <div className="pk-yp__empty">
            <p>{t("No past bookings")}</p>
            <p>{t("Fields you played on show up here, so booking the same one again is one tap.")}</p>
          </div>
        )}
      </article>
    </section>
  );
  return (
    <div className={cn("pk-pl", moved && "is-moved")}>
      <header className="pk-pl__head">
        <DisplayTitle as="h1" text={t("Play")} className="pk-pl__title" />
        <div className="pk-pl__tools">
          <LocationPill className="pk-pl__loc" />
          <span className="pk-pl__bell">
            <ChromeBell />
          </span>
        </div>
      </header>

      <div className="pk-pl__switchrow">
        <div id="matches" className="pk-pl__switch pk-pl__anchor" role="tablist" aria-label={t("Fields or matches")}>
          <span id="fields" className="pk-pl__anchor" aria-hidden />
          {(
            [
              ["fields", t("Fields")],
              ["matches", t("Matches")],
            ] as const
          ).map(([k, label]) => (
            <button key={k} type="button" role="tab" aria-selected={pane === k} className={cn(pane === k && "is-on")} onClick={() => switchPane(k)}>
              {label}
            </button>
          ))}
        </div>
        {pane === "fields" && (
          <button
            type="button"
            className="pk-findgroup"
            onClick={() => {
              switchPane("matches");
              document.getElementById("matches")?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
          >
            <span className="pk-findgroup__faces" aria-hidden>
              {openGroups.slice(0, 3).map((g) => (
                <span key={g.id}>{initials(g.title)}</span>
              ))}
              {openGroups.length === 0 && (
                <span>
                  <Users className="h-3 w-3" />
                </span>
              )}
            </span>
            <span className="pk-findgroup__t">{t("Find a group")}</span>
            {openGroups.length > 0 && <span className="pk-findgroup__n">{t(`${openGroups.length} open`)}</span>}
            <span className="pk-findgroup__go" aria-hidden>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </span>
          </button>
        )}
      </div>

      {matchesSection}
      {fieldsSection}
      {planSection}
    </div>
  );
}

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
      className="pk-ev"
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

/** Removes one of the player's own events. */
function RemoveEventIcon({ id, title }: { id: string; title: string }) {
  const t = useT();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      className="pk-yp__remove"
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
