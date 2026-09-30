"use client";

// ---------------------------------------------------------------------------
// Player home, built from the "Kuas Meda Home" artboard.
//
// Reading down the main column: the Anton greeting with the location pill,
// the day's controls and the story rings; a search box and a filter over the
// fields directory; the fields near the player as a snapping strip; the
// season chart beside the payments card; then the upcoming activity board.
// The right rail carries the picks, the player's applications and their
// bookings, each on its own photograph. The rail goes full width under
// 1200px and the whole page flattens to a divided list on a phone.
//
// Every number is real. Distances appear only after the player shares their
// location; until then the strip follows the sub city they picked, and the
// place they save lives in this browser only.
// ---------------------------------------------------------------------------

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Banknote,
  Briefcase,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  House,
  LocateFixed,
  MapPin,
  Navigation,
  Plus,
  RefreshCw,
  Search,
  Share2,
  SlidersHorizontal,
  Star,
  Trophy,
  Users,
  X,
} from "lucide-react";
import {
  PlayerShell,
  PlayerPageHead,
} from "@/components/player/player-shell";
import { StoryRail } from "@/components/player/player-stories";
import { useLanguage } from "@/lib/i18n";
import { formatBirr } from "@/lib/utils";
import { addDays, todayInAddis } from "@/lib/fields/availability";
import type { FieldWithWeek } from "@/lib/data/fields";
import type { PlayerStats } from "@/lib/data/player";
import type {
  ApplicationWithRelations,
  BookingWithRelations,
  GroupWithRelations,
  Profile,
  Story,
} from "@/types/database";

type GeoState = "idle" | "locating" | "found" | "denied";
type SortKey = "nearest" | "cheapest" | "rating" | "slots";
type Avail = "all" | "open" | "booked";
type PlaceTag = "home" | "work" | "new";
type SavedPlace = { name: string; tag: PlaceTag; area: string };

/** The place the player saved from the location sheet, this browser only. */
const PLACE_KEY = "km-place";

/** Distance in km between the player and a field, by the haversine formula. */
function kmTo(
  from: { lat: number; lng: number },
  lat: number,
  lng: number,
): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(lat - from.lat);
  const dLng = rad(lng - from.lng);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(from.lat)) * Math.cos(rad(lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const fmtKm = (km: number) => `${km >= 10 ? km.toFixed(0) : km.toFixed(1)} km`;

export default function PlayerDashboard({
  profile,
  stats,
  stories,
  applications,
  bookings,
  fields,
  openGroups,
}: {
  profile: Profile;
  stats: PlayerStats;
  stories: Story[];
  applications: ApplicationWithRelations[];
  bookings: BookingWithRelations[];
  fields: FieldWithWeek[];
  openGroups: GroupWithRelations[];
}) {
  const { lang, t } = useLanguage();
  const router = useRouter();
  const [refreshing, setRefreshing] = useState(false);

  const firstName = profile.full_name.trim().split(/\s+/)[0];
  const hour = new Date().getHours();
  const greetWord =
    hour < 12
      ? t("Good morning", "እንደምን አደሩ")
      : hour < 18
        ? t("Good afternoon", "እንደምን ዋሉ")
        : t("Good evening", "እንደምን አመሹ");

  const refresh = () => {
    setRefreshing(true);
    router.refresh();
    window.setTimeout(() => setRefreshing(false), 700);
  };

  const locale = lang === "am" ? "am-ET" : "en-US";
  const day = (iso: string, opts: Intl.DateTimeFormatOptions) =>
    new Date(`${iso}T12:00:00Z`).toLocaleDateString(locale, { ...opts, timeZone: "UTC" });
  const hm = (time: string) => time.slice(0, 5);
  const city = t("Addis Ababa, Ethiopia", "አዲስ አበባ፣ ኢትዮጵያ");
  const todayIso = todayInAddis();

  // ---- location ------------------------------------------------------------
  const [geo, setGeo] = useState<GeoState>("idle");
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const areas = [...new Set(fields.map((f) => f.sub_city))].sort();
  const [area, setArea] = useState(() =>
    stats.location && areas.includes(stats.location) ? stats.location : areas[0] ?? "",
  );
  const [place, setPlace] = useState<SavedPlace | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(PLACE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as SavedPlace;
      setPlace(saved);
      if (areas.includes(saved.area)) setArea(saved.area);
    } catch {
      // A blocked or cleared storage just means no saved place.
    }
    // Once, on mount: the saved place seeds the area and never chases it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const locate = () => {
    if (!navigator.geolocation) {
      setGeo("denied");
      return;
    }
    setGeo("locating");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setGeo("found");
      },
      () => setGeo("denied"),
    );
  };
  const located = geo === "found" && coords;

  const geoNote =
    geo === "locating"
      ? t("Finding you", "እያገኘንዎት ነው")
      : geo === "found"
        ? t("Location on, nearest fields first", "አካባቢ በርቷል፣ ቅርብ ሜዳዎች መጀመሪያ")
        : geo === "denied"
          ? t("Location blocked. Pick an area instead.", "አካባቢ ታግዷል። አካባቢ ይምረጡ።")
          : "";
  const locName = place?.name ?? area;

  // ---- the location sheet --------------------------------------------------
  const [locOpen, setLocOpen] = useState(false);
  const [locView, setLocView] = useState<"main" | "change" | "save">("main");
  const [locQuery, setLocQuery] = useState("");
  const [saveName, setSaveName] = useState("");
  const [saveTag, setSaveTag] = useState<PlaceTag>("home");
  const [shared, setShared] = useState(false);

  const mapQuery = located ? `${coords.lat},${coords.lng}` : `${area}, Addis Ababa, Ethiopia`;
  const openLoc = () => {
    setLocView("main");
    setShared(false);
    setLocOpen(true);
  };
  const shareLoc = () => {
    try {
      void navigator.clipboard?.writeText(`https://maps.google.com/?q=${encodeURIComponent(mapQuery)}`);
    } catch {
      // No clipboard: the label still flips so the tap is acknowledged.
    }
    setShared(true);
  };
  const pickArea = (a: string) => {
    setArea(a);
    setGeo("idle");
    setLocView("main");
  };
  const savePlace = () => {
    const name = saveName.trim();
    if (!name) return;
    const saved = { name, tag: saveTag, area };
    setPlace(saved);
    try {
      window.localStorage.setItem(PLACE_KEY, JSON.stringify(saved));
    } catch {
      // Storage blocked: the place holds for this visit only.
    }
    setSaveName("");
    setLocView("main");
  };
  // Nearest field per sub city, so the suggestion list can carry a distance.
  const areaKm = (a: string) => {
    if (!located) return null;
    const best = fields
      .filter((f) => f.sub_city === a && f.latitude != null && f.longitude != null)
      .map((f) => kmTo(coords, f.latitude!, f.longitude!))
      .sort((x, y) => x - y)[0];
    return best == null ? null : fmtKm(best);
  };
  const suggestions = areas.filter(
    (a) => !locQuery || a.toLowerCase().includes(locQuery.trim().toLowerCase()),
  );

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
      located && f.latitude != null && f.longitude != null
        ? kmTo(coords, f.latitude, f.longitude)
        : null,
  }));
  const sorters: Record<SortKey, (a: (typeof withKm)[number], b: (typeof withKm)[number]) => number> = {
    // Without a fix, "nearest" keeps the picked sub city first.
    nearest: (a, b) =>
      located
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
    nearest: located ? t("closest first", "ቅርብ መጀመሪያ") : t(`${area} first`, `${area} መጀመሪያ`),
    cheapest: t("cheapest first", "ርካሽ መጀመሪያ"),
    rating: t("top rated first", "ከፍተኛ ደረጃ መጀመሪያ"),
    slots: t("most open slots first", "ብዙ ክፍት ቦታ መጀመሪያ"),
  };
  const q = query.trim().toLowerCase();
  const results = q
    ? withKm.filter((x) => `${x.field.name} ${x.field.sub_city}`.toLowerCase().includes(q)).slice(0, 6)
    : [];
  const slotsLabel = (n: number) =>
    n > 0
      ? t(`${n} slot${n === 1 ? "" : "s"} open`, `${n} ክፍት ቦታ`)
      : t("fully booked", "ሙሉ በሙሉ ተይዟል");

  const stripRef = useRef<HTMLDivElement>(null);
  const scrollStrip = (dir: 1 | -1) => {
    const el = stripRef.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: "smooth" });
  };

  // ---- payments ------------------------------------------------------------
  const unpaidBookings = bookings.filter((b) => b.payment_status !== "paid" && b.slot);
  const dueTotal =
    stats.duesOwed + unpaidBookings.reduce((sum, b) => sum + Number(b.slot!.price), 0);
  const payTone = { paid: "ok", partially_paid: "warn", unpaid: "bad" } as const;
  const payLabel = {
    paid: t("Paid", "ተከፍሏል"),
    partially_paid: t("Partially paid", "በከፊል ተከፍሏል"),
    unpaid: t("Unpaid", "አልተከፈለም"),
  };
  const transactions = [
    ...stats.dues.map((d) => ({
      key: `d-${d.id}`,
      title: t(`${d.groupTitle} monthly dues`, `የ${d.groupTitle} ወርሃዊ ክፍያ`),
      date: d.date,
      amount: d.amount,
      tone: d.status === "paid" ? "ok" : d.status === "waived" ? "warn" : "bad",
      status:
        d.status === "paid"
          ? t("Paid", "ተከፍሏል")
          : d.status === "waived"
            ? t("Waived", "ተሰርዟል")
            : t("Unpaid", "አልተከፈለም"),
      kind: "due" as const,
    })),
    ...bookings
      .filter((b) => b.slot && b.field)
      .map((b) => ({
        key: `b-${b.id}`,
        title: t(`${b.field!.name} booking`, `የ${b.field!.name} ማስያዝ`),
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
      href: `/groups/${m.id}`,
      title: t(`Match with ${m.title}`, `ከ${m.title} ጋር ጨዋታ`),
      field: m.fieldName,
      time: `${hm(m.start)} ${t("to", "እስከ")} ${hm(m.end)}`,
      dow: day(m.date, { weekday: "short" }),
      dayNum: day(m.date, { day: "numeric" }),
    });
  }
  for (const d of stats.dues.filter((x) => x.status === "unpaid").slice(0, 2)) {
    upRows.push({
      key: `d-${d.id}`,
      kind: "due",
      href: "/dashboard/player/payments",
      title: t(`Monthly dues for ${d.groupTitle}`, `የ${d.groupTitle} ወርሃዊ ክፍያ`),
      note: t("Monthly dues", "ወርሃዊ ክፍያ"),
      amount: d.amount,
      dow: t("Due", "ይከፈላል"),
      dayNum: "",
    });
  }
  if (lastPlayed && lastPlayed.date >= addDays(todayIso, -14)) {
    upRows.push({
      key: "rate",
      kind: "rate",
      href: `/groups/${lastPlayed.id}`,
      title: t("Rate your last team mates", "የመጨረሻ ጓደኞችዎን ይመዝኑ"),
      note: `${lastPlayed.title} · ${day(lastPlayed.date, { month: "short", day: "numeric" })}`,
      dow: t("Now", "አሁን"),
      dayNum: "",
    });
  }
  const upShown = upRows.slice(0, 4);
  const nextMatch = stats.upcoming[0];

  // ---- the rail's picks ----------------------------------------------------
  const takenIds = new Set([
    ...stats.memberships.map((m) => m.groupId),
    ...applications.map((a) => a.group_id),
  ]);
  const groupRecs = openGroups
    .filter((g) => g.field && g.slot && !takenIds.has(g.id))
    .filter((g) => g.slot!.date >= todayIso && g.current_players < g.max_players)
    .sort(
      (a, b) =>
        a.slot!.date.localeCompare(b.slot!.date) ||
        a.slot!.start_time.localeCompare(b.slot!.start_time),
    )
    .slice(0, 2);
  const fieldRec = fields
    .filter((f) => f.open_slots > 0)
    .sort(
      (a, b) =>
        Number(b.sub_city === stats.location) - Number(a.sub_city === stats.location) ||
        b.open_slots - a.open_slots,
    )[0];

  const appTone = { pending: "warn", accepted: "ok", rejected: "bad", expired: "muted" } as const;
  const appLabel = {
    pending: t("Pending", "በመጠበቅ ላይ"),
    accepted: t("Accepted", "ተቀባይነት አግኝቷል"),
    rejected: t("Rejected", "ውድቅ ሆኗል"),
    expired: t("Expired", "ጊዜው አልፎበታል"),
  };
  const appMeta = (ap: ApplicationWithRelations) => {
    const slot = ap.group?.slot;
    if (ap.status === "accepted") {
      return slot && slot.date >= todayIso
        ? t(`You are in, first match ${day(slot.date, { weekday: "long" })}`, `ገብተዋል፣ የመጀመሪያ ጨዋታ ${day(slot.date, { weekday: "long" })}`)
        : t("You are in", "ገብተዋል");
    }
    if (ap.status === "rejected") return t("Group filled up", "ቡድኑ ሞልቷል");
    if (ap.status === "expired") return t("The match was played without an answer", "ጨዋታው መልስ ሳያገኝ ተጫውቷል");
    const days = Math.max(0, Math.round((Date.parse(todayIso) - Date.parse(ap.created_at.slice(0, 10))) / 86_400_000));
    return days === 0
      ? t("Applied today", "ዛሬ አመልክተዋል")
      : t(`Applied ${days} day${days === 1 ? "" : "s"} ago`, `ከ${days} ቀን በፊት አመልክተዋል`);
  };

  const photo = (name: string) =>
    ({ "--pk-photo": `url(/player-home/${name}.webp)` }) as React.CSSProperties;

  return (
    <PlayerShell
      profile={profile}
      duesOwed={stats.duesOwed}
      notifCount={stats.notifCount}
      title="Home"
      titleAm="መነሻ"
      search={false}
      wide
    >
      <PlayerPageHead
        title={`${greetWord}, ${firstName}!`}
        actions={
          <>
            <div className="pk-geo">
              <button type="button" onClick={openLoc} className="pk-geo__btn">
                <span className="pk-geo__icon">
                  <MapPin className="h-3.5 w-3.5" strokeWidth={2.5} />
                </span>
                <span className="pk-geo__text">
                  <span className="pk-geo__kicker">{t("Your location", "አካባቢዎ")}</span>
                  <span className="pk-geo__name">
                    {geo === "locating" ? t("Finding you", "እያገኘንዎት ነው") : `${locName}, ${city}`}
                  </span>
                </span>
                <ChevronDown className="h-3.5 w-3.5 opacity-60" />
              </button>
              {geoNote && geo !== "locating" && (
                <p className={`pk-geo__note ${geo === "denied" ? "is-bad" : ""}`}>{geoNote}</p>
              )}
            </div>
            <button
              type="button"
              onClick={refresh}
              className="pk-roundbtn"
              aria-label={t("Refresh", "አድስ")}
            >
              <RefreshCw className={`h-[15px] w-[15px] ${refreshing ? "pk-spin" : ""}`} />
            </button>
            <Link href="/dashboard/player/matches" className="pk-ghostbtn">
              <CalendarDays className="h-3.5 w-3.5" />
              {t("Today", "ዛሬ")}
            </Link>
            <div className="pk-headstories">
              <StoryRail stories={stories} />
            </div>
          </>
        }
      />

      <div className="pk-homerow">
        <div className="pk-homecol">
          {/* ---- fields near you ---- */}
          <section className="pk-near">
            <div className="pk-toolbar">
              <div className={`pk-hsearch ${searchOpen && q ? "is-open" : ""}`}>
                <label className="pk-hsearch__box">
                  <Search className="h-4 w-4 flex-shrink-0" />
                  <input
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setSearchOpen(true);
                    }}
                    onFocus={() => setSearchOpen(true)}
                    onBlur={() => window.setTimeout(() => setSearchOpen(false), 150)}
                    placeholder={t("Search fields by name or area", "ሜዳዎችን በስም ወይም በአካባቢ ይፈልጉ")}
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery("")}
                      className="pk-hsearch__clear"
                      aria-label={t("Clear", "አጽዳ")}
                    >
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
                          style={field.image_url ? { backgroundImage: `url(${field.image_url})` } : undefined}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="pk-hsearch__name">{field.name}</span>
                          <span className="pk-hsearch__meta">
                            {field.sub_city}
                            {km != null && ` · ${fmtKm(km)}`} · {formatBirr(field.price_per_hour)}
                            {t("/hr", "/ሰዓት")}
                          </span>
                        </span>
                        <span className="pk-hsearch__slots">{slotsLabel(field.open_slots)}</span>
                      </Link>
                    ))}
                    {results.length === 0 && (
                      <p className="pk-hsearch__empty">
                        {t("No fields match", "የሚዛመድ ሜዳ የለም")} &ldquo;{query.trim()}&rdquo;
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
                  <SlidersHorizontal className="h-4 w-4" />
                  {t("Filter", "ማጣሪያ")}
                  {filterCount > 0 && <span className="pk-filter__count">{filterCount}</span>}
                </button>
                {filterOpen && (
                  <div className="pk-filter__pop">
                    <p className="pk-filter__label">{t("Sort by", "አደራደር")}</p>
                    <div className="pk-filter__chips">
                      {(
                        [
                          ["nearest", t("Nearest", "ቅርብ")],
                          ["cheapest", t("Cheapest", "ርካሽ")],
                          ["rating", t("Top rated", "ከፍተኛ ደረጃ")],
                          ["slots", t("Most open slots", "ብዙ ክፍት ቦታ")],
                        ] as [SortKey, string][]
                      ).map(([k, label]) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setSortKey(k)}
                          className={`pk-areachip ${sortKey === k ? "is-on" : ""}`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <p className="pk-filter__label">{t("Sub city", "ክፍለ ከተማ")}</p>
                    <div className="pk-filter__chips">
                      {["all", ...areas].map((a) => (
                        <button
                          key={a}
                          type="button"
                          onClick={() => setSubCity(a)}
                          className={`pk-areachip ${subCity === a ? "is-on" : ""}`}
                        >
                          {a === "all" ? t("All", "ሁሉም") : a}
                        </button>
                      ))}
                    </div>
                    <p className="pk-filter__label">{t("Availability", "ተገኝነት")}</p>
                    <div className="pk-filter__chips">
                      {(
                        [
                          ["all", t("All", "ሁሉም")],
                          ["open", t("Unbooked", "ያልተያዙ")],
                          ["booked", t("Booked", "የተያዙ")],
                        ] as [Avail, string][]
                      ).map(([k, label]) => (
                        <button
                          key={k}
                          type="button"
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
                        {t("Reset", "ዳግም አስጀምር")}
                      </button>
                      <button
                        type="button"
                        onClick={() => setFilterOpen(false)}
                        className="pk-btn pk-btn--primary pk-btn--sm"
                      >
                        {t("Done", "ተከናውኗል")}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="pk-near__head">
              <h3 className="pk-hometitle">{t("Fields near you", "በአቅራቢያዎ ያሉ ሜዳዎች")}</h3>
              <div className="pk-near__nav">
                <span className="pk-near__count">
                  {t(`${near.length} field${near.length === 1 ? "" : "s"}`, `${near.length} ሜዳዎች`)} · {sortLabel[sortKey]}
                </span>
                <button
                  type="button"
                  onClick={() => scrollStrip(-1)}
                  className="pk-roundbtn pk-roundbtn--sm"
                  aria-label={t("Previous", "ቀዳሚ")}
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollStrip(1)}
                  className="pk-roundbtn pk-roundbtn--sm"
                  aria-label={t("Next", "ቀጣይ")}
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
            {near.length > 0 ? (
              <div ref={stripRef} className="pk-strip">
                {near.map(({ field, km }) => (
                  <div key={field.id} className="pk-nearcard">
                    {field.image_url && (
                      <span
                        role="img"
                        aria-label={field.name}
                        className="pk-nearcard__img"
                        style={{ backgroundImage: `url(${field.image_url})` }}
                      />
                    )}
                    <span aria-hidden className="pk-nearcard__scrim" />
                    <span className="pk-nearcard__badges">
                      <span className="pk-nearcard__badge">
                        {km != null ? `${fmtKm(km)} · ${field.sub_city}` : field.sub_city}
                      </span>
                      {field.rating_count > 0 && (
                        <span className="pk-nearcard__rating">
                          <Star className="h-3 w-3" fill="currentColor" />
                          {field.rating.toFixed(1)}
                        </span>
                      )}
                    </span>
                    <span className="pk-nearcard__foot">
                      <span className="min-w-0">
                        <span className="pk-nearcard__name">{field.name}</span>
                        <span className="pk-nearcard__meta">
                          {formatBirr(field.price_per_hour)}
                          {t("/hr", "/ሰዓት")} · <b>{slotsLabel(field.open_slots)}</b>
                        </span>
                      </span>
                      <Link href={`/fields/${field.id}`} className="pk-btn pk-btn--primary pk-nearcard__book">
                        {t("Book", "ያስይዙ")}
                      </Link>
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="pk-railempty">{t("No fields match these filters.", "እነዚህን ማጣሪያዎች የሚያሟላ ሜዳ የለም።")}</p>
            )}
          </section>

          {/* ---- season chart + payments ---- */}
          <div className="pk-midgrid">
            <SeasonChart matches={stats.seasonMatches} spend={stats.seasonSpend} />

            <section className="pk-card pk-photo pk-pay" style={photo("payments")}>
              <div className="pk-railsec__head">
                <h3 className="pk-hometitle">{t("Payments", "ክፍያዎች")}</h3>
                <Link href="/dashboard/player/payments" className="pk-railsec__link pk-railsec__link--reveal">
                  {t("See full payments", "ሁሉንም ክፍያዎች ይመልከቱ")}
                </Link>
              </div>
              <div className="pk-pay__due">
                <span>
                  <span className="pk-pay__label">{t("Due now", "አሁን የሚከፈል")}</span>
                  <span className="pk-pay__amount">
                    <small>Br</small>
                    {dueTotal.toLocaleString("en-US")}
                  </span>
                </span>
                <Link href="/dashboard/player/payments" className="pk-btn pk-btn--primary pk-btn--sm">
                  {t("Pay now", "አሁን ይክፈሉ")}
                </Link>
              </div>
              <p className="pk-pay__recent">{t("Recent transactions", "የቅርብ ግብይቶች")}</p>
              {transactions.length > 0 ? (
                transactions.map((tx) => (
                  <div key={tx.key} className="pk-tx">
                    <span className={`pk-tx__icon pk-tx__icon--${tx.tone}`}>
                      {tx.kind === "due" ? <Banknote className="h-4 w-4" /> : <CalendarDays className="h-4 w-4" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="pk-railrow__title">{tx.title}</span>
                      <span className="pk-railrow__meta">{day(tx.date, { weekday: "short", month: "short", day: "numeric" })}</span>
                    </span>
                    <span className="pk-tx__end">
                      <span className="pk-tx__amount">{formatBirr(tx.amount)}</span>
                      <span className={`pk-tx__status pk-tx__status--${tx.tone}`}>{tx.status}</span>
                    </span>
                  </div>
                ))
              ) : (
                <p className="pk-railempty">{t("Nothing owed, nothing paid yet.", "ምንም ዕዳ የለም፣ እስካሁን ምንም አልተከፈለም።")}</p>
              )}
            </section>
          </div>

          {/* ---- upcoming activity ---- */}
          <section className="pk-card pk-photo pk-up" style={photo("upcoming")}>
            <div className="pk-up__head">
              <h3 className="pk-up__title">
                <span>{t("Upcoming", "መጪ")}</span>
                <span className="pk-up__word">{t("activity", "እንቅስቃሴ")}</span>
                <span className="pk-up__count">{upShown.length}</span>
              </h3>
              <p className="pk-up__sub">
                {t(
                  "Your next matches, payments, and key reminders in one place.",
                  "ቀጣይ ጨዋታዎችዎ፣ ክፍያዎችዎ እና ዋና ማስታወሻዎች በአንድ ቦታ።",
                )}
              </p>
            </div>
            {upShown.length > 0 ? (
              <div className="pk-up__grid">
                {upShown.map((row) => (
                  <Link key={row.key} href={row.href} className={`pk-uprow pk-uprow--${row.kind}`}>
                    <span className="pk-uprow__disc">
                      {row.kind === "match" ? (
                        <Trophy className="h-[18px] w-[18px]" />
                      ) : row.kind === "due" ? (
                        <Banknote className="h-[18px] w-[18px]" />
                      ) : (
                        <Star className="h-[18px] w-[18px]" />
                      )}
                    </span>
                    <span className="pk-uprow__date">
                      <span>{row.dow}</span>
                      {row.dayNum && <b>{row.dayNum}</b>}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="pk-uprow__title">{row.title}</span>
                      <span className="pk-uprow__meta">
                        {row.field && (
                          <span className="pk-uprow__field">
                            <MapPin className="h-3 w-3" />
                            {row.field}
                          </span>
                        )}
                        {row.time && (
                          <span>
                            <Clock className="h-3 w-3" />
                            {row.time}
                          </span>
                        )}
                        {row.note && <span>{row.note}</span>}
                      </span>
                    </span>
                    {row.amount != null && (
                      <span className="pk-uprow__amount">
                        <small>Br</small>
                        {row.amount.toLocaleString("en-US")}
                      </span>
                    )}
                    {row.kind === "rate" && (
                      <span className="pk-uprow__rate">{t("Rate now", "አሁን ይመዝኑ")}</span>
                    )}
                    {row.kind === "match" && <ChevronRight className="pk-uprow__chev h-4 w-4" />}
                  </Link>
                ))}
              </div>
            ) : (
              <p className="pk-railempty pk-up__empty">
                {t(
                  "Nothing on the board. Join a group to line up a match.",
                  "ምንም የለም። ጨዋታ ለማግኘት ቡድን ይቀላቀሉ።",
                )}
              </p>
            )}
            <div className="pk-up__foot">
              <Link href="/dashboard/player/matches" className="pk-btn pk-btn--primary pk-btn--sm">
                {t("See full activities", "ሁሉንም እንቅስቃሴዎች ይመልከቱ")}
                <ArrowRight className="h-4 w-4" />
              </Link>
              {nextMatch && (
                <Link href={`/groups/${nextMatch.id}`} className="pk-btn pk-btn--glass pk-btn--sm">
                  {t("View next match", "ቀጣዩን ጨዋታ ይመልከቱ")}
                </Link>
              )}
            </div>
          </section>
        </div>

        {/* ---- the rail ---- */}
        <aside className="pk-homerail">
          <section className="pk-card pk-photo pk-railsec" style={photo("picks")}>
            <h3 className="pk-hometitle">{t("Picked for you", "ለእርስዎ የተመረጡ")}</h3>
            <p className="pk-railsub">
              {t(
                "Based on your area, usual time, and reliability.",
                "በአካባቢዎ፣ በተለመደ ሰዓትዎ እና በታማኝነትዎ መሰረት።",
              )}
            </p>
            {groupRecs.length === 0 && !fieldRec ? (
              <p className="pk-railempty">
                {t("Nothing to pick right now. New groups open daily.", "አሁን የሚመረጥ የለም። አዲስ ቡድኖች በየቀኑ ይከፈታሉ።")}
              </p>
            ) : (
              <>
                {groupRecs.map((g) => (
                  <Link key={g.id} href={`/groups/${g.id}`} className="pk-rec">
                    <span className="pk-rec__chip">
                      <Users className="h-[17px] w-[17px]" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="pk-rec__title">{g.title}</span>
                      <span className="pk-rec__meta">
                        {g.field!.sub_city} · {day(g.slot!.date, { weekday: "short" })}{" "}
                        {hm(g.slot!.start_time)}
                      </span>
                    </span>
                    <ArrowRight className="h-[13px] w-[13px] flex-shrink-0 text-[var(--pk-green)]" />
                  </Link>
                ))}
                {fieldRec && (
                  <Link href={`/fields/${fieldRec.id}`} className="pk-rec">
                    {fieldRec.image_url ? (
                      <span
                        className="pk-rec__img"
                        style={{ backgroundImage: `url(${fieldRec.image_url})` }}
                      />
                    ) : (
                      <span className="pk-rec__chip">
                        <Compass className="h-[17px] w-[17px]" />
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="pk-rec__title">{fieldRec.name}</span>
                      <span className="pk-rec__meta">
                        {fieldRec.sub_city} ·{" "}
                        {t(
                          `${fieldRec.open_slots} slot${fieldRec.open_slots === 1 ? "" : "s"} open this week`,
                          `${fieldRec.open_slots} ክፍት ቦታ በዚህ ሳምንት`,
                        )}
                      </span>
                    </span>
                    <ArrowRight className="h-[13px] w-[13px] flex-shrink-0 text-[var(--pk-green)]" />
                  </Link>
                )}
              </>
            )}
          </section>

          <section className="pk-card pk-photo pk-railsec" style={photo("applications")}>
            <div className="pk-railsec__head">
              <h3 className="pk-hometitle">{t("My applications", "ማመልከቻዎቼ")}</h3>
              <Link href="/groups" className="pk-railsec__link pk-railsec__link--reveal">
                {t("Join a group", "ቡድን ይቀላቀሉ")}
              </Link>
            </div>
            {applications.length > 0 ? (
              applications.slice(0, 3).map((ap) => (
                <Link key={ap.id} href={`/groups/${ap.group_id}`} className="pk-railrow pk-railrow--link">
                  <span className={`pk-railrow__chip pk-railrow__chip--${ap.status}`}>
                    <Users className="h-[17px] w-[17px]" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="pk-railrow__title">{ap.group?.title}</span>
                    <span className="pk-railrow__meta">{appMeta(ap)}</span>
                  </span>
                  <span className={`pk-pill pk-pill--${appTone[ap.status]}`}>{appLabel[ap.status]}</span>
                </Link>
              ))
            ) : (
              <p className="pk-railempty">
                {t("No applications yet.", "እስካሁን ማመልከቻ የለም።")}{" "}
                <Link href="/groups">{t("Find a group", "ቡድን ያግኙ")}</Link>
              </p>
            )}
          </section>

          <section className="pk-card pk-photo pk-railsec" style={photo("bookings")}>
            <div className="pk-railsec__head">
              <h3 className="pk-hometitle">{t("My bookings", "ማስያዣዎቼ")}</h3>
              <Link href="/dashboard/player/matches" className="pk-railsec__link pk-railsec__link--reveal">
                {t("See full calendar", "ሙሉ የቀን መቁጠሪያ ይመልከቱ")}
              </Link>
            </div>
            {bookings.length > 0 ? (
              bookings.slice(0, 3).map((bk) => (
                <div key={bk.id} className="pk-bkrow">
                  <span className={`pk-bkrow__date pk-bkrow__date--${payTone[bk.payment_status]}`}>
                    <span>{bk.slot ? day(bk.slot.date, { month: "short" }) : ""}</span>
                    <b>{bk.slot ? day(bk.slot.date, { day: "numeric" }) : ""}</b>
                    <small>{bk.slot ? day(bk.slot.date, { weekday: "short" }) : ""}</small>
                  </span>
                  <span className="pk-bkrow__body">
                    <Link href={bk.field ? `/fields/${bk.field.id}` : "/fields"} className="pk-bkrow__field">
                      {bk.field?.name}
                    </Link>
                    {bk.slot && (
                      <span className="pk-bkrow__time">
                        <Clock className="h-3 w-3" />
                        {hm(bk.slot.start_time)} {t("to", "እስከ")} {hm(bk.slot.end_time)}
                      </span>
                    )}
                    {bk.group && (
                      <span className="pk-bkrow__group">
                        <Users className="h-3 w-3" />
                        {bk.group.title}
                      </span>
                    )}
                  </span>
                  <span className="pk-bkrow__end">
                    {bk.slot && (
                      <span className="pk-bkrow__amount">
                        <small>Br</small>
                        {Number(bk.slot.price).toLocaleString("en-US")}
                      </span>
                    )}
                    <span className={`pk-pill pk-pill--${payTone[bk.payment_status]}`}>{payLabel[bk.payment_status]}</span>
                  </span>
                </div>
              ))
            ) : (
              <p className="pk-railempty">
                {t("No bookings yet.", "እስካሁን ማስያዣ የለም።")}{" "}
                <Link href="/fields">{t("Browse fields", "ሜዳዎችን ይመልከቱ")}</Link>
              </p>
            )}
          </section>
        </aside>
      </div>

      {/* ---- the location sheet ---- */}
      {locOpen && (
        <div className="pk-loc" onClick={() => setLocOpen(false)}>
          <div
            className="pk-loc__panel"
            role="dialog"
            aria-modal="true"
            aria-label={t("Your location", "አካባቢዎ")}
            onClick={(e) => e.stopPropagation()}
          >
            {locView === "main" && (
              <>
                <div className="pk-loc__card">
                  <div className="pk-loc__top">
                    <h2 className="pk-loc__title" lang="tr">
                      {t("Your location", "አካባቢዎ")}
                    </h2>
                    <button
                      type="button"
                      onClick={() => setLocOpen(false)}
                      className="pk-roundbtn pk-roundbtn--sm"
                      aria-label={t("Close", "ዝጋ")}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="pk-loc__map">
                    <iframe
                      title={t("Map", "ካርታ")}
                      src={`https://maps.google.com/maps?q=${encodeURIComponent(mapQuery)}&z=15&output=embed`}
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                    />
                    <span aria-hidden className="pk-loc__pin">
                      <span>
                        <MapPin className="h-6 w-6" strokeWidth={2.5} />
                      </span>
                      <i />
                    </span>
                  </div>
                  <p className="pk-loc__name">{locName}</p>
                  <p className="pk-loc__city">{city}</p>
                </div>
                <div className="pk-loc__card pk-loc__card--list">
                  <button type="button" onClick={() => setLocView("save")} className="pk-loc__row">
                    <House className="h-[18px] w-[18px]" />
                    <span>{t("Save location for future use", "አካባቢን ለወደፊት ያስቀምጡ")}</span>
                    <ChevronRight className="h-4 w-4 opacity-50" />
                  </button>
                  <button type="button" onClick={shareLoc} className="pk-loc__row">
                    <Share2 className="h-[18px] w-[18px]" />
                    <span>{shared ? t("Link copied", "አገናኝ ተቀድቷል") : t("Share location", "አካባቢን ያጋሩ")}</span>
                    <ChevronRight className="h-4 w-4 opacity-50" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLocQuery("");
                      setLocView("change");
                    }}
                    className="pk-loc__row"
                  >
                    <Navigation className="h-[18px] w-[18px]" />
                    <span>{t("Change location", "አካባቢ ይቀይሩ")}</span>
                    <ChevronRight className="h-4 w-4 opacity-50" />
                  </button>
                </div>
              </>
            )}

            {locView === "change" && (
              <>
                <div className="pk-loc__card pk-loc__search">
                  <span className="pk-loc__searchicon">
                    <Search className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="pk-loc__searchlabel">{t("Location", "አካባቢ")}</span>
                    <input
                      autoFocus
                      value={locQuery}
                      onChange={(e) => setLocQuery(e.target.value)}
                      placeholder={t("Search a place", "ቦታ ይፈልጉ")}
                    />
                  </span>
                  <button type="button" onClick={() => setLocView("main")} className="pk-loc__mapbtn">
                    {t("Map", "ካርታ")}
                  </button>
                </div>
                <div className="pk-loc__card pk-loc__card--list">
                  <button
                    type="button"
                    onClick={() => {
                      locate();
                      setLocView("main");
                    }}
                    className="pk-loc__row pk-loc__row--gps"
                  >
                    <LocateFixed className="h-[18px] w-[18px]" />
                    <span>
                      <b>{t("Your location", "አካባቢዎ")}</b>
                      <small>{t("Use your GPS position", "የGPS አቀማመጥዎን ይጠቀሙ")}</small>
                    </span>
                  </button>
                  {suggestions.map((a) => (
                    <button key={a} type="button" onClick={() => pickArea(a)} className="pk-loc__row pk-loc__row--place">
                      <span>
                        <b>{a}</b>
                        <small>{t(`${a} sub city, Addis Ababa`, `${a} ክፍለ ከተማ፣ አዲስ አበባ`)}</small>
                      </span>
                      <span className="pk-loc__dist">{areaKm(a)}</span>
                    </button>
                  ))}
                  {suggestions.length === 0 && (
                    <p className="pk-railempty pk-loc__empty">{t("No place matches.", "የሚዛመድ ቦታ የለም።")}</p>
                  )}
                </div>
              </>
            )}

            {locView === "save" && (
              <div className="pk-loc__card">
                <div className="pk-loc__top pk-loc__top--start">
                  <button
                    type="button"
                    onClick={() => setLocView("main")}
                    className="pk-roundbtn pk-roundbtn--sm"
                    aria-label={t("Back", "ተመለስ")}
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  <h2 className="pk-loc__heading">{t("Save place", "ቦታ ያስቀምጡ")}</h2>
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
                    placeholder={t("Address name", "የአድራሻ ስም")}
                  />
                  <span className="pk-loc__count">{saveName.length}/40</span>
                </label>
                <div className="pk-loc__tags">
                  {(
                    [
                      ["home", House, t("Home", "ቤት")],
                      ["work", Briefcase, t("Work", "ስራ")],
                      ["new", Plus, t("New", "አዲስ")],
                    ] as [PlaceTag, typeof House, string][]
                  ).map(([k, Icon, label]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setSaveTag(k)}
                      className={`pk-loc__tag ${saveTag === k ? "is-on" : ""}`}
                    >
                      <Icon className="h-4 w-4" />
                      {label}
                    </button>
                  ))}
                </div>
                <div className="pk-loc__summary">
                  <MapPin className="h-4 w-4 flex-shrink-0 text-[var(--pk-green)]" />
                  <span>
                    <b>{area}</b>
                    <small>{city}</small>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={savePlace}
                  disabled={!saveName.trim()}
                  className="pk-btn pk-btn--primary pk-btn--block pk-loc__save"
                >
                  {t("Save", "ያስቀምጡ")}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </PlayerShell>
  );
}

/**
 * Season activity. Matches ride the filled line against the left scale;
 * spending rides the thin amber line, scaled to its own peak so a quiet
 * money week never flattens the match line.
 */
function SeasonChart({ matches, spend }: { matches: number[]; spend: number[] }) {
  const { t } = useLanguage();

  const X0 = 48;
  const X1 = 598;
  const Y0 = 195;
  const YT = 21;
  const last = matches.length - 1;
  const xs = matches.map((_, i) => X0 + (i * (X1 - X0)) / Math.max(1, last));

  const mMax = Math.max(...matches, 3);
  const sMax = Math.max(...spend, 1);
  const yM = (v: number) => Y0 - (v / mMax) * (Y0 - YT);
  const yS = (v: number) => Y0 - (v / sMax) * (Y0 - YT) * 0.92;

  const matchLine = matches.map((v, i) => `${xs[i].toFixed(1)},${yM(v).toFixed(1)}`).join(" ");
  const matchArea = `${X0},${Y0} ${matchLine} ${X1},${Y0}`;
  const spendLine = spend.map((v, i) => `${xs[i].toFixed(1)},${yS(v).toFixed(1)}`).join(" ");

  // Three labelled gridlines: the top of the match scale, and its halves.
  const ticks = [mMax, mMax / 2, 0];

  return (
    <section
      className="pk-card pk-photo pk-season"
      style={{ "--pk-photo": "url(/player-home/chart.webp)" } as React.CSSProperties}
    >
      <div className="pk-season__head">
        <h3 className="pk-hometitle">{t("Season activity", "የወቅቱ እንቅስቃሴ")}</h3>
        <div className="pk-season__legend">
          <span className="pk-legend">
            <i style={{ background: "var(--kx-pitch-light)" }} />
            {t("Matches", "ጨዋታዎች")}
          </span>
          <span className="pk-legend">
            <i style={{ background: "#fbbf24" }} />
            {t("Spending", "ወጪ")}
          </span>
          <span className="pk-season__range">
            {t(`Last ${matches.length} weeks`, `ባለፉት ${matches.length} ሳምንታት`)}
          </span>
        </div>
      </div>

      <svg viewBox="0 0 620 230" className="pk-season__svg" role="img" aria-label={t("Season activity", "የወቅቱ እንቅስቃሴ")}>
        <line x1={X0 - 8} y1={YT - 1} x2={X0 - 8} y2={Y0} stroke="var(--pk-line-2)" strokeWidth={1} />
        <line x1={X0 - 8} y1={Y0} x2={X1 + 7} y2={Y0} stroke="var(--pk-line-2)" strokeWidth={1} />
        {ticks.map((tick, i) => {
          const y = yM(tick);
          return (
            <g key={i}>
              {tick > 0 && (
                <line
                  x1={X0 - 8}
                  y1={y}
                  x2={X1 + 7}
                  y2={y}
                  stroke="var(--pk-line-2)"
                  strokeWidth={1}
                  strokeDasharray="3 5"
                />
              )}
              <text x={X0 - 18} y={y + 4} textAnchor="end" className="pk-season__tick">
                {Math.round(tick)}
              </text>
            </g>
          );
        })}

        <polygon points={matchArea} fill="rgba(34,197,94,.12)" />
        <polyline
          points={matchLine}
          fill="none"
          stroke="var(--kx-pitch-light)"
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <polyline
          points={spendLine}
          fill="none"
          stroke="#fbbf24"
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={0.9}
        />
        <circle
          cx={xs[last]}
          cy={yM(matches[last])}
          r={5}
          fill="var(--kx-pitch-light)"
          stroke="#0b1220"
          strokeWidth={3}
        />
        {xs.map((x, i) => (
          <text key={i} x={x} y={215} textAnchor="middle" className="pk-season__tick">
            {i + 1}
          </text>
        ))}
      </svg>
    </section>
  );
}
