"use client";

// ---------------------------------------------------------------------------
// Player home, built from the player desktop and mobile templates.
//
// Desktop: the eyebrow and Anton greeting with the location pill, the bell,
// the account chip and Add story; a search box and a filter over the fields
// directory; the three nearest fields as photo tiles; Picked for you beside
// Payments; and a rail of three photo cards, My applications, Upcoming and
// My bookings. A phone opens on the avatar greeting row instead, then the
// location, the search and filter, the fields as a swiped strip, the pick
// and the upcoming rows.
//
// Every number is real. The page asks for the player's position on load and
// names it by reverse geocoding the tightest fix; distances appear once there
// is one. Without it the strip follows the sub city they picked, and the
// place they save lives in this browser only.
// ---------------------------------------------------------------------------

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Banknote,
  CalendarCheck,
  CalendarDays,
  ChevronRight,
  FileText,
  Search,
  SlidersHorizontal,
  Star,
  X,
  Users,
} from "lucide-react";
import { ChromeBell, PlayerShell } from "@/components/player/player-shell";
import { fmtKm, kmTo, LocationPill, usePlayerLocation } from "@/components/player/player-location";
import { StoryRail } from "@/components/player/player-stories";
import { DisplayTitle } from "@/components/display-title";
import { useLanguage } from "@/lib/i18n";
import { formatBirr, initials, resizedPhoto } from "@/lib/utils";
import { addDays, todayInAddis } from "@/lib/fields/availability";
import { computeMatchScore } from "@/lib/match-score";
import type { FieldWithWeek } from "@/lib/data/fields";
import type { PlayerStats } from "@/lib/data/player";
import type { ExploreGroup } from "@/lib/data/groups";
import type {
  ApplicationWithRelations,
  BookingWithRelations,
  GroupWithRelations,
  Profile,
  Story,
} from "@/types/database";

type SortKey = "nearest" | "cheapest" | "rating" | "slots";
type Avail = "all" | "open" | "booked";

type HomeProps = {
  profile: Profile;
  stats: PlayerStats;
  stories: Story[];
  applications: ApplicationWithRelations[];
  bookings: BookingWithRelations[];
  fields: FieldWithWeek[];
  openGroups: GroupWithRelations[];
  /** The group the player is in, with its next match, or null. */
  myGroup: ExploreGroup | null;
};

export default function PlayerDashboard(props: HomeProps) {
  return (
    <PlayerShell
      profile={props.profile}
      duesOwed={props.stats.duesOwed}
      notifCount={props.stats.notifCount}
      friendRequests={props.stats.friendRequests}
      title="Home"
    >
      <Home {...props} />
    </PlayerShell>
  );
}

/** The page itself, inside the shell so it can read the player's location. */
function Home({ profile, stats, stories, applications, bookings, fields, openGroups, myGroup }: HomeProps) {
  const { lang, t } = useLanguage();

  const firstName = profile.full_name.trim().split(/\s+/)[0];
  const hour = new Date().getHours();
  const greetWord =
    hour < 12
      ? t("Good morning")
      : hour < 18
        ? t("Good afternoon")
        : t("Good evening");

  const locale = "en-US";
  const day = (iso: string, opts: Intl.DateTimeFormatOptions) =>
    new Date(`${iso}T12:00:00Z`).toLocaleDateString(locale, { ...opts, timeZone: "UTC" });
  const hm = (time: string) => time.slice(0, 5);
  const todayIso = todayInAddis();

  // ---- location ------------------------------------------------------------
  const loc = usePlayerLocation();
  const point = loc?.point ?? null;
  const areas = [...new Set(fields.map((f) => f.sub_city))].sort();
  const area = loc?.area || (stats.location && areas.includes(stats.location) ? stats.location : "");

  // ---- search and the filter -----------------------------------------------
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>("nearest");
  const [subCity, setSubCity] = useState("all");
  const [avail, setAvail] = useState<Avail>("all");
  const filterRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!filterOpen) return;
    const close = (e: PointerEvent) => {
      if (!filterRef.current?.contains(e.target as Node)) setFilterOpen(false);
    };
    window.addEventListener("pointerdown", close);
    return () => window.removeEventListener("pointerdown", close);
  }, [filterOpen]);

  const withKm = fields.map((f) => ({
    field: f,
    km:
      point && f.latitude != null && f.longitude != null
        ? kmTo(point, f.latitude, f.longitude)
        : null,
  }));
  const sorters: Record<SortKey, (a: (typeof withKm)[number], b: (typeof withKm)[number]) => number> = {
    // Without a fix, "nearest" keeps the picked sub city first.
    nearest: (a, b) =>
      point
        ? (a.km ?? Infinity) - (b.km ?? Infinity)
        : Number(b.field.sub_city === area) - Number(a.field.sub_city === area) ||
          a.field.name.localeCompare(b.field.name),
    cheapest: (a, b) => a.field.price_per_hour - b.field.price_per_hour,
    rating: (a, b) => b.field.rating - a.field.rating,
    slots: (a, b) => b.field.open_slots - a.field.open_slots,
  };
  const near = withKm
    .filter((x) => subCity === "all" || x.field.sub_city === subCity)
    .filter((x) => avail === "all" || (avail === "open" ? x.field.open_slots > 0 : x.field.open_slots === 0))
    .sort(sorters[sortKey]);
  const filterCount = Number(sortKey !== "nearest") + Number(subCity !== "all") + Number(avail !== "all");
  const sortLabel: Record<SortKey, string> = {
    nearest: point ? t("closest first") : t(`${area} first`),
    cheapest: t("cheapest first"),
    rating: t("top rated first"),
    slots: t("most open slots first"),
  };
  const q = query.trim().toLowerCase();
  const results = q
    ? withKm.filter((x) => `${x.field.name} ${x.field.sub_city}`.toLowerCase().includes(q)).slice(0, 6)
    : [];
  const slotsLabel = (n: number) =>
    n > 0
      ? t(`${n} slot${n === 1 ? "" : "s"} open`)
      : t("fully booked");

  const stripRef = useRef<HTMLDivElement>(null);
  // A snapping strip keeps its snapped card in view when the cards reorder,
  // so a new sort would open partway along. Start it over instead.
  const order = near.map((x) => x.field.id).join();
  useEffect(() => {
    stripRef.current?.scrollTo({ left: 0, behavior: "instant" });
  }, [order]);

  // ---- payments ------------------------------------------------------------
  const unpaidBookings = bookings.filter((b) => b.payment_status !== "paid" && b.slot);
  const dueTotal =
    stats.duesOwed + unpaidBookings.reduce((sum, b) => sum + Number(b.slot!.price), 0);
  const payTone = { paid: "ok", partially_paid: "warn", unpaid: "bad" } as const;
  const payLabel = {
    paid: t("Paid"),
    partially_paid: t("Partially paid"),
    unpaid: t("Unpaid"),
  };
  const transactions = [
    ...stats.dues.map((d) => ({
      key: `d-${d.id}`,
      title: t(`${d.groupTitle} monthly dues`),
      date: d.date,
      amount: d.amount,
      tone: d.status === "paid" ? "ok" : d.status === "waived" ? "warn" : "bad",
      status:
        d.status === "paid"
          ? t("Paid")
          : d.status === "waived"
            ? t("Waived")
            : t("Unpaid"),
      kind: "due" as const,
    })),
    ...bookings
      .filter((b) => b.slot && b.field)
      .map((b) => ({
        key: `b-${b.id}`,
        title: t(`${b.field!.name} booking`),
        date: b.slot!.date,
        amount: Number(b.slot!.price),
        tone: payTone[b.payment_status],
        status: payLabel[b.payment_status],
        kind: "booking" as const,
      })),
  ]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 2);

  // ---- upcoming activity ---------------------------------------------------
  const lastPlayed = stats.history.find((h) => h.status === "attended");
  const upRows: {
    key: string;
    kind: "match" | "due" | "rate";
    href: string;
    title: string;
    field?: string;
    time?: string;
    note?: string;
    amount?: number;
    dow: string;
    dayNum: string;
  }[] = [];
  for (const m of stats.upcoming.slice(0, 3)) {
    upRows.push({
      key: `m-${m.id}`,
      kind: "match",
      href: `/groups/${m.groupId}`,
      title: m.title,
      field: m.fieldName,
      time: `${hm(m.start)} ${t("to")} ${hm(m.end)}`,
      dow: day(m.date, { month: "short" }),
      dayNum: day(m.date, { day: "numeric" }),
    });
  }
  for (const d of stats.dues.filter((x) => x.status === "unpaid").slice(0, 2)) {
    upRows.push({
      key: `d-${d.id}`,
      kind: "due",
      href: "/dashboard/player/payments",
      title: t(`Monthly dues for ${d.groupTitle}`),
      note: t("Monthly dues"),
      amount: d.amount,
      dow: t("Due"),
      dayNum: "",
    });
  }
  if (lastPlayed && lastPlayed.date >= addDays(todayIso, -14)) {
    upRows.push({
      key: "rate",
      kind: "rate",
      href: `/groups/${lastPlayed.groupId}?tab=matches`,
      title: t("Rate your last team mates"),
      note: `${lastPlayed.title} · ${day(lastPlayed.date, { month: "short", day: "numeric" })}`,
      dow: t("Now"),
      dayNum: "",
    });
  }
  const upShown = upRows.slice(0, 4);

  // ---- the rail's picks ----------------------------------------------------
  const takenIds = new Set([
    ...stats.memberships.map((m) => m.groupId),
    ...applications.map((a) => a.group_id),
  ]);
  // The best scoring open group the player is not already part of.
  const pick = openGroups
    .filter((g) => g.field && g.slot && !takenIds.has(g.id))
    .filter((g) => g.slot!.date >= todayIso && g.current_players < g.max_players)
    .map((g) => ({ group: g, score: computeMatchScore(profile, g, g.slot?.id ?? null) }))
    .sort((a, b) => b.score - a.score)[0];
  const pickNames = (pick?.group.members ?? [])
    .filter((m) => m.status === "active" && m.player?.full_name)
    .map((m) => m.player!.full_name);
  const pickExtra = pick ? Math.max(0, pick.group.current_players - Math.min(2, pickNames.length)) : 0;
  const fieldRec = fields
    .filter((f) => f.open_slots > 0)
    .sort(
      (a, b) =>
        Number(b.sub_city === stats.location) - Number(a.sub_city === stats.location) ||
        b.open_slots - a.open_slots,
    )[0];

  const appTone = { pending: "warn", accepted: "ok", rejected: "bad", expired: "muted", withdrawn: "muted" } as const;
  const appLabel = {
    pending: t("Pending"),
    accepted: t("Accepted"),
    rejected: t("Rejected"),
    expired: t("Expired"),
    withdrawn: t("Withdrawn"),
  };
  const appMeta = (ap: ApplicationWithRelations) => {
    const slot = ap.group?.slot;
    if (ap.status === "accepted") {
      return slot && slot.date >= todayIso
        ? t(`You are in, first match ${day(slot.date, { weekday: "long" })}`)
        : t("You are in");
    }
    if (ap.status === "rejected") return t("Group filled up");
    if (ap.status === "expired") return t("The match was played without an answer");
    const days = Math.max(0, Math.round((Date.parse(todayIso) - Date.parse(ap.created_at.slice(0, 10))) / 86_400_000));
    return days === 0
      ? t("Applied today")
      : t(`Applied ${days} day${days === 1 ? "" : "s"} ago`);
  };

  const latestApp = applications[0];
  const heldBookings = bookings.filter((b) => b.slot && b.slot.date >= todayIso);
  const nextHeld = heldBookings[0];
  const paidByGroup = new Map(bookings.map((b) => [b.group_id, b.payment_status]));
  const todayLabel = day(todayIso, { weekday: "long", month: "short", day: "numeric" });
  const groupPct = myGroup ? Math.min(100, Math.round((myGroup.current_players / Math.max(1, myGroup.max_players)) * 100)) : 0;
  const fieldsWord = (n: number) => t(`${n} field${n === 1 ? "" : "s"}`);

  return (
    <>
      {/* ---- the hero: greeting, bell and stories over the floodlit pitch, then one search bar ---- */}
      <header className="pk-hm-hero">
        <svg className="pk-hm-hero__lines" viewBox="0 0 1200 320" preserveAspectRatio="xMaxYMid slice" aria-hidden>
          <line x1="880" y1="-10" x2="880" y2="330" />
          <circle cx="880" cy="160" r="104" />
          <rect x="1090" y="50" width="140" height="220" />
        </svg>
        <div className="pk-hm-hero__top">
          <div className="min-w-0">
            <p className="pk-hm-hero__eyebrow">
              {todayLabel}
              {area && ` · ${area}`}
            </p>
            <DisplayTitle text={`${greetWord}, ${firstName}!`} className="pk-hm-hero__title" />
          </div>
          <div className="pk-hm-hero__actions">
            <ChromeBell />
            <div className="pk-headstories">
              <StoryRail stories={stories} />
            </div>
          </div>
        </div>

        <div className="pk-hm-bar">
          <LocationPill className="pk-hm-bar__loc" note />
          <div className={`pk-hsearch ${searchOpen && q ? "is-open" : ""}`}>
            <label className="pk-hsearch__box">
              <Search className="h-[18px] w-[18px] flex-shrink-0" aria-hidden />
              <span className="sr-only">{t("Search fields")}</span>
              <input
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSearchOpen(true);
                }}
                onFocus={() => setSearchOpen(true)}
                onBlur={() => window.setTimeout(() => setSearchOpen(false), 150)}
                placeholder={t("Search fields by name or area")}
              />
              {query && (
                <button type="button" onClick={() => setQuery("")} className="pk-hsearch__clear" aria-label={t("Clear")}>
                  <X className="h-4 w-4" />
                </button>
              )}
            </label>
            {searchOpen && q && (
              <div className="pk-hsearch__drop">
                {results.map(({ field, km }) => (
                  <Link
                    key={field.id}
                    href={`/fields/${field.id}`}
                    onMouseDown={(e) => e.preventDefault()}
                    className="pk-hsearch__row"
                  >
                    <span
                      className="pk-hsearch__thumb"
                      style={field.image_url ? { backgroundImage: `url(${resizedPhoto(field.image_url, 256)})` } : undefined}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="pk-hsearch__name">{field.name}</span>
                      <span className="pk-hsearch__meta">
                        {field.sub_city}
                        {km != null && ` · ${fmtKm(km)}`} · {formatBirr(field.price_per_hour)}
                        {t("/hr")}
                      </span>
                    </span>
                    <span className="pk-hsearch__slots">{slotsLabel(field.open_slots)}</span>
                  </Link>
                ))}
                {results.length === 0 && (
                  <p className="pk-hsearch__empty">
                    {t("No fields match")} &ldquo;{query.trim()}&rdquo;
                  </p>
                )}
              </div>
            )}
          </div>

          <div ref={filterRef} className="pk-filter">
            <button
              type="button"
              onClick={() => setFilterOpen((v) => !v)}
              className={`pk-filter__btn ${filterOpen || filterCount ? "is-on" : ""}`}
              aria-expanded={filterOpen}
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden />
              {t("Filter")}
              {filterCount > 0 && <span className="pk-filter__count">{filterCount}</span>}
            </button>
            {filterOpen && (
              <div className="pk-filter__pop">
                <p className="pk-filter__label">{t("Sort by")}</p>
                <div className="pk-filter__chips">
                  {(
                    [
                      ["nearest", t("Nearest")],
                      ["cheapest", t("Cheapest")],
                      ["rating", t("Top rated")],
                      ["slots", t("Most open slots")],
                    ] as [SortKey, string][]
                  ).map(([k, label]) => (
                    <button
                      key={k}
                      type="button"
                      aria-pressed={sortKey === k}
                      onClick={() => setSortKey(k)}
                      className={`pk-areachip ${sortKey === k ? "is-on" : ""}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <p className="pk-filter__label">{t("Sub city")}</p>
                <div className="pk-filter__chips">
                  {["all", ...areas].map((a) => (
                    <button
                      key={a}
                      type="button"
                      aria-pressed={subCity === a}
                      onClick={() => setSubCity(a)}
                      className={`pk-areachip ${subCity === a ? "is-on" : ""}`}
                    >
                      {a === "all" ? t("All") : a}
                    </button>
                  ))}
                </div>
                <p className="pk-filter__label">{t("Availability")}</p>
                <div className="pk-filter__chips">
                  {(
                    [
                      ["all", t("All")],
                      ["open", t("Unbooked")],
                      ["booked", t("Booked")],
                    ] as [Avail, string][]
                  ).map(([k, label]) => (
                    <button
                      key={k}
                      type="button"
                      aria-pressed={avail === k}
                      onClick={() => setAvail(k)}
                      className={`pk-areachip ${avail === k ? "is-on" : ""}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="pk-filter__foot">
                  <button
                    type="button"
                    onClick={() => {
                      setSortKey("nearest");
                      setSubCity("all");
                      setAvail("all");
                    }}
                    className="pk-filter__reset"
                  >
                    {t("Reset")}
                  </button>
                  <button type="button" onClick={() => setFilterOpen(false)} className="pk-btn pk-btn--primary pk-btn--sm">
                    {t("Done")}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="pk-hm-grid">
        <div className="pk-hm-main">
          {/* ---- fields near you ---- */}
          <section className="pk-hm-near" aria-labelledby="hm-near">
            <div className="pk-hm-sechead">
              <DisplayTitle id="hm-near" text={t("Fields near you")} className="pk-hm-sectitle" />
              <span className="pk-hm-secnote">
                {fieldsWord(near.length)}, {sortLabel[sortKey]}
                <Link href="/fields" className="pk-hm-seclink">
                  {t("See all")} <span aria-hidden>↗</span>
                </Link>
              </span>
            </div>
            {near.length > 0 ? (
              <div ref={stripRef} className="pk-hm-cards">
                {near.slice(0, 6).map(({ field, km }) => (
                  <Link
                    key={field.id}
                    href={`/fields/${field.id}`}
                    className="pk-hm-fcard pk-onphoto"
                    style={field.image_url ? ({ "--img": `url(${resizedPhoto(field.image_url)})` } as React.CSSProperties) : undefined}
                  >
                    <span aria-hidden className="pk-hm-fcard__scrim" />
                    <span className="pk-hm-fcard__chip">
                      {km != null ? `${fmtKm(km)} · ${field.sub_city}` : field.sub_city}
                    </span>
                    <span className="pk-hm-fcard__foot">
                      <span className="pk-hm-fcard__name">{field.name}</span>
                      <span className="pk-hm-fcard__meta">
                        {formatBirr(field.price_per_hour)}
                        {t("/hr")}
                        <span className={`pk-pill pk-pill--${field.open_slots > 0 ? "ok" : "warn"}`}>
                          {field.open_slots > 0 ? slotsLabel(field.open_slots) : t("Fully booked")}
                        </span>
                      </span>
                      <span className="pk-btn pk-btn--primary pk-hm-fcard__book">{t("Book")}</span>
                    </span>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="pk-railempty">{t("No fields match these filters.")}</p>
            )}
          </section>

          {/* ---- picked for you ---- */}
          <section className="pk-hm-card pk-hm-pick" aria-labelledby="hm-pick">
            <div className="pk-hm-sechead">
              <DisplayTitle id="hm-pick" text={t("Picked for you")} className="pk-hm-sectitle" />
              {pick ? (
                <span className="pk-pill pk-pill--ok">{t(`${pick.score}% match`)}</span>
              ) : (
                <Link href="/groups" className="pk-hm-seclink">
                  {t("Find a group")} <span aria-hidden>→</span>
                </Link>
              )}
            </div>
            {pick ? (
              <Link href={`/groups/${pick.group.id}`} className="pk-hm-pickrow">
                <span
                  className="pk-hm-pickrow__img"
                  style={pick.group.field?.image_url ? { backgroundImage: `url(${resizedPhoto(pick.group.field.image_url, 256)})` } : undefined}
                />
                <span className="pk-hm-pickrow__body">
                  <b>{pick.group.title}</b>
                  <small>
                    {day(pick.group.slot!.date, { weekday: "short" })} · {hm(pick.group.slot!.start_time)} {t("to")}{" "}
                    {hm(pick.group.slot!.end_time)} · {pick.group.field!.name} · {formatBirr(pick.group.price_per_player)}{" "}
                    {t("per player")}
                  </small>
                  <small>
                    {t("Based on your area, usual time, and reliability.")}{" "}
                    {t(`${pick.group.current_players} of ${pick.group.max_players} already joined.`)}
                  </small>
                </span>
                <span className="pk-hm-pickrow__end">
                  <span className="pk-stack" aria-hidden>
                    {pickNames.slice(0, 2).map((n, i) => (
                      <span key={i} className="pk-stack__i">
                        {initials(n)}
                      </span>
                    ))}
                    {pickExtra > 0 && <span className="pk-stack__i pk-stack__i--more">+{pickExtra}</span>}
                  </span>
                  <span className="pk-btn pk-btn--primary pk-btn--sm">
                    {t("View and apply")}
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </span>
                </span>
              </Link>
            ) : fieldRec ? (
              <Link href={`/fields/${fieldRec.id}`} className="pk-hm-pickrow">
                <span
                  className="pk-hm-pickrow__img"
                  style={fieldRec.image_url ? { backgroundImage: `url(${resizedPhoto(fieldRec.image_url, 256)})` } : undefined}
                />
                <span className="pk-hm-pickrow__body">
                  <b>{fieldRec.name}</b>
                  <small>
                    {fieldRec.sub_city} ·{" "}
                    {t(`${fieldRec.open_slots} slot${fieldRec.open_slots === 1 ? "" : "s"} open this week`)}
                  </small>
                  <small>{t("No open group fits you yet, so here is a field with room.")}</small>
                </span>
                <span className="pk-hm-pickrow__end">
                  <span className="pk-btn pk-btn--primary pk-btn--sm">
                    {t("Book")}
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </span>
                </span>
              </Link>
            ) : (
              <>
                <div className="pk-hm-ghosts" aria-hidden>
                  <span />
                  <span />
                  <span />
                </div>
                <p className="pk-hm-muted">{t("Nothing to pick right now. New groups open daily.")}</p>
              </>
            )}
          </section>
        </div>

        <aside className="pk-hm-side">
          {/* ---- your group ---- */}
          <Link href={myGroup ? `/groups/${myGroup.id}` : "/network?view=groups"} className="pk-hm-card pk-hm-group">
            <span className="pk-hm-group__top">
              <span className="pk-hue pk-hm-group__ico">
                <Users className="h-[22px] w-[22px]" aria-hidden />
              </span>
              <span className="pk-hm-group__who">
                <small>{t("Your group")}</small>
                <b>{myGroup ? myGroup.title : t("Not in a group yet")}</b>
              </span>
              <ArrowRight className="pk-hm-group__go h-5 w-5" aria-hidden />
            </span>
            {myGroup ? (
              <>
                <span className="pk-hm-group__meta">
                  <span>{t(`${myGroup.current_players} of ${myGroup.max_players} players`)}</span>
                  <span>
                    {myGroup.next_match?.slot
                      ? t(`Next ${myGroup.next_match.slot.date.slice(5).replace("-", "/")} ${myGroup.next_match.slot.start_time.slice(0, 5)}`)
                      : t("No match booked yet")}
                  </span>
                </span>
                <span className="pk-hm-bar__track" aria-hidden>
                  <span style={{ width: `${groupPct}%` }} />
                </span>
              </>
            ) : (
              <span className="pk-hm-group__meta">
                <span>{t("Find one near you in My network")}</span>
              </span>
            )}
          </Link>

          {/* ---- your board ---- */}
          <section className="pk-hm-card pk-hm-board" aria-labelledby="hm-board">
            <DisplayTitle id="hm-board" text={t("Your board")} className="pk-hm-sectitle pk-hm-board__title" />
            <Link href="/dashboard/player/matches" className="pk-hm-brow">
              <span className="pk-hue" style={{ "--row-hue": "56, 189, 248" } as React.CSSProperties}>
                <CalendarDays className="h-5 w-5" aria-hidden />
              </span>
              <span className="pk-hm-brow__text">
                <b>{t("Upcoming")}</b>
                <small>{t("Matches, payments, reminders")}</small>
              </span>
              <span className="pk-hm-brow__n">{upRows.length}</span>
              <ChevronRight className="pk-hm-brow__chev h-4 w-4" aria-hidden />
            </Link>
            {upShown.length > 0 && (
              <div className="pk-hm-uprows">
                {upShown.map((row) => (
                  <Link key={row.key} href={row.href} className={`pk-uprow pk-uprow--${row.kind}`}>
                    <span className="pk-dblock">
                      <span>{row.dow}</span>
                      {row.dayNum ? (
                        <b>{row.dayNum}</b>
                      ) : row.kind === "due" ? (
                        <Banknote className="h-5 w-5" />
                      ) : (
                        <Star className="h-5 w-5" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="pk-uprow__title">{row.title}</span>
                      <span className="pk-uprow__meta">{[row.field, row.time, row.note].filter(Boolean).join(" · ")}</span>
                    </span>
                    {row.kind === "match" && paidByGroup.has(row.key.slice(2)) && (
                      <span className={`pk-pill pk-pill--${payTone[paidByGroup.get(row.key.slice(2))!]}`}>
                        {payLabel[paidByGroup.get(row.key.slice(2))!]}
                      </span>
                    )}
                    {row.amount != null && <span className="pk-uprow__amount">{formatBirr(row.amount)}</span>}
                    {row.kind === "rate" && <span className="pk-uprow__rate">{t("Rate")}</span>}
                  </Link>
                ))}
              </div>
            )}
            <Link href={nextHeld ? "/dashboard/player/matches" : "/fields"} className="pk-hm-brow">
              <span className="pk-hue">
                <CalendarCheck className="h-5 w-5" aria-hidden />
              </span>
              <span className="pk-hm-brow__text">
                <b>{t("My bookings")}</b>
                <small>
                  {nextHeld
                    ? `${t(`${heldBookings.length} slot${heldBookings.length === 1 ? "" : "s"} held`)} · ${nextHeld.field?.name} · ${day(nextHeld.slot!.date, { weekday: "short" })} ${hm(nextHeld.slot!.start_time)}`
                    : t("No bookings yet. Browse fields")}
                </small>
              </span>
              <span className="pk-hm-brow__n">{heldBookings.length}</span>
              <ChevronRight className="pk-hm-brow__chev h-4 w-4" aria-hidden />
            </Link>
            <Link
              href={applications.length > 0 ? "/dashboard/player/matches?tab=applications" : "/groups"}
              className="pk-hm-brow"
            >
              <span className="pk-hue" style={{ "--row-hue": "167, 139, 250" } as React.CSSProperties}>
                <FileText className="h-5 w-5" aria-hidden />
              </span>
              <span className="pk-hm-brow__text">
                <b>{t("My applications")}</b>
                <small>
                  {latestApp ? (
                    <>
                      {latestApp.group?.title} · <b className={`is-${appTone[latestApp.status]}`}>{appLabel[latestApp.status]}</b>,{" "}
                      {appMeta(latestApp).toLowerCase()}
                    </>
                  ) : (
                    t("No applications yet. Find a group")
                  )}
                </small>
              </span>
              <span className="pk-hm-brow__n">{applications.length}</span>
              <ChevronRight className="pk-hm-brow__chev h-4 w-4" aria-hidden />
            </Link>
          </section>

          {/* ---- payments, always on the ink ground ---- */}
          <section className="pk-hm-pay pk-onphoto" aria-labelledby="hm-pay">
            <DisplayTitle id="hm-pay" text={t("Payments")} className="pk-hm-sectitle" />
            <div className="pk-hm-pay__due">
              <span className="pk-hm-pay__col">
                <span className="pk-hm-pay__label">{t("Due now")}</span>
                <span className="pk-hm-pay__amount">
                  {dueTotal.toLocaleString("en-US")}
                  <small>Br</small>
                </span>
              </span>
              <Link href="/dashboard/player/payments" className="pk-btn pk-btn--primary pk-btn--sm">
                {t("Pay now")}
              </Link>
            </div>
            <span className="pk-hm-pay__label">{t("Recent transactions")}</span>
            {transactions.length > 0 ? (
              transactions.map((tx) => (
                <div key={tx.key} className="pk-hm-tx">
                  <span className="pk-hm-tx__date">
                    <small>{day(tx.date, { month: "short" })}</small>
                    <b>{day(tx.date, { day: "numeric" })}</b>
                  </span>
                  <span className="pk-hm-tx__text">
                    <b>{tx.title}</b>
                    <small>{formatBirr(tx.amount)}</small>
                  </span>
                  <span className={`pk-pill pk-pill--${tx.tone === "bad" ? "bad" : tx.tone}`}>{tx.status}</span>
                </div>
              ))
            ) : (
              <p className="pk-hm-pay__none">{t("Nothing owed, nothing paid yet.")}</p>
            )}
          </section>
        </aside>
      </div>
    </>
  );
}
