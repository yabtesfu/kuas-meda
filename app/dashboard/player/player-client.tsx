"use client";

// ---------------------------------------------------------------------------
// Player home, built from the "Kuas Meda Home" artboard.
//
// Reading down the main column: the Anton greeting with the location button,
// the day's controls and the story rings, five gradient counters, the quick
// actions, the fields near the player, then the season chart beside the
// upcoming activity list. The right rail carries the picks, the player's
// applications and their bookings; it goes full width under 1200px and the
// whole page flattens to a divided list on a phone.
//
// Every number is real. Distances appear only after the player shares their
// location; until then the nearby cards follow the picked sub city.
// ---------------------------------------------------------------------------

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Award,
  Banknote,
  CalendarDays,
  Coins,
  Compass,
  LocateFixed,
  RefreshCw,
  Sparkle,
  Star,
  Trophy,
  UserRoundPlus,
  Users,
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

  // ---- location and the nearby fields ------------------------------------
  const [geo, setGeo] = useState<GeoState>("idle");
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const areas = [...new Set(fields.map((f) => f.sub_city))].sort();
  const [area, setArea] = useState(() =>
    stats.location && areas.includes(stats.location) ? stats.location : areas[0] ?? "",
  );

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
  const near = located
    ? fields
        .map((f) => ({
          field: f,
          km: f.latitude != null && f.longitude != null ? kmTo(coords, f.latitude, f.longitude) : null,
        }))
        .sort((a, b) => (a.km ?? Infinity) - (b.km ?? Infinity))
        .slice(0, 3)
    : fields
        .filter((f) => f.sub_city === area)
        .slice(0, 3)
        .map((f) => ({ field: f, km: null }));

  const geoNote =
    geo === "locating"
      ? t("Finding you", "እያገኘንዎት ነው")
      : geo === "found"
        ? t("Location on, nearest fields first", "አካባቢ በርቷል፣ ቅርብ ሜዳዎች መጀመሪያ")
        : geo === "denied"
          ? t("Location blocked. Pick an area instead.", "አካባቢ ታግዷል። አካባቢ ይምረጡ።")
          : "";

  // ---- the five counters ---------------------------------------------------
  const todayIso = todayInAddis();
  const weekEnd = addDays(todayIso, 6);
  const upcomingWeek = stats.upcoming.filter((m) => m.date <= weekEnd);
  const playedSubCities = new Set(
    stats.history.filter((h) => h.status === "attended").map((h) => h.subCity),
  ).size;
  const noneYet = t("None yet", "ገና የለም");

  const counters: { tone: string; label: string; value: string; sub: string }[] = [
    {
      tone: "green",
      label: t("Matches played", "የተጫወቷቸው ጨዋታዎች"),
      value: String(stats.matchesPlayed),
      sub: stats.matchesPlayed > 0 ? t("This season", "በዚህ ወቅት") : noneYet,
    },
    {
      tone: "violet",
      label: t("Groups joined", "የተቀላቀሏቸው ቡድኖች"),
      value: String(stats.groupsJoined),
      sub:
        stats.groupsJoined > 0
          ? t(`${upcomingWeek.length} playing this week`, `${upcomingWeek.length} በዚህ ሳምንት ይጫወታሉ`)
          : noneYet,
    },
    {
      tone: "teal",
      label: t("Fields visited", "የጎበኟቸው ሜዳዎች"),
      value: String(stats.fieldsVisited),
      sub:
        stats.fieldsVisited > 0
          ? t(
              `Across ${playedSubCities} sub ${playedSubCities === 1 ? "city" : "cities"}`,
              `በ${playedSubCities} ክፍለ ከተማ`,
            )
          : noneYet,
    },
    {
      tone: "amber",
      label: t("Dues owed", "ያለብዎት ክፍያ"),
      value: formatBirr(stats.duesOwed),
      sub:
        stats.unpaidCount > 0
          ? t(`${stats.unpaidCount} unpaid`, `${stats.unpaidCount} አልተከፈለም`)
          : t("All settled", "ሁሉም ተከፍሏል"),
    },
    {
      tone: "blue",
      label: t("Upcoming matches", "መጪ ጨዋታዎች"),
      value: String(stats.upcoming.length),
      sub:
        stats.upcoming.length > 0
          ? t(`${upcomingWeek.length} this week`, `${upcomingWeek.length} በዚህ ሳምንት`)
          : noneYet,
    },
  ];

  // ---- quick actions -------------------------------------------------------
  const lastPlayed = stats.history.find((h) => h.status === "attended");
  const actions = [
    { href: "/fields", label: t("Find a field", "ሜዳ ያግኙ"), Icon: Compass, tone: "green" },
    { href: "/groups", label: t("Join a group", "ቡድን ይቀላቀሉ"), Icon: UserRoundPlus, tone: "teal" },
    { href: "/groups/create", label: t("Create a group", "ቡድን ይፍጠሩ"), Icon: Sparkle, tone: "violet" },
    { href: "/dashboard/player/payments", label: t("Pay dues", "ክፍያ ይክፈሉ"), Icon: Coins, tone: "blue" },
    {
      href: lastPlayed ? `/groups/${lastPlayed.id}` : "/dashboard/player/matches",
      label: t("Rate team mates", "ጓደኞችዎን ይመዝኑ"),
      Icon: Award,
      tone: "amber",
    },
  ];

  // ---- upcoming activity ---------------------------------------------------
  const upRows: {
    key: string;
    kind: "match" | "due" | "rate";
    href: string;
    title: string;
    meta: string;
    when: string;
  }[] = [];
  for (const m of stats.upcoming.slice(0, 3)) {
    upRows.push({
      key: `m-${m.id}`,
      kind: "match",
      href: `/groups/${m.id}`,
      title: t(`Match with ${m.title}`, `ከ${m.title} ጋር ጨዋታ`),
      meta: `${m.fieldName} · ${hm(m.start)} ${t("to", "እስከ")} ${hm(m.end)}`,
      when: day(m.date, { weekday: "short" }),
    });
  }
  for (const d of stats.dues.filter((x) => x.status === "unpaid").slice(0, 2)) {
    upRows.push({
      key: `d-${d.id}`,
      kind: "due",
      href: "/dashboard/player/payments",
      title: t(`Monthly dues for ${d.groupTitle}`, `የ${d.groupTitle} ወርሃዊ ክፍያ`),
      meta: t(`${formatBirr(d.amount)} due`, `${formatBirr(d.amount)} ይከፈላል`),
      when: t("Now", "አሁን"),
    });
  }
  if (lastPlayed && lastPlayed.date >= addDays(todayIso, -14)) {
    upRows.push({
      key: "rate",
      kind: "rate",
      href: `/groups/${lastPlayed.id}`,
      title: t("Rate your last team mates", "የመጨረሻ ጓደኞችዎን ይመዝኑ"),
      meta: `${lastPlayed.title} · ${day(lastPlayed.date, { month: "short", day: "numeric" })}`,
      when: t("Now", "አሁን"),
    });
  }
  const upShown = upRows.slice(0, 4);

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

  const pills = {
    ok: "pk-pill pk-pill--ok",
    warn: "pk-pill pk-pill--warn",
    bad: "pk-pill pk-pill--bad",
  };
  const appPill = { pending: pills.warn, accepted: pills.ok, rejected: pills.bad };
  const appLabel = {
    pending: t("Pending", "በመጠበቅ ላይ"),
    accepted: t("Accepted", "ተቀባይነት አግኝቷል"),
    rejected: t("Rejected", "ውድቅ ሆኗል"),
  };
  const payPill = { paid: pills.ok, partially_paid: pills.warn, unpaid: pills.bad };
  const payLabel = {
    paid: t("Paid", "ተከፍሏል"),
    partially_paid: t("Partially paid", "በከፊል ተከፍሏል"),
    unpaid: t("Unpaid", "አልተከፈለም"),
  };

  return (
    <PlayerShell
      profile={profile}
      duesOwed={stats.duesOwed}
      notifCount={stats.notifCount}
      title="Home"
      titleAm="መነሻ"
      wide
    >
      <PlayerPageHead
        title={`${greetWord}, ${firstName}!`}
        actions={
          <>
            <div className="pk-geo">
              <button type="button" onClick={locate} className="pk-geo__btn">
                <LocateFixed className="h-3.5 w-3.5" strokeWidth={2.5} />
                {geo === "locating"
                  ? t("Finding you", "እያገኘንዎት ነው")
                  : t("Use my location", "አካባቢዬን ተጠቀም")}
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
          {/* ---- five counters ---- */}
          <div className="pk-stats">
            {counters.map((c) => (
              <div key={c.tone} className={`pk-stat pk-stat--${c.tone}`}>
                <p className="pk-stat__label">{c.label}</p>
                <p className="pk-stat__value">{c.value}</p>
                <p className="pk-stat__sub">{c.sub}</p>
              </div>
            ))}
          </div>

          {/* ---- quick actions ---- */}
          <div className="pk-acts">
            {actions.map(({ href, label, Icon, tone }) => (
              <Link key={label} href={href} className="pk-act">
                <span className={`pk-act__chip pk-act__chip--${tone}`}>
                  <Icon className="h-4 w-4" />
                </span>
                {label}
              </Link>
            ))}
          </div>

          {/* ---- fields near you ---- */}
          <section className="pk-near">
            <div className="pk-near__head">
              <h3 className="pk-hometitle">{t("Fields near you", "በአቅራቢያዎ ያሉ ሜዳዎች")}</h3>
              <div className="pk-near__chips">
                {areas.map((a) => (
                  <button
                    key={a}
                    type="button"
                    onClick={() => {
                      setArea(a);
                      setGeo("idle");
                    }}
                    className={`pk-areachip ${a === area && !located ? "is-on" : ""}`}
                  >
                    {a}
                  </button>
                ))}
              </div>
            </div>
            {near.length > 0 ? (
              <div className="pk-near__grid">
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
                    <span className="pk-nearcard__badge">
                      {km != null ? `${km >= 10 ? km.toFixed(0) : km.toFixed(1)} km` : field.sub_city}
                    </span>
                    <span className="pk-nearcard__foot">
                      <span className="min-w-0">
                        <span className="pk-nearcard__name">{field.name}</span>
                        <span className="pk-nearcard__meta">
                          {formatBirr(field.price_per_hour)}
                          {t("/hr", "/ሰዓት")} ·{" "}
                          <b>
                            {field.open_slots > 0
                              ? t(
                                  `${field.open_slots} slot${field.open_slots === 1 ? "" : "s"} open`,
                                  `${field.open_slots} ክፍት ቦታ`,
                                )
                              : t("No open slots", "ክፍት ቦታ የለም")}
                          </b>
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
              <p className="pk-railempty">{t("No fields listed here yet.", "እዚህ እስካሁን ሜዳ አልተዘረዘረም።")}</p>
            )}
          </section>

          {/* ---- season chart + upcoming activity ---- */}
          <div className="pk-chartrow pk-chartrow--home">
            <SeasonChart matches={stats.seasonMatches} spend={stats.seasonSpend} />

            <section className="pk-card pk-up">
              <div className="pk-up__head">
                <h3 className="pk-hometitle">{t("Upcoming activity", "መጪ እንቅስቃሴ")}</h3>
                <span className="pk-up__count">{upShown.length}</span>
              </div>
              {upShown.length > 0 ? (
                <div className="pk-up__list">
                  {upShown.map((row) => (
                    <Link key={row.key} href={row.href} className="pk-uprow">
                      <span className={`pk-uprow__icon pk-uprow__icon--${row.kind}`}>
                        {row.kind === "match" ? (
                          <Trophy className="h-[15px] w-[15px]" />
                        ) : row.kind === "due" ? (
                          <Banknote className="h-[15px] w-[15px]" />
                        ) : (
                          <Star className="h-[15px] w-[15px]" />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="pk-uprow__title">{row.title}</span>
                        <span className="pk-uprow__meta">{row.meta}</span>
                      </span>
                      <span className="pk-uprow__when">{row.when}</span>
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="pk-railempty">
                  {t(
                    "Nothing on the board. Join a group to line up a match.",
                    "ምንም የለም። ጨዋታ ለማግኘት ቡድን ይቀላቀሉ።",
                  )}
                </p>
              )}
              <Link href="/dashboard/player/matches" className="pk-up__more">
                {t("See full calendar", "ሙሉ የቀን መቁጠሪያ ይመልከቱ")}
              </Link>
            </section>
          </div>
        </div>

        {/* ---- the rail ---- */}
        <aside className="pk-homerail">
          <section className="pk-card pk-railsec">
            <h3 className="pk-hometitle">{t("Picked for you", "ለእርስዎ የተመረጡ")}</h3>
            <p className="pk-railsub">
              {t(
                "Open groups and fields, picked from your area and record.",
                "ከአካባቢዎ እና ከመዝገብዎ የተመረጡ ክፍት ቡድኖች እና ሜዳዎች።",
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

          <section className="pk-card pk-railsec">
            <div className="pk-railsec__head">
              <h3 className="pk-hometitle">{t("My applications", "ማመልከቻዎቼ")}</h3>
              <Link href="/applications" className="pk-railsec__link">
                {t("See all", "ሁሉንም ይመልከቱ")}
              </Link>
            </div>
            {applications.length > 0 ? (
              applications.slice(0, 3).map((ap) => (
                <div key={ap.id} className="pk-railrow">
                  <span className={`pk-railrow__chip pk-railrow__chip--${ap.status}`}>
                    <Users className="h-[17px] w-[17px]" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="pk-railrow__title">{ap.group?.title}</span>
                    <span className="pk-railrow__meta">
                      {ap.group?.field?.name} ·{" "}
                      {day(ap.created_at.slice(0, 10), { month: "short", day: "numeric" })}
                    </span>
                  </span>
                  <span className={appPill[ap.status]}>{appLabel[ap.status]}</span>
                </div>
              ))
            ) : (
              <p className="pk-railempty">
                {t("No applications yet.", "እስካሁን ማመልከቻ የለም።")}{" "}
                <Link href="/groups">{t("Find a group", "ቡድን ያግኙ")}</Link>
              </p>
            )}
          </section>

          <section className="pk-card pk-railsec">
            <div className="pk-railsec__head">
              <h3 className="pk-hometitle">{t("My bookings", "ማስያዣዎቼ")}</h3>
              <Link href="/dashboard/player/matches" className="pk-railsec__link">
                {t("See all", "ሁሉንም ይመልከቱ")}
              </Link>
            </div>
            {bookings.length > 0 ? (
              bookings.slice(0, 3).map((bk) => (
                <div key={bk.id} className="pk-railrow">
                  {bk.field?.image_url ? (
                    <span
                      role="img"
                      aria-label={bk.field.name}
                      className="pk-railrow__img"
                      style={{ backgroundImage: `url(${bk.field.image_url})` }}
                    />
                  ) : (
                    <span className="pk-railrow__chip">
                      <CalendarDays className="h-[17px] w-[17px]" />
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="pk-railrow__title">{bk.field?.name}</span>
                    <span className="pk-railrow__meta">
                      {bk.slot
                        ? `${day(bk.slot.date, { month: "short", day: "numeric" })} · ${hm(bk.slot.start_time)} ${t("to", "እስከ")} ${hm(bk.slot.end_time)}`
                        : ""}
                    </span>
                  </span>
                  <span className={payPill[bk.payment_status]}>{payLabel[bk.payment_status]}</span>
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
    <section className="pk-card pk-season">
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
          stroke="var(--pk-card)"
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
