"use client";

// ---------------------------------------------------------------------------
// Player home, built from the player desktop and mobile templates.
//
// Desktop: the eyebrow and Anton greeting with the location pill, the bell,
// the account chip and Add story; a search box and a filter over the fields
// directory; the three nearest fields as photo tiles; Picked for you beside
// Payments; and a rail of three photo cards, My applications, Upcoming and
// My bookings. A phone opens on the avatar greeting row instead, then the
// location, three counters, the fields as a swiped strip, the pick and the
// upcoming rows.
//
// Every number is real. The page asks for the player's position on load and
// names it by reverse geocoding the tightest fix; distances appear once there
// is one. Without it the strip follows the sub city they picked, and the
// place they save lives in this browser only.
// ---------------------------------------------------------------------------

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Banknote,
  Briefcase,
  ChevronDown,
  ChevronRight,
  House,
  LocateFixed,
  MapPin,
  Navigation,
  Plus,
  Search,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Trophy,
  Wallet,
  X,
} from "lucide-react";
import { ChromeBell, ChromeMenu, PlayerShell } from "@/components/player/player-shell";
import { StoryRail } from "@/components/player/player-stories";
import { useLanguage } from "@/lib/i18n";
import { formatBirr, initials } from "@/lib/utils";
import { addDays, todayInAddis } from "@/lib/fields/availability";
import { nearestSubCity } from "@/lib/map-link";
import { computeMatchScore } from "@/lib/match-score";
import type { FieldWithWeek } from "@/lib/data/fields";
import type { PlayerStats } from "@/lib/data/player";
import type {
  ApplicationWithRelations,
  BookingWithRelations,
  GroupWithRelations,
  Profile,
  Story,
} from "@/types/database";

type GeoState = "idle" | "locating" | "found" | "denied" | "failed";
type Fix = { lat: number; lng: number; accuracy: number };
type Address = { spot: string; district: string; line: string };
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
const fmtM = (m: number) => (m < 1000 ? `${Math.round(m)} m` : fmtKm(m / 1000));
const join = (...parts: (string | undefined)[]) => [...new Set(parts.filter(Boolean))].join(", ");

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

  const firstName = profile.full_name.trim().split(/\s+/)[0];
  const hour = new Date().getHours();
  const greetWord =
    hour < 12
      ? t("Good morning", "እንደምን አደሩ")
      : hour < 18
        ? t("Good afternoon", "እንደምን ዋሉ")
        : t("Good evening", "እንደምን አመሹ");

  const locale = lang === "am" ? "am-ET" : "en-US";
  const day = (iso: string, opts: Intl.DateTimeFormatOptions) =>
    new Date(`${iso}T12:00:00Z`).toLocaleDateString(locale, { ...opts, timeZone: "UTC" });
  const hm = (time: string) => time.slice(0, 5);
  const city = t("Addis Ababa, Ethiopia", "አዲስ አበባ፣ ኢትዮጵያ");
  const todayIso = todayInAddis();

  // ---- location ------------------------------------------------------------
  const [geo, setGeo] = useState<GeoState>("locating");
  const [fix, setFix] = useState<Fix | null>(null);
  const [address, setAddress] = useState<Address | null>(null);
  const watch = useRef({ id: -1, timer: 0 });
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

  const stopWatch = () => {
    navigator.geolocation?.clearWatch(watch.current.id);
    window.clearTimeout(watch.current.timer);
    watch.current = { id: -1, timer: 0 };
  };
  // Phones answer from Wi-Fi first and GPS a few seconds later, so the watch
  // keeps the tightest fix until it is within 25 m or 20 seconds have passed.
  const locate = () => {
    if (!navigator.geolocation) {
      setGeo("failed");
      return;
    }
    stopWatch();
    setGeo("locating");
    const hadFix = fix != null;
    let best: Fix | null = null;
    watch.current.id = navigator.geolocation.watchPosition(
      ({ coords: c }) => {
        if (best && c.accuracy >= best.accuracy) return;
        best = { lat: c.latitude, lng: c.longitude, accuracy: c.accuracy };
        setFix(best);
        setGeo("found");
        if (best.accuracy <= 25) stopWatch();
        else if (!watch.current.timer) watch.current.timer = window.setTimeout(stopWatch, 20_000);
      },
      (err) => {
        stopWatch();
        if (err.code === err.PERMISSION_DENIED) setGeo("denied");
        else if (!best) setGeo(hadFix ? "found" : "failed");
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20_000 },
    );
  };

  useEffect(() => {
    locate();
    return stopWatch;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Nominatim allows one request a second, so a fix that tightens soon after
  // the last lookup waits out the rest of that second.
  const lastLookup = useRef(0);
  useEffect(() => {
    if (!fix) return;
    let cancelled = false;
    const coordsText = `${fix.lat.toFixed(5)}, ${fix.lng.toFixed(5)}`;
    const timer = window.setTimeout(async () => {
      lastLookup.current = Date.now();
      try {
        const r = await fetch(
          `https://nominatim.openstreetmap.org/reverse?lat=${fix.lat}&lon=${fix.lng}&format=json&zoom=18&accept-language=en`,
          { signal: AbortSignal.timeout(8000), headers: { Accept: "application/json" } },
        );
        if (!r.ok) throw new Error(`reverse geocode ${r.status}`);
        const a = (await r.json()).address ?? {};
        // OSM files Addis Ababa's sub cities under county.
        const district: string = (a.country_code === "et" ? a.county : a.city || a.town || a.village) ?? "";
        const spot: string = a.neighbourhood || a.suburb || a.quarter || a.road || district;
        if (cancelled) return;
        setAddress({
          spot: spot || coordsText,
          district,
          line: join(district, a.city || a.state, a.country),
        });
      } catch {
        if (!cancelled) setAddress({ spot: coordsText, district: "", line: "" });
      }
    }, Math.max(0, lastLookup.current + 1000 - Date.now()));
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [fix]);

  const live = fix && (geo === "found" || geo === "locating") ? fix : null;
  const finding = (geo === "locating" && !fix) || (live && !address);
  const rough = live != null && live.accuracy > 500;
  const savedHere = !live && place && place.area === area ? place : null;
  const locName = savedHere?.name ?? area;

  const geoNote =
    geo === "found" && live
      ? rough
        ? t(`Rough, within ${fmtM(live.accuracy)}`, `ግምታዊ፣ በ${fmtM(live.accuracy)} ውስጥ`)
        : t(`Within ${fmtM(live.accuracy)}`, `በ${fmtM(live.accuracy)} ውስጥ`)
      : geo === "denied"
        ? t("Location blocked", "አካባቢ ታግዷል")
        : geo === "failed"
          ? t("Could not find you", "አካባቢዎን ማግኘት አልተቻለም")
          : "";
  const geoTone = geo === "denied" || geo === "failed" ? "is-bad" : rough ? "is-warn" : geo === "idle" ? "is-muted" : "";

  // ---- the location sheet --------------------------------------------------
  const [locOpen, setLocOpen] = useState(false);
  const [locView, setLocView] = useState<"main" | "change" | "save">("main");
  const [locQuery, setLocQuery] = useState("");
  const [saveName, setSaveName] = useState("");
  const [saveTag, setSaveTag] = useState<PlaceTag>("home");
  const [shared, setShared] = useState(false);

  const mapQuery = live ? `${live.lat},${live.lng}` : `${area}, Addis Ababa, Ethiopia`;
  const mapZoom = !live ? 15 : live.accuracy <= 80 ? 17 : live.accuracy <= 400 ? 15 : 13;
  // The accuracy circle in CSS pixels. Web Mercator draws 156,543 m a pixel at
  // zoom 0 on the equator, halving with each zoom step.
  const accPx = live
    ? Math.max(16, (2 * live.accuracy * 2 ** mapZoom) / (156543.03 * Math.cos((live.lat * Math.PI) / 180)))
    : 0;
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
    stopWatch();
    setFix(null);
    setAddress(null);
    setArea(a);
    setGeo("idle");
    setLocView("main");
  };
  const savePlace = () => {
    const name = saveName.trim();
    if (!name) return;
    // With a fix, the place keeps the sub city the fix is in: OSM's name when
    // it matches a field's sub city, else the nearest sub city centre.
    const here =
      live &&
      (areas.find((a) => a.toLowerCase() === address?.district.toLowerCase()) ?? nearestSubCity(live));
    const saved = { name, tag: saveTag, area: here && areas.includes(here) ? here : area };
    setPlace(saved);
    setArea(saved.area);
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
    if (!live) return null;
    const best = fields
      .filter((f) => f.sub_city === a && f.latitude != null && f.longitude != null)
      .map((f) => kmTo(live, f.latitude!, f.longitude!))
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
      live && f.latitude != null && f.longitude != null
        ? kmTo(live, f.latitude, f.longitude)
        : null,
  }));
  const sorters: Record<SortKey, (a: (typeof withKm)[number], b: (typeof withKm)[number]) => number> = {
    // Without a fix, "nearest" keeps the picked sub city first.
    nearest: (a, b) =>
      live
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
    nearest: live ? t("closest first", "ቅርብ መጀመሪያ") : t(`${area} first`, `${area} መጀመሪያ`),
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
      title: m.title,
      field: m.fieldName,
      time: `${hm(m.start)} ${t("to", "እስከ")} ${hm(m.end)}`,
      dow: day(m.date, { month: "short" }),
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
  // The best scoring open group the player is not already part of.
  const pick = openGroups
    .filter((g) => g.field && g.slot && !takenIds.has(g.id))
    .filter((g) => g.slot!.date >= todayIso && g.current_players < g.max_players)
    .map((g) => ({ group: g, score: computeMatchScore(profile, g) }))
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
  const monthStart = `${todayIso.slice(0, 7)}-01`;
  const thisMonth = stats.history.filter((h) => h.status === "attended" && h.date >= monthStart).length;
  const latestApp = applications[0];
  const heldBookings = bookings.filter((b) => b.slot && b.slot.date >= todayIso);
  const nextHeld = heldBookings[0];
  const paidByGroup = new Map(bookings.map((b) => [b.group_id, b.payment_status]));
  const todayLabel = day(todayIso, { weekday: "long", month: "short", day: "numeric" });

  return (
    <PlayerShell
      profile={profile}
      duesOwed={stats.duesOwed}
      notifCount={stats.notifCount}
      title="Home"
      titleAm="መነሻ"
    >
      {/* ---- the top row: a greeting and the controls, two shapes ---- */}
      <div className="pk-pagehead pk-hm-head">
        <div className="min-w-0">
          <p className="pk-pagehead__eyebrow">
            {todayLabel} · {live && address?.district ? address.district : area}
          </p>
          <h2 lang="tr" className="pk-pagehead__title">
            {greetWord}, {firstName}!
          </h2>
        </div>
        <div className="pk-pagehead__actions">
            <div className="pk-geo">
              <button type="button" onClick={openLoc} className="pk-geo__btn">
                <span className={`pk-geo__icon ${finding ? "is-busy" : ""}`}>
                  {live ? (
                    <LocateFixed className="h-3.5 w-3.5" strokeWidth={2.5} />
                  ) : (
                    <MapPin className="h-3.5 w-3.5" strokeWidth={2.5} />
                  )}
                </span>
                <span className="pk-geo__name">
                  {finding
                    ? t("Finding you", "እያገኘንዎት ነው")
                    : live && address
                      ? join(address.spot, address.district)
                      : savedHere
                        ? `${savedHere.name}, ${area}`
                        : `${area}, ${t("Addis Ababa", "አዲስ አበባ")}`}
                </span>
                <ChevronDown className="h-3.5 w-3.5 opacity-60" />
              </button>
              {geoNote && <span className={`pk-geo__note ${geoTone}`}>{geoNote}</span>}
            </div>
          <ChromeBell />
          <ChromeMenu />
          <div className="pk-headstories">
            <StoryRail stories={stories} />
          </div>
        </div>
      </div>
      <div className="pk-hm-phonehead">
        <div className="pk-hm-phonehead__who">
          <ChromeMenu />
          <div className="min-w-0">
            <p className="pk-hm-phonehead__hi">{greetWord},</p>
            <p className="pk-hm-phonehead__name">{profile.full_name}</p>
          </div>
        </div>
        <div className="pk-hm-phonehead__end">
          <ChromeBell />
          <div className="pk-headstories">
            <StoryRail stories={stories} />
          </div>
        </div>
      </div>
      <div className="pk-hm-phonegeo">
            <div className="pk-geo">
              <button type="button" onClick={openLoc} className="pk-geo__btn">
                <span className={`pk-geo__icon ${finding ? "is-busy" : ""}`}>
                  {live ? (
                    <LocateFixed className="h-3.5 w-3.5" strokeWidth={2.5} />
                  ) : (
                    <MapPin className="h-3.5 w-3.5" strokeWidth={2.5} />
                  )}
                </span>
                <span className="pk-geo__name">
                  {finding
                    ? t("Finding you", "እያገኘንዎት ነው")
                    : live && address
                      ? join(address.spot, address.district)
                      : savedHere
                        ? `${savedHere.name}, ${area}`
                        : `${area}, ${t("Addis Ababa", "አዲስ አበባ")}`}
                </span>
                <ChevronDown className="h-3.5 w-3.5 opacity-60" />
              </button>
              {geoNote && <span className={`pk-geo__note ${geoTone}`}>{geoNote}</span>}
            </div>
      </div>

      {/* ---- the phone's three counters ---- */}
      <div className="pk-hm-tiles">
        <Link href="/dashboard/player/matches" className="pk-hm-tile">
          <span className="pk-hm-tile__icon">
            <Trophy className="h-4 w-4" />
          </span>
          <span>
            <span className="pk-hm-tile__label">{t("Matches", "ጨዋታዎች")}</span>
            <span className="pk-hm-tile__value">{stats.matchesPlayed}</span>
            <span className="pk-hm-tile__sub">{t(`${thisMonth} this month`, `${thisMonth} በዚህ ወር`)}</span>
          </span>
        </Link>
        <Link href="/dashboard/player/payments" className="pk-hm-tile">
          <span className="pk-hm-tile__icon">
            <Wallet className="h-4 w-4" />
          </span>
          <span>
            <span className="pk-hm-tile__label">{t("Dues", "ክፍያ")}</span>
            <span className="pk-hm-tile__value">{formatBirr(dueTotal)}</span>
            <span className="pk-hm-tile__sub">
              {dueTotal > 0
                ? t(`${stats.unpaidCount + unpaidBookings.length} unpaid`, `${stats.unpaidCount + unpaidBookings.length} ያልተከፈለ`)
                : t("nothing owed", "ምንም ዕዳ የለም")}
            </span>
          </span>
        </Link>
        <Link href="/profile" className="pk-hm-tile">
          <span className="pk-hm-tile__icon">
            <ShieldCheck className="h-4 w-4" />
          </span>
          <span>
            <span className="pk-hm-tile__label">{t("On time", "በሰዓቱ")}</span>
            <span className="pk-hm-tile__value">{stats.attendancePct}%</span>
            <span className="pk-hm-tile__sub">
              {t(`${stats.matchesPlayed} game${stats.matchesPlayed === 1 ? "" : "s"}`, `${stats.matchesPlayed} ጨዋታዎች`)}
            </span>
          </span>
        </Link>
      </div>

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
                  <ChevronDown className="h-3.5 w-3.5 opacity-60" />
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

            <div className="pk-sec__head">
              <h3 className="pk-sec__title">{t("Fields near you", "በአቅራቢያዎ ያሉ ሜዳዎች")}</h3>
              <span className="pk-sec__note">
                {t(`${near.length} field${near.length === 1 ? "" : "s"}`, `${near.length} ሜዳዎች`)} · {sortLabel[sortKey]}
              </span>
              <Link href="/fields" className="pk-sec__link">
                {t("See all", "ሁሉንም ይመልከቱ")} <span aria-hidden>→</span>
              </Link>
            </div>
            {near.length > 0 ? (
              <div ref={stripRef} className="pk-ftiles">
                {near.slice(0, 6).map(({ field, km }) => (
                  <Link key={field.id} href={`/fields/${field.id}`} className="pk-ftile">
                    {field.image_url && (
                      <span
                        role="img"
                        aria-label={field.name}
                        className="pk-ftile__img"
                        style={{ backgroundImage: `url(${field.image_url})` }}
                      />
                    )}
                    <span aria-hidden className="pk-ftile__scrim" />
                    <span className="pk-ftile__chip">
                      {km != null ? `${fmtKm(km)} · ${field.sub_city}` : field.sub_city}
                    </span>
                    <span className="pk-ftile__foot">
                      <span className="min-w-0">
                        <span className="pk-ftile__name">{field.name}</span>
                        <span className="pk-ftile__meta">
                          {formatBirr(field.price_per_hour)}
                          {t("/hr", "/ሰዓት")} ·{" "}
                          <b className={field.open_slots > 0 ? "" : "is-full"}>{slotsLabel(field.open_slots)}</b>
                        </span>
                      </span>
                      <span className="pk-ftile__go" aria-hidden>
                        <ArrowUpRight className="h-[18px] w-[18px]" />
                      </span>
                      <span className="pk-ftile__book">{t("Book", "ያስይዙ")}</span>
                    </span>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="pk-railempty">{t("No fields match these filters.", "እነዚህን ማጣሪያዎች የሚያሟላ ሜዳ የለም።")}</p>
            )}
          </section>

          {/* ---- picked for you beside payments ---- */}
          <div className="pk-midgrid">
            <section
              className="pk-card pk-photo pk-pick"
              style={pick?.group.field?.image_url ? ({ "--pk-photo": `url(${pick.group.field.image_url})` } as React.CSSProperties) : photo("picks")}
            >
              <div className="pk-pick__top">
                <h3 lang="tr" className="pk-card__anton">
                  {t("Picked for you", "ለእርስዎ የተመረጡ")}
                </h3>
                {pick && (
                  <span className="pk-pick__score">
                    {t(`${pick.score}% match`, `${pick.score}% ተዛማጅ`)}
                  </span>
                )}
              </div>
              {pick ? (
                <>
                  <div className="pk-pick__body">
                    <p className="pk-pick__title">{pick.group.title}</p>
                    <p className="pk-pick__meta">
                      {day(pick.group.slot!.date, { weekday: "short" })} · {hm(pick.group.slot!.start_time)}{" "}
                      {t("to", "እስከ")} {hm(pick.group.slot!.end_time)} · {pick.group.field!.name} ·{" "}
                      {formatBirr(pick.group.price_per_player)} {t("per player", "ለአንድ ተጫዋች")}
                    </p>
                    <p className="pk-pick__why">
                      {t(
                        "Based on your area, usual time, and reliability.",
                        "በአካባቢዎ፣ በተለመደ ሰዓትዎ እና በታማኝነትዎ መሰረት።",
                      )}{" "}
                      {t(
                        `${pick.group.current_players} of ${pick.group.max_players} already joined.`,
                        `${pick.group.current_players} ከ${pick.group.max_players} ተቀላቅለዋል።`,
                      )}
                    </p>
                  </div>
                  <div className="pk-pick__foot">
                    <span className="pk-stack" aria-hidden>
                      {pickNames.slice(0, 2).map((n, i) => (
                        <span key={i} className="pk-stack__i">
                          {initials(n)}
                        </span>
                      ))}
                      {pickExtra > 0 && <span className="pk-stack__i pk-stack__i--more">+{pickExtra}</span>}
                    </span>
                    <Link href={`/groups/${pick.group.id}`} className="pk-btn pk-btn--primary pk-btn--sm">
                      {t("View and apply", "ይመልከቱ እና ያመልክቱ")}
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                  <Link href={`/groups/${pick.group.id}`} className="pk-pick__go" aria-label={t("View and apply", "ይመልከቱ እና ያመልክቱ")}>
                    <ArrowUpRight className="h-5 w-5" />
                  </Link>
                </>
              ) : fieldRec ? (
                <>
                  <div className="pk-pick__body">
                    <p className="pk-pick__title">{fieldRec.name}</p>
                    <p className="pk-pick__meta">
                      {fieldRec.sub_city} ·{" "}
                      {t(
                        `${fieldRec.open_slots} slot${fieldRec.open_slots === 1 ? "" : "s"} open this week`,
                        `${fieldRec.open_slots} ክፍት ቦታ በዚህ ሳምንት`,
                      )}
                    </p>
                    <p className="pk-pick__why">
                      {t("No open group fits you yet, so here is a field with room.", "እስካሁን የሚስማማ ክፍት ቡድን የለም፣ ስለዚህ ክፍት ቦታ ያለው ሜዳ ይኸውና።")}
                    </p>
                  </div>
                  <div className="pk-pick__foot">
                    <span />
                    <Link href={`/fields/${fieldRec.id}`} className="pk-btn pk-btn--primary pk-btn--sm">
                      {t("Book", "ያስይዙ")}
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                  <Link href={`/fields/${fieldRec.id}`} className="pk-pick__go" aria-label={t("Book", "ያስይዙ")}>
                    <ArrowUpRight className="h-5 w-5" />
                  </Link>
                </>
              ) : (
                <p className="pk-pick__why">
                  {t("Nothing to pick right now. New groups open daily.", "አሁን የሚመረጥ የለም። አዲስ ቡድኖች በየቀኑ ይከፈታሉ።")}
                </p>
              )}
            </section>

            <section className="pk-card pk-photo pk-pay" style={photo("payments")}>
              <h3 lang="tr" className="pk-card__anton">
                {t("Payments", "ክፍያዎች")}
              </h3>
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
              <p className="pk-pay__label">{t("Recent transactions", "የቅርብ ግብይቶች")}</p>
              {transactions.length > 0 ? (
                transactions.map((tx) => (
                  <p key={tx.key} className="pk-pay__line">
                    {day(tx.date, { month: "short", day: "numeric" })} · {tx.title} · {formatBirr(tx.amount)} ·{" "}
                    <b className={`is-${tx.tone}`}>{tx.status}</b>
                  </p>
                ))
              ) : (
                <p className="pk-pay__line">{t("Nothing owed, nothing paid yet.", "ምንም ዕዳ የለም፣ እስካሁን ምንም አልተከፈለም።")}</p>
              )}
            </section>
          </div>
        </div>

        {/* ---- the rail ---- */}
        <aside className="pk-homerail">
          <section className="pk-card pk-photo pk-rcard" style={photo("applications")}>
            <h3 lang="tr" className="pk-card__anton">
              {t("My applications", "ማመልከቻዎቼ")}
            </h3>
            <p className="pk-rcard__text">
              {latestApp ? (
                <>
                  {latestApp.group?.title} · <b className={`is-${appTone[latestApp.status]}`}>{appLabel[latestApp.status]}</b>,{" "}
                  {appMeta(latestApp).toLowerCase()}.{" "}
                  {applications.length > 1 && (
                    <Link href="/applications">
                      {t(`All ${applications.length}`, `ሁሉም ${applications.length}`)}
                    </Link>
                  )}
                  {applications.length === 1 && <Link href="/groups">{t("Find a group", "ቡድን ያግኙ")}</Link>}
                </>
              ) : (
                <>
                  {t("No applications yet.", "እስካሁን ማመልከቻ የለም።")} <Link href="/groups">{t("Find a group", "ቡድን ያግኙ")}</Link>
                </>
              )}
            </p>
          </section>

          <section className="pk-card pk-photo pk-rcard pk-up" style={photo("upcoming")}>
            <div className="pk-up__head">
              <h3 lang="tr" className="pk-card__anton">
                {t("Upcoming", "መጪ")}
              </h3>
              <span className="pk-sec__note">{t("Matches, payments, reminders", "ጨዋታዎች፣ ክፍያዎች፣ ማስታወሻዎች")}</span>
            </div>
            {upShown.length > 0 ? (
              <div className="pk-up__rows">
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
                      <span className="pk-uprow__meta">
                        {[row.field, row.time, row.note].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                    {row.kind === "match" && paidByGroup.has(row.key.slice(2)) && (
                      <span className={`pk-pill pk-pill--${payTone[paidByGroup.get(row.key.slice(2))!]}`}>
                        {payLabel[paidByGroup.get(row.key.slice(2))!]}
                      </span>
                    )}
                    {row.kind === "match" && !paidByGroup.has(row.key.slice(2)) && (
                      <ChevronRight className="h-4 w-4 opacity-60" />
                    )}
                    {row.amount != null && <span className="pk-uprow__amount">{formatBirr(row.amount)}</span>}
                    {row.kind === "rate" && <span className="pk-uprow__rate">{t("Rate", "ይመዝኑ")}</span>}
                  </Link>
                ))}
              </div>
            ) : (
              <p className="pk-rcard__text">
                {t("Nothing on the board.", "ምንም የለም።")} <Link href="/groups">{t("Join a group", "ቡድን ይቀላቀሉ")}</Link>
              </p>
            )}
          </section>

          <section className="pk-card pk-photo pk-rcard" style={photo("bookings")}>
            <h3 lang="tr" className="pk-card__anton">
              {t("My bookings", "ማስያዣዎቼ")}
            </h3>
            <p className="pk-rcard__text">
              {nextHeld ? (
                <>
                  {t(
                    `${heldBookings.length} slot${heldBookings.length === 1 ? "" : "s"} held`,
                    `${heldBookings.length} ቦታ ተይዟል`,
                  )}{" "}
                  · {nextHeld.field?.name} · {day(nextHeld.slot!.date, { weekday: "short" })} {hm(nextHeld.slot!.start_time)}.{" "}
                  <Link href="/dashboard/player/matches">{t("See the calendar", "የቀን መቁጠሪያውን ይመልከቱ")}</Link>
                </>
              ) : (
                <>
                  {t("No bookings yet.", "እስካሁን ማስያዣ የለም።")} <Link href="/fields">{t("Browse fields", "ሜዳዎችን ይመልከቱ")}</Link>
                </>
              )}
            </p>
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
                      src={`https://maps.google.com/maps?q=${encodeURIComponent(mapQuery)}&z=${mapZoom}&output=embed`}
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                    />
                    {live && (
                      <span
                        aria-hidden
                        className="pk-loc__acc"
                        style={{ width: `${accPx.toFixed(0)}px`, height: `${accPx.toFixed(0)}px` }}
                      />
                    )}
                    <span aria-hidden className="pk-loc__pin">
                      <span>
                        <MapPin className="h-6 w-6" strokeWidth={2.5} />
                      </span>
                      <i />
                    </span>
                  </div>
                  <p className="pk-loc__name">
                    {finding ? t("Finding you", "እያገኘንዎት ነው") : live && address ? address.spot : locName}
                  </p>
                  {!finding && (live ? address?.line : city) && (
                    <p className="pk-loc__city">{live ? address?.line : city}</p>
                  )}
                  <div className={`pk-loc__fix ${geoTone}`}>
                    <span className={`pk-loc__fixicon ${geo === "locating" ? "is-busy" : ""}`}>
                      <LocateFixed className="h-4 w-4" />
                    </span>
                    <span className="pk-loc__fixtext">
                      {geo === "locating" ? (
                        <>
                          <b>{t("Finding your exact spot", "ትክክለኛ ቦታዎን እየፈለግን ነው")}</b>
                          <small>{t("Allow location if your browser asks.", "አሳሽዎ ከጠየቀ አካባቢን ይፍቀዱ።")}</small>
                        </>
                      ) : live ? (
                        <>
                          <b>
                            {rough
                              ? t(`Rough fix, within ${fmtM(live.accuracy)}`, `ግምታዊ፣ በ${fmtM(live.accuracy)} ውስጥ`)
                              : t(`Accurate to ${fmtM(live.accuracy)}`, `እስከ ${fmtM(live.accuracy)} ትክክለኛ`)}
                          </b>
                          <small>
                            {rough
                              ? t("Turn on GPS or Wi-Fi for a closer fix.", "ለቅርብ ውጤት GPS ወይም Wi-Fi ያብሩ።")
                              : t("Nearest fields are sorted from here.", "ቅርብ ሜዳዎች ከዚህ ተደርድረዋል።")}
                          </small>
                        </>
                      ) : geo === "denied" ? (
                        <>
                          <b>{t("Location is blocked", "አካባቢ ታግዷል")}</b>
                          <small>
                            {t(
                              "Allow it for this site in your browser settings, then try again.",
                              "በአሳሽዎ ቅንብሮች ለዚህ ጣቢያ ይፍቀዱ፣ ከዚያ እንደገና ይሞክሩ።",
                            )}
                          </small>
                        </>
                      ) : geo === "failed" ? (
                        <>
                          <b>{t("Could not find you", "አካባቢዎን ማግኘት አልተቻለም")}</b>
                          <small>
                            {t(
                              "Check that location is on for your device, then try again.",
                              "የመሣሪያዎ አካባቢ መብራቱን ያረጋግጡ፣ ከዚያ እንደገና ይሞክሩ።",
                            )}
                          </small>
                        </>
                      ) : (
                        <>
                          <b>{t(`Showing ${area}`, `${area} እየታየ ነው`)}</b>
                          <small>
                            {t(
                              "Not your position. Use your location for the nearest fields.",
                              "ይህ የእርስዎ ቦታ አይደለም። ለቅርብ ሜዳዎች አካባቢዎን ይጠቀሙ።",
                            )}
                          </small>
                        </>
                      )}
                    </span>
                    {geo !== "locating" && (
                      <button type="button" onClick={locate} className="pk-btn pk-btn--secondary pk-btn--sm">
                        {live
                          ? t("Locate again", "እንደገና ይፈልጉ")
                          : geo === "idle"
                            ? t("Use my location", "አካባቢዎን ይጠቀሙ")
                            : t("Try again", "እንደገና ይሞክሩ")}
                      </button>
                    )}
                  </div>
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
                    <b>{live && address ? address.spot : area}</b>
                    <small>{live && address ? address.line : city}</small>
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
