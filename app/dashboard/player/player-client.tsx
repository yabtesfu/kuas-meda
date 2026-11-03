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
  ArrowUpRight,
  Banknote,
  ChevronDown,
  ChevronRight,
  Search,
  SlidersHorizontal,
  Star,
  X,
} from "lucide-react";
import { ChromeBell, ChromeMenu, PlayerShell } from "@/components/player/player-shell";
import { fmtKm, kmTo, LocationPill, usePlayerLocation } from "@/components/player/player-location";
import { StoryRail } from "@/components/player/player-stories";
import { useLanguage } from "@/lib/i18n";
import { formatBirr, initials } from "@/lib/utils";
import { addDays, todayInAddis } from "@/lib/fields/availability";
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
};

export default function PlayerDashboard(props: HomeProps) {
  return (
    <PlayerShell
      profile={props.profile}
      duesOwed={props.stats.duesOwed}
      notifCount={props.stats.notifCount}
      friendRequests={props.stats.friendRequests}
      title="Home"
      titleAm="መነሻ"
    >
      <Home {...props} />
    </PlayerShell>
  );
}

/** The page itself, inside the shell so it can read the player's location. */
function Home({ profile, stats, stories, applications, bookings, fields, openGroups }: HomeProps) {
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
    nearest: point ? t("closest first", "ቅርብ መጀመሪያ") : t(`${area} first`, `${area} መጀመሪያ`),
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
      href: `/groups/${m.groupId}`,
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
      href: `/groups/${lastPlayed.groupId}?tab=matches`,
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
    pending: t("Pending", "በመጠበቅ ላይ"),
    accepted: t("Accepted", "ተቀባይነት አግኝቷል"),
    rejected: t("Rejected", "ውድቅ ሆኗል"),
    expired: t("Expired", "ጊዜው አልፎበታል"),
    withdrawn: t("Withdrawn", "ተመልሷል"),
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
  const latestApp = applications[0];
  const heldBookings = bookings.filter((b) => b.slot && b.slot.date >= todayIso);
  const nextHeld = heldBookings[0];
  const paidByGroup = new Map(bookings.map((b) => [b.group_id, b.payment_status]));
  const todayLabel = day(todayIso, { weekday: "long", month: "short", day: "numeric" });

  return (
    <>
      {/* ---- the top row: a greeting and the controls, two shapes ---- */}
      <div className="pk-pagehead pk-hm-head">
        <div className="min-w-0">
          <p className="pk-pagehead__eyebrow">
            {todayLabel}
            {area && ` · ${area}`}
          </p>
          <h2 lang="tr" className="pk-pagehead__title">
            {greetWord}, {firstName}!
          </h2>
        </div>
        <div className="pk-pagehead__actions">
            <LocationPill />
          <ChromeBell />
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
            <LocationPill note />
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

    </>
  );
}
