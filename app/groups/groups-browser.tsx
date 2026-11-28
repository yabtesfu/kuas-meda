"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Banknote, CalendarDays, ChevronRight, Loader2, MapPin, Plus, RotateCcw, Search, Signal, Sparkles, Users } from "lucide-react";
import { GroupCard, SKILL_LABEL } from "@/components/group-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { FilterSheet } from "@/components/fields/fields-browser";
import { FriendButton } from "@/components/player/chat-buttons";
import { FriendRow } from "@/components/player/friends";
import { searchPlayers } from "@/app/messages/actions";
import { fmtKm, kmTo, usePlayerLocation } from "@/components/player/player-location";
import { POSITION_LABEL } from "@/components/player/positions-needed";
import { addDays, shortTime, todayInAddis } from "@/lib/fields/availability";
import { useLanguage } from "@/lib/i18n";
import { computeMatchScore } from "@/lib/match-score";
import { cn, formatBirr, resizedPhoto } from "@/lib/utils";
import type { PlayerSearchHit } from "@/lib/data/messages";
import type { ExploreGroup } from "@/lib/data/groups";
import { POSITIONS, type GroupWithRelations, type PlayerPreferences, type Position, type Profile, type SkillLevel } from "@/types/database";

// The console filters. Picks inside one group are OR, groups are AND, so
// Weekend plus Saturday plus Evening means Saturday evening.
const DAYS: [number, string][] = [
  [1, "Mon"], [2, "Tue"], [3, "Wed"], [4, "Thu"], [5, "Fri"], [6, "Sat"], [0, "Sun"],
];
const WEEKEND = [6, 0];
const WEEKDAYS = [1, 2, 3, 4, 5];
const TIMES: [string, string][] = [
  ["morning", "Morning"], ["afternoon", "Afternoon"], ["evening", "Evening"], ["night", "Night"],
];
const PRICES = [100, 200, 300, 500];
const DISTANCES = [2, 5, 10];
type Sort = "match" | "soon" | "near" | "cheap" | "spots";
type When = "today" | "week" | "any";

const dayOf = (iso: string) => new Date(`${iso}T12:00:00Z`).getUTCDay();
const timeOf = (time: string) => {
  const h = Number(time.slice(0, 2));
  return h < 12 ? "morning" : h < 17 ? "afternoon" : h < 20 ? "evening" : "night";
};
const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
const hasAll = <T,>(list: T[], all: T[]) => all.every((v) => list.includes(v));

export function GroupsBrowser({
  groups,
  myGroup = null,
  playerName,
  playerSkill,
  profile = null,
  prefs = null,
  embedded = false,
}: {
  groups: GroupWithRelations[];
  /** The player's own group: shown first, and it replaces Apply elsewhere. */
  myGroup?: ExploreGroup | null;
  playerName: string;
  playerSkill: SkillLevel;
  /** The viewer and their preferences: the console scores each group with them. */
  profile?: Profile | null;
  prefs?: PlayerPreferences | null;
  /**
   * Rendered inside the player console, after the player experience
   * reference: a search pill with the filters, a Today, This week and Any
   * time row, then one card per group.
   */
  embedded?: boolean;
}) {
  const { lang, t } = useLanguage();
  const [query, setQuery] = useState("");
  const [skill, setSkill] = useState<SkillLevel | "all">("all");
  const [availability, setAvailability] = useState("all");
  const [size, setSize] = useState("all");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [days, setDays] = useState<number[]>([]);
  const [times, setTimes] = useState<string[]>([]);
  const [sizes, setSizes] = useState<string[]>([]);
  const [skills, setSkills] = useState<string[]>([]);
  const [areas, setAreas] = useState<string[]>([]);
  const [priceMax, setPriceMax] = useState<number | null>(null);
  const [spots, setSpots] = useState(false);
  const [positions, setPositions] = useState<Position[]>([]);
  const [maxKm, setMaxKm] = useState<number | null>(null);
  const [when, setWhen] = useState<When>("any");
  const [sort, setSort] = useState<Sort>("match");
  const [hits, setHits] = useState<PlayerSearchHit[]>([]);
  const [searching, setSearching] = useState(false);
  const loc = usePlayerLocation();

  // Players turn up in the same box as groups, after a pause in typing.
  useEffect(() => {
    const q = query.trim();
    if (!embedded || q.replace(/^@/, "").length < 2) {
      setHits([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    let stale = false;
    const id = window.setTimeout(async () => {
      const res = await searchPlayers(q);
      if (stale) return;
      setHits(res.hits);
      setSearching(false);
    }, 250);
    return () => {
      stale = true;
      window.clearTimeout(id);
    };
  }, [query, embedded]);

  const filtered = groups.filter((g) => {
    const q = query.toLowerCase();
    const matchesQuery =
      !q ||
      g.title.toLowerCase().includes(q) ||
      g.field?.name.toLowerCase().includes(q) ||
      g.field?.sub_city.toLowerCase().includes(q);
    const matchesSkill = skill === "all" || g.skill_level === skill;
    const spotsLeft = g.max_players - g.current_players;
    const matchesAvail =
      availability === "all" ||
      (availability === "open" && spotsLeft > 0 && g.status === "open");
    return matchesQuery && matchesSkill && matchesAvail;
  });

  const skillOptions = (
    <>
      <option value="all">
        {t("Any skill level")}
      </option>
      <option value="beginner">{t("Beginner")}</option>
      <option value="intermediate">{t("Intermediate")}</option>
      <option value="advanced">{t("Advanced")}</option>
      <option value="mixed">{t("Mixed level")}</option>
    </>
  );
  const availabilityOptions = (
    <>
      <option value="all">{t("All groups")}</option>
      <option value="open">{t("Has open spots")}</option>
    </>
  );

  if (embedded) {
    const q = query.toLowerCase();
    const today = todayInAddis();
    const weekEnd = addDays(today, 6);
    const point = loc?.point ?? null;
    const kmOf = (g: GroupWithRelations) =>
      point && g.field?.latitude != null && g.field?.longitude != null ? kmTo(point, g.field.latitude, g.field.longitude) : null;
    const sizeOptions = [...new Set(groups.map((g) => g.field?.field_type).filter((x) => x != null))].sort();
    const areaOptions = [...new Set(groups.map((g) => g.field?.sub_city).filter((x) => x != null))].sort();
    const needOf = (g: GroupWithRelations, p: Position) => (g.positions_needed?.[p] ?? 0) > 0;
    const myPositions = [profile?.preferred_position, profile?.secondary_position].filter((p): p is Position => !!p);
    // Scored here rather than on the server: only the browser knows where the player is.
    const cards = groups.map((g) => {
      const km = kmOf(g);
      const score = profile
        ? computeMatchScore(profile, g, { km, prefs, startTime: g.slot?.start_time ?? null, field: g.field })
        : (g.match_score ?? 0);
      return { g, km, score };
    });
    const rows = cards
      .filter(({ g, km }) => {
        const date = g.slot?.date;
        if (when === "today" && date !== today) return false;
        if (when === "week" && !(date && date >= today && date <= weekEnd)) return false;
        if (q && !g.title.toLowerCase().includes(q) && !g.field?.name.toLowerCase().includes(q) && !g.field?.sub_city.toLowerCase().includes(q)) return false;
        if (days.length && !(g.slot && days.includes(dayOf(g.slot.date)))) return false;
        if (times.length && !(g.slot && times.includes(timeOf(g.slot.start_time)))) return false;
        if (sizes.length && !(g.field && sizes.includes(g.field.field_type))) return false;
        if (skills.length && !skills.includes(g.skill_level)) return false;
        if (areas.length && !(g.field && areas.includes(g.field.sub_city))) return false;
        if (positions.length && !positions.some((p) => needOf(g, p))) return false;
        if (maxKm != null && !(km != null && km <= maxKm)) return false;
        if (priceMax != null && Number(g.price_per_player) > priceMax) return false;
        if (spots && !(g.max_players - g.current_players > 0 && g.status !== "closed")) return false;
        return true;
      })
      .sort((a, b) => {
        if (sort === "soon") return `${a.g.slot?.date ?? "9"}${a.g.slot?.start_time ?? ""}`.localeCompare(`${b.g.slot?.date ?? "9"}${b.g.slot?.start_time ?? ""}`);
        if (sort === "near") return (a.km ?? Infinity) - (b.km ?? Infinity);
        if (sort === "cheap") return Number(a.g.price_per_player) - Number(b.g.price_per_player);
        if (sort === "spots") return b.g.max_players - b.g.current_players - (a.g.max_players - a.g.current_players);
        return b.score - a.score;
      });
    const active = [days.length > 0, times.length > 0, sizes.length > 0, skills.length > 0, areas.length > 0, positions.length > 0, maxKm != null, priceMax != null, spots, sort !== "match"];
    const count = active.filter(Boolean).length;
    const filtering = count > 0;
    const reset = () => {
      setDays([]);
      setTimes([]);
      setSizes([]);
      setSkills([]);
      setAreas([]);
      setPositions([]);
      setMaxKm(null);
      setPriceMax(null);
      setSpots(false);
      setSort("match");
    };
    const weekendOn = hasAll(days, WEEKEND);
    const weekdaysOn = hasAll(days, WEEKDAYS);
    const toggleDays = (set: number[], on: boolean) =>
      setDays((d) => (on ? d.filter((x) => !set.includes(x)) : [...d.filter((x) => !set.includes(x)), ...set]));
    const sheetMenus = [
      {
        id: "day",
        title: t("Day"),
        values: [...days.map(String), ...(weekdaysOn ? ["weekdays"] : []), ...(weekendOn ? ["weekend"] : [])],
        onPick: (v: string) => {
          if (v === "weekdays") toggleDays(WEEKDAYS, weekdaysOn);
          else if (v === "weekend") toggleDays(WEEKEND, weekendOn);
          else {
            // A day inside a quick pick that is on narrows it to that day.
            const n = Number(v);
            const preset = weekendOn && WEEKEND.includes(n) ? WEEKEND : weekdaysOn && WEEKDAYS.includes(n) ? WEEKDAYS : null;
            setDays((d) => (preset ? [...d.filter((x) => !preset.includes(x)), n] : toggle(d, n)));
          }
        },
        options: [
          { value: "weekdays", label: t("Weekdays") },
          { value: "weekend", label: t("Weekend") },
          ...DAYS.map(([n, en]) => ({ value: String(n), label: t(en) })),
        ],
      },
      { id: "time", title: t("Time"), values: times, onPick: (v: string) => setTimes((x) => toggle(x, v)), options: TIMES.map(([v, en]) => ({ value: v, label: t(en) })) },
      { id: "area", title: t("Location"), values: areas, onPick: (v: string) => setAreas((x) => toggle(x, v)), options: areaOptions.map((a) => ({ value: a, label: a })) },
      ...(point
        ? [{ id: "distance", title: t("Distance"), value: maxKm == null ? "all" : String(maxKm), onPick: (v: string) => setMaxKm(v === "all" ? null : Number(v)), options: [{ value: "all", label: t("Any distance") }, ...DISTANCES.map((n) => ({ value: String(n), label: t(`Within ${n} km`) }))] }]
        : []),
      { id: "skill", title: t("Skill level"), values: skills, onPick: (v: string) => setSkills((x) => toggle(x, v)), options: Object.entries(SKILL_LABEL).map(([k, v]) => ({ value: k, label: t(v) })) },
      { id: "position", title: t("Position needed"), values: positions, onPick: (v: string) => setPositions((x) => toggle(x, v as Position)), options: POSITIONS.map((p) => ({ value: p, label: t(myPositions.includes(p) ? `${POSITION_LABEL[p]} (yours)` : POSITION_LABEL[p]) })) },
      { id: "size", title: t("Field size"), values: sizes, onPick: (v: string) => setSizes((x) => toggle(x, v)), options: sizeOptions.map((sz) => ({ value: sz, label: sz })) },
      { id: "price", title: t("Price per player"), value: priceMax == null ? "all" : String(priceMax), onPick: (v: string) => setPriceMax(v === "all" ? null : Number(v)), options: [{ value: "all", label: t("Any price") }, ...PRICES.map((n) => ({ value: String(n), label: t(`Up to ${formatBirr(n)}`) }))] },
      { id: "spots", title: t("Spots"), values: spots ? ["open"] : [], onPick: () => setSpots((v) => !v), options: [{ value: "open", label: t("Has open spots") }] },
      {
        id: "sort",
        title: t("Sort by"),
        value: sort,
        onPick: (v: string) => setSort(v as Sort),
        options: [
          { value: "match", label: t("Best match") },
          { value: "soon", label: t("Soonest") },
          ...(point ? [{ value: "near", label: t("Closest") }] : []),
          { value: "cheap", label: t("Cheapest") },
          { value: "spots", label: t("Most spots") },
        ],
      },
    ].filter((m) => m.options.length > 0);
    const windows: [When, string][] = [
      ["today", t("Today")],
      ["week", t("This week")],
      ["any", t("Any time")],
    ];
    const day = (iso: string, opts: Intl.DateTimeFormatOptions) =>
      new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { ...opts, timeZone: "UTC" });
    const whenText = (g: GroupWithRelations) => {
      if (!g.slot) return t("No match booked yet");
      const d = g.slot.date === today ? t("Today") : g.slot.date === addDays(today, 1) ? t("Tomorrow") : day(g.slot.date, { weekday: "short", month: "short", day: "numeric" });
      return `${d} · ${shortTime(g.slot.start_time)}`;
    };
    const level = (g: GroupWithRelations) => (SKILL_LABEL[g.skill_level] ? t(SKILL_LABEL[g.skill_level]) : g.skill_level);

    return (
      <div className="pk-gb">
        {myGroup && (
          <Link href={`/groups/${myGroup.id}`} className="pk-card pk-gb__mine">
            <span className="pk-gb__mine-icon">
              <Users className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="pk-gb__mine-kicker">{t("Your group")}</span>
              <span className="pk-gb__mine-title">{myGroup.title}</span>
              <span className="pk-gb__mine-meta">
                {myGroup.next_match?.slot
                  ? t(
                      `Next match ${day(myGroup.next_match.slot.date, { weekday: "short", month: "short", day: "numeric" })} · ${shortTime(myGroup.next_match.slot.start_time)}`,
                    )
                  : t("No match booked yet")}
                {" · "}
                {t(`${myGroup.current_players} of ${myGroup.max_players} players`)}
              </span>
            </span>
            <span className="pk-btn pk-btn--primary pk-btn--sm">
              {t("Open group")} <span aria-hidden>→</span>
            </span>
          </Link>
        )}
        <div className="pk-fb__search">
          <label className="pk-fb__input">
            <Search className="h-4 w-4 flex-shrink-0" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("Search groups, fields, areas or players")}
              aria-label={t("Search groups and players")}
            />
          </label>
          <FilterSheet
            menus={sheetMenus}
            open={sheetOpen}
            active={filtering}
            count={count}
            onToggle={() => setSheetOpen((v) => !v)}
            onClear={reset}
            label={t("Clear filters")}
            embedded
            always
          />
        </div>
        <div className="pk-gb__when" role="radiogroup" aria-label={t("When")}>
          {windows.map(([key, label]) => (
            <button key={key} type="button" role="radio" aria-checked={when === key} onClick={() => setWhen(key)} className={cn("pk-fb__chip", when === key && "is-on")}>
              {label}
            </button>
          ))}
        </div>

        {(hits.length > 0 || searching) && (
          <section className="pk-gb__players" aria-live="polite">
            <p className="pk-card__meta m-0 mb-2 flex items-center gap-2">
              {t("Players")}
              {searching && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            </p>
            {hits.length > 0 && (
              <div className="pk-friends">
                {hits.map((hit) => (
                  <FriendRow key={hit.id} player={hit}>
                    <FriendButton otherId={hit.id} state={hit.friend_state} friendshipId={hit.friendship_id} />
                  </FriendRow>
                ))}
              </div>
            )}
          </section>
        )}

        {rows.length > 0 ? (
          <ul className="pk-gc__list">
            {rows.map(({ g, km, score }) => {
              const left = Math.max(0, g.max_players - g.current_players);
              const mine = myGroup?.id === g.id;
              const wanted = myPositions.find((p) => needOf(g, p));
              return (
                <li key={g.id}>
                  <Link href={`/groups/${g.id}`} className="pk-gc">
                    <span className="pk-gc__photo" aria-hidden>
                      {g.field?.image_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={resizedPhoto(g.field.image_url, 256)} alt="" loading="lazy" decoding="async" />
                      ) : (
                        <Users className="h-6 w-6" />
                      )}
                    </span>
                    <span className="pk-gc__body">
                      <span className="pk-gc__title">{g.title}</span>
                      <span className="pk-gc__line">
                        <CalendarDays aria-hidden />
                        {whenText(g)}
                      </span>
                      <span className="pk-gc__line">
                        <MapPin aria-hidden />
                        <span className="pk-gc__where">
                          {g.field?.name ?? t("Field")}
                          {g.field?.field_type ? ` · ${g.field.field_type}` : ""}
                          {km != null ? ` · ${fmtKm(km)}` : ""}
                        </span>
                      </span>
                    </span>
                    <span className="pk-gc__tags">
                      <span className="pk-gc__tag">
                        <Users aria-hidden />
                        <span className="sr-only">{t("Players")}</span>
                        {g.current_players} / {g.max_players}
                      </span>
                      <span className="pk-gc__tag">
                        <Signal aria-hidden />
                        {level(g)}
                      </span>
                      <span className="pk-gc__tag">
                        <Banknote aria-hidden />
                        {t(`${formatBirr(g.price_per_player)} / player`)}
                      </span>
                      {wanted && <span className="pk-gc__tag is-need">{t(`Needs a ${POSITION_LABEL[wanted].toLowerCase()}`)}</span>}
                    </span>
                    <span className="pk-gc__side">
                      {mine ? <span className="pk-gc__score is-mine">{t("Your group")}</span> : <span className="pk-gc__score">{t(`${score}% match`)}</span>}
                      <span className={cn("pk-gc__spots", left === 0 && "is-full")}>
                        {left > 0 ? t(`${left} spot${left === 1 ? "" : "s"} left`) : t("Full")}
                      </span>
                      <ChevronRight className="pk-gc__go" aria-hidden />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="pk-empty">
            <p className="pk-empty__title">
              {when === "today" && !filtering && !query ? t("No group plays today") : t("No groups match your filters yet.")}
            </p>
            <p className="pk-empty__sub">
              {query || filtering || when !== "any"
                ? t("Widen the search, or start the game yourself.")
                : t("Nothing is open right now. New groups go up daily.")}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {(query || filtering || when !== "any") && (
                <button type="button" onClick={() => { setQuery(""); setWhen("any"); reset(); }} className="pk-btn pk-btn--secondary pk-btn--sm">
                  <RotateCcw className="h-3.5 w-3.5" />
                  {t("Clear filters")}
                </button>
              )}
              <Link href="/groups/create" className="pk-btn pk-btn--primary pk-btn--sm">
                <Plus className="h-3.5 w-3.5" />
                {t("Create a group")}
              </Link>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div>
      {/* Cinematic hero band, guests and the public directory only */}
      <section className="kx-canvas-dark">
        <div className="container py-14 sm:py-20">
          <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <span className="kx-eyebrow kx-eyebrow--on-dark">
                {t("Open directory")}
              </span>
              <h1 className="kx-display mt-5 text-white">
                {t("Open football groups")}
              </h1>
              <p className="kx-lead mt-5 text-white/70">
                {t(
                  "Join a game that fits you. Each group shows a",
                )}{" "}
                <span className="font-medium text-white">
                  {t("match score")}
                </span>{" "}
                {t(
                  "based on distance, skill level, reliability and timing.",
                )}
              </p>
            </div>
            <Button asChild size="lg" variant="outline" className="shrink-0">
              <Link href="/groups/create">
                <Plus className="h-4 w-4" /> {t("Create a group")}
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Filters + results */}
      <section className="kx-canvas-light">
        <div className="container py-12 sm:py-16">
          {/* Sorted by match banner */}
          <div className="inline-flex items-center gap-2 rounded-full bg-pitch-100 px-4 py-2 text-sm text-pitch-dark dark:bg-pitch/15 dark:text-pitch-light">
            <Sparkles className="h-4 w-4 shrink-0" />
            <span>
              {t("Sorted by best match for")}{" "}
              <strong>{playerName}</strong>{" "}
              {t(`(${playerSkill} level)`)}
            </span>
          </div>

          {/* Filters */}
          <div className="mt-6 grid gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm sm:grid-cols-[1fr_180px_180px]">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder={t(
                  "Search groups, fields or areas…",
                )}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select
              value={skill}
              onChange={(e) => setSkill(e.target.value as SkillLevel | "all")}
            >
              {skillOptions}
            </Select>
            <Select
              value={availability}
              onChange={(e) => setAvailability(e.target.value)}
            >
              {availabilityOptions}
            </Select>
          </div>

          <div className="mb-8 mt-6">
            <Badge variant="muted">
              {t(`${filtered.length} groups`)}
            </Badge>
          </div>

          {filtered.length > 0 ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((group) => (
                <GroupCard
                  key={group.id}
                  group={group}
                  matchScore={group.match_score}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-border bg-card/60 py-20 text-center text-muted-foreground">
              {t(
                "No groups match your filters yet.",
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
