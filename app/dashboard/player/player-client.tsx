"use client";

// ---------------------------------------------------------------------------
// Player home, after the 2026-11-28 player experience reference.
//
// It answers four questions in order: where can I play, who can I play with,
// what am I doing next, and what needs me. The date, the area and the
// greeting sit over one search for fields and groups and three quick
// actions; beside them the next match, then four rows that open in place
// (applications, upcoming activity, bookings, payments). Below come the
// three nearest fields with their real availability, and the open groups
// picked for the player, each with the reasons it was picked.
//
// Every number is real. Distances appear once the browser knows where the
// player is; the match score uses only what is known (see lib/match-score).
// ---------------------------------------------------------------------------

import Link from "next/link";
import { useEffect, useId, useState, type CSSProperties, type ReactNode } from "react";
import {
  ArrowRight,
  Banknote,
  CalendarCheck,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  LayoutGrid,
  Loader2,
  MapPin,
  Plus,
  Search,
  Star,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { ChromeBell, PlayerShell } from "@/components/player/player-shell";
import { fmtKm, kmTo, LocationPill, usePlayerLocation } from "@/components/player/player-location";
import { DisplayTitle } from "@/components/display-title";
import { SKILL_LABEL } from "@/components/group-card";
import { searchGroups, type GroupHit } from "@/app/network/actions";
import { useLanguage } from "@/lib/i18n";
import { cn, formatBirr, resizedPhoto } from "@/lib/utils";
import { addDays, todayInAddis } from "@/lib/fields/availability";
import { computeMatchScore, partOfDay } from "@/lib/match-score";
import type { FieldWithWeek } from "@/lib/data/fields";
import type { PlayerStats } from "@/lib/data/player";
import type { ExploreGroup } from "@/lib/data/groups";
import type { ApplicationWithRelations, BookingWithRelations, PlayerPreferences, Profile } from "@/types/database";

type HomeProps = {
  profile: Profile;
  stats: PlayerStats;
  /** The player's saved football preferences, for the picks. */
  prefs: PlayerPreferences;
  applications: ApplicationWithRelations[];
  bookings: BookingWithRelations[];
  fields: FieldWithWeek[];
  openGroups: ExploreGroup[];
  /** The group the player is in, with its next match, or null. */
  myGroup: ExploreGroup | null;
};

/** Row kinds by hue, as RGB triples for --row-hue. */
const HUE = { green: "34, 197, 94", sky: "56, 189, 248", violet: "167, 139, 250", amber: "245, 158, 11" };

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
function Home({ profile, stats, prefs, applications, bookings, fields, openGroups, myGroup }: HomeProps) {
  const { t } = useLanguage();

  const firstName = profile.full_name.trim().split(/\s+/)[0];
  const hour = new Date().getHours();
  const greetWord = hour < 12 ? t("Good morning") : hour < 18 ? t("Good afternoon") : t("Good evening");

  const day = (iso: string, opts: Intl.DateTimeFormatOptions) =>
    new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { ...opts, timeZone: "UTC" });
  const hm = (time: string) => time.slice(0, 5);
  const todayIso = todayInAddis();
  const tomorrowIso = addDays(todayIso, 1);
  const todayLabel = day(todayIso, { weekday: "long", month: "short", day: "numeric" });

  // The time in Addis, set after hydration so the server and the browser
  // render the same slot counts first.
  const [nowHm, setNowHm] = useState("");
  useEffect(() => {
    setNowHm(
      new Date().toLocaleTimeString("en-GB", { timeZone: "Africa/Addis_Ababa", hour: "2-digit", minute: "2-digit", hour12: false }),
    );
  }, []);

  // ---- location ------------------------------------------------------------
  const loc = usePlayerLocation();
  const point = loc?.point ?? null;
  const areas = [...new Set(fields.map((f) => f.sub_city))];
  const area = loc?.area || (stats.location && areas.includes(stats.location) ? stats.location : "");
  const kmToField = (f: { latitude?: number | null; longitude?: number | null } | null | undefined) =>
    point && f?.latitude != null && f?.longitude != null ? kmTo(point, f.latitude, f.longitude) : null;

  // ---- fields near you, with what is open --------------------------------
  const availability = (f: FieldWithWeek): { text: string; tone: "ok" | "next" | "full" } => {
    if (f.status !== "available") return { text: t("Not taking bookings"), tone: "full" };
    const open = f.week_slots
      .filter(
        (s) =>
          s.status === "available" &&
          (s.date > todayIso || (s.date === todayIso && (!nowHm || hm(s.start_time) >= nowHm))),
      )
      .sort((a, b) => `${a.date}${a.start_time}`.localeCompare(`${b.date}${b.start_time}`));
    const today = open.filter((s) => s.date === todayIso).length;
    if (today > 0) return { text: t(`${today} slot${today === 1 ? "" : "s"} today`), tone: "ok" };
    const first = open[0];
    if (first) {
      const when = first.date === tomorrowIso ? t("tomorrow") : day(first.date, { weekday: "short" });
      return { text: t(`Next opening ${when} ${hm(first.start_time)}`), tone: "next" };
    }
    return { text: t("Fully booked"), tone: "full" };
  };
  const withKm = fields.map((field) => ({ field, km: kmToField(field) }));
  const near = [...withKm]
    .sort((a, b) =>
      point
        ? (a.km ?? Infinity) - (b.km ?? Infinity)
        : Number(b.field.sub_city === area) - Number(a.field.sub_city === area) || a.field.name.localeCompare(b.field.name),
    )
    .slice(0, 3);

  // ---- one search for fields and groups -----------------------------------
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [groupHits, setGroupHits] = useState<GroupHit[]>([]);
  const [searching, setSearching] = useState(false);
  const q = query.trim().toLowerCase();
  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) {
      setGroupHits([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    let stale = false;
    const id = window.setTimeout(async () => {
      const hits = await searchGroups(term);
      if (stale) return;
      setGroupHits(hits.slice(0, 4));
      setSearching(false);
    }, 250);
    return () => {
      stale = true;
      window.clearTimeout(id);
    };
  }, [query]);
  const fieldHits = q
    ? withKm.filter(({ field }) => `${field.name} ${field.sub_city} ${field.location_name}`.toLowerCase().includes(q)).slice(0, 4)
    : [];

  // ---- the next match -------------------------------------------------------
  const next = stats.upcoming[0];
  const nextField = next ? fields.find((f) => f.id === next.fieldId) : undefined;
  const nextPlayers = next && myGroup?.id === next.groupId ? `${myGroup.current_players} / ${myGroup.max_players}` : null;

  // ---- the four rows --------------------------------------------------------
  const pending = applications.filter((a) => a.status === "pending").length;
  const latestApp = applications[0];
  const appTone = { pending: "warn", accepted: "ok", rejected: "bad", expired: "muted", withdrawn: "muted" } as const;
  const appLabel = {
    pending: t("Pending"),
    accepted: t("Accepted"),
    rejected: t("Rejected"),
    expired: t("Expired"),
    withdrawn: t("Withdrawn"),
  };
  const appMeta = (ap: ApplicationWithRelations) => {
    if (ap.status === "accepted") return t("You are in");
    if (ap.status === "rejected") return t("Group filled up");
    if (ap.status === "expired") return t("The match was played without an answer");
    const days = Math.max(0, Math.round((Date.parse(todayIso) - Date.parse(ap.created_at.slice(0, 10))) / 86_400_000));
    return days === 0 ? t("Applied today") : t(`Applied ${days} day${days === 1 ? "" : "s"} ago`);
  };

  const lastPlayed = stats.history.find((h) => h.status === "attended");
  const upRows: { key: string; kind: "match" | "due" | "rate"; href: string; title: string; meta: string; amount?: number; dow: string; dayNum: string }[] = [];
  for (const m of stats.upcoming.slice(0, 3)) {
    upRows.push({
      key: `m-${m.id}`,
      kind: "match",
      href: `/groups/${m.groupId}`,
      title: m.title,
      meta: `${m.fieldName} · ${hm(m.start)} ${t("to")} ${hm(m.end)}`,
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
      meta: t("Monthly dues"),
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
      meta: `${lastPlayed.title} · ${day(lastPlayed.date, { month: "short", day: "numeric" })}`,
      dow: t("Now"),
      dayNum: "",
    });
  }
  const matchCount = upRows.filter((r) => r.kind === "match").length;

  const payTone = { paid: "ok", partially_paid: "warn", unpaid: "bad", refunded: "muted" } as const;
  const payLabel = { paid: t("Paid"), partially_paid: t("Partially paid"), unpaid: t("Unpaid"), refunded: t("Refunded") };
  const paidByGroup = new Map(bookings.map((b) => [b.group_id, b.payment_status]));
  const unpaidBookings = bookings.filter((b) => b.payment_status !== "paid" && b.slot);
  const dueTotal = stats.duesOwed + unpaidBookings.reduce((sum, b) => sum + Number(b.slot!.price), 0);
  const transactions = [
    ...stats.dues.map((d) => ({
      key: `d-${d.id}`,
      title: t(`${d.groupTitle} monthly dues`),
      date: d.date,
      amount: d.amount,
      tone: d.status === "paid" ? "ok" : d.status === "waived" ? "muted" : "bad",
      status: d.status === "paid" ? t("Paid") : d.status === "waived" ? t("Waived") : t("Unpaid"),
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
      })),
  ]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 2);
  const heldBookings = bookings.filter((b) => b.slot && b.slot.date >= todayIso);
  const nextHeld = heldBookings[0];

  // ---- picked for you ---------------------------------------------------------
  const takenIds = new Set([...stats.memberships.map((m) => m.groupId), ...applications.map((a) => a.group_id)]);
  const picks = openGroups
    .filter((g) => !takenIds.has(g.id) && g.current_players < g.max_players)
    .map((g) => {
      const km = kmToField(g.field);
      const startTime = g.next_match?.slot?.start_time ?? null;
      return { group: g, km, score: computeMatchScore(profile, g, { km, prefs, startTime, field: g.field }) };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
  const reasonsFor = (g: ExploreGroup, km: number | null) => {
    const out: string[] = [];
    const needs = g.positions_needed ?? {};
    const wants = (p?: string | null) => !!p && (needs[p as keyof typeof needs] ?? 0) > 0;
    if (wants(profile.preferred_position)) out.push(t(`Needs a ${profile.preferred_position}`));
    else if (wants(profile.secondary_position)) out.push(t(`Needs a ${profile.secondary_position}`));
    if (km != null) out.push(t(`${fmtKm(km)} away`));
    else if (g.field?.sub_city && prefs.sub_cities.includes(g.field.sub_city)) out.push(t(`In ${g.field.sub_city}, one of your areas`));
    const start = g.next_match?.slot?.start_time;
    if (start && prefs.play_times.includes(partOfDay(start))) out.push(t(`Fits your ${partOfDay(start)}s`));
    if (g.skill_level === "mixed") out.push(t("Every level welcome"));
    else if (g.skill_level === profile.skill_level) out.push(t(`${SKILL_LABEL[g.skill_level]}, your level`));
    const slot = g.next_match?.slot;
    if (slot && slot.date <= addDays(todayIso, 6)) out.push(t("Plays this week"));
    return out;
  };

  return (
    <div className="pk-hm2">
      <header className="pk-hm2__head">
        <div className="min-w-0">
          <p className="pk-hm2__eyebrow">
            {todayLabel}
            {area && ` · ${area}`}
          </p>
          <DisplayTitle text={`${greetWord}, ${firstName}!`} className="pk-hm2__title" />
        </div>
        <div className="pk-hm2__tools">
          <LocationPill className="pk-hm2__loc" />
          <ChromeBell />
          <Link href="/groups/create" className="pk-btn pk-btn--primary pk-hm2__create">
            <Plus className="h-4 w-4" aria-hidden />
            {t("Create group")}
          </Link>
        </div>
      </header>

      <div className="pk-hm2__lead">
      {/* ---- one search for fields and groups ---- */}
      <div className="pk-hm2__search">
        <label className="pk-hm2__searchbox">
          {searching ? <Loader2 className="h-[18px] w-[18px] animate-spin" aria-hidden /> : <Search className="h-[18px] w-[18px]" aria-hidden />}
          <span className="sr-only">{t("Search fields, groups or matches")}</span>
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSearchOpen(true);
            }}
            onFocus={() => setSearchOpen(true)}
            onBlur={() => window.setTimeout(() => setSearchOpen(false), 150)}
            onKeyDown={(e) => e.key === "Escape" && setQuery("")}
            placeholder={t("Search fields, groups or matches...")}
            autoComplete="off"
          />
          {query && (
            <button type="button" className="pk-hm2__clear" onClick={() => setQuery("")} aria-label={t("Clear")}>
              <X className="h-4 w-4" />
            </button>
          )}
        </label>
        {searchOpen && q.length >= 2 && (
          <div className="pk-hm2__drop">
            {fieldHits.length > 0 && <p className="pk-hm2__droplabel">{t("Fields")}</p>}
            {fieldHits.map(({ field, km }) => (
              <Link key={field.id} href={`/fields/${field.id}`} onMouseDown={(e) => e.preventDefault()} className="pk-hm2__hit">
                <span className="pk-hm2__hitthumb" style={field.image_url ? { backgroundImage: `url(${resizedPhoto(field.image_url, 256)})` } : undefined} />
                <span className="min-w-0 flex-1">
                  <b>{field.name}</b>
                  <small>
                    {field.sub_city}
                    {km != null && ` · ${fmtKm(km)}`} · {formatBirr(field.price_per_hour)}
                    {t("/hr")}
                  </small>
                </span>
              </Link>
            ))}
            {groupHits.length > 0 && <p className="pk-hm2__droplabel">{t("Groups")}</p>}
            {groupHits.map((g) => (
              <Link key={g.id} href={`/groups/${g.id}`} onMouseDown={(e) => e.preventDefault()} className="pk-hm2__hit">
                <span className="pk-hue pk-hm2__hiticon">
                  <Users className="h-4 w-4" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <b>{g.title}</b>
                  <small>
                    {[g.field?.name, g.field?.sub_city, t(`${g.current_players} of ${g.max_players} players`)].filter(Boolean).join(" · ")}
                  </small>
                </span>
              </Link>
            ))}
            {!searching && fieldHits.length === 0 && groupHits.length === 0 && (
              <p className="pk-hm2__none">
                {t("Nothing matches")} &ldquo;{query.trim()}&rdquo;
              </p>
            )}
          </div>
        )}
      </div>

      {/* ---- quick actions ---- */}
      <nav className="pk-hm2__quick" aria-label={t("Quick actions")}>
        <Link href="/fields" className="pk-hm2__action">
          <span className="pk-hue">
            <LayoutGrid className="h-5 w-5" aria-hidden />
          </span>
          <span>
            <b>{t("Find field")}</b>
            <small>{t("Book a football field")}</small>
          </span>
        </Link>
        <Link href="/groups" className="pk-hm2__action">
          <span className="pk-hue">
            <Users className="h-5 w-5" aria-hidden />
          </span>
          <span>
            <b>{t("Find group")}</b>
            <small>{t("Join an open game")}</small>
          </span>
        </Link>
        <Link href="/groups/create" className="pk-hm2__action">
          <span className="pk-hue">
            <Plus className="h-5 w-5" aria-hidden />
          </span>
          <span>
            <b>{t("Create group")}</b>
            <small>{t("Organize a match")}</small>
          </span>
        </Link>
      </nav>
      </div>

      {/* ---- the next match ---- */}
      {next ? (
        <Link
          href={`/groups/${next.groupId}`}
          className="pk-hm2__next"
          style={nextField?.image_url ? ({ "--img": `url(${resizedPhoto(nextField.image_url)})` } as CSSProperties) : undefined}
        >
          <span className="pk-hm2__nextlabel">{t("Your next match")}</span>
          <b className="pk-hm2__nexttitle">{next.title}</b>
          <span className="pk-hm2__nextline">
            <CalendarDays className="h-4 w-4" aria-hidden />
            {day(next.date, { weekday: "short", month: "short", day: "numeric" })} · {hm(next.start)}
          </span>
          <span className="pk-hm2__nextline">
            <MapPin className="h-4 w-4" aria-hidden />
            {next.fieldName}
          </span>
          {nextPlayers && (
            <span className="pk-hm2__nextline">
              <Users className="h-4 w-4" aria-hidden />
              {t(`${nextPlayers} players`)}
            </span>
          )}
          <span className="pk-hm2__nextgo" aria-hidden>
            <ArrowRight className="h-5 w-5" />
          </span>
        </Link>
      ) : (
        <section className="pk-hm2__next is-empty" aria-label={t("Your next match")}>
          <span className="pk-hm2__nextlabel">{t("Your next match")}</span>
          <b className="pk-hm2__nexttitle">{t("No match booked yet")}</b>
          <span className="pk-hm2__nextline">{t("Join an open group or book a field to get one on the board.")}</span>
          <Link href="/groups" className="pk-hm2__nextbtn">
            {t("Find a group")}
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </section>
      )}

      {/* ---- what needs the player ---- */}
      <div className="pk-hm2__rows">
        <BoardRow
          icon={<ClipboardList className="h-5 w-5" aria-hidden />}
          hue={HUE.violet}
          title={t("My applications")}
          pill={pending > 0 ? t(`${pending} pending`) : applications.length > 0 ? t(`${applications.length} total`) : t("None")}
          tone={pending > 0 ? "warn" : "muted"}
        >
          {latestApp ? (
            <p className="pk-hm2__line">
              {latestApp.group?.title} · <b className={`is-${appTone[latestApp.status]}`}>{appLabel[latestApp.status]}</b>, {appMeta(latestApp).toLowerCase()}
            </p>
          ) : (
            <p className="pk-hm2__line">{t("No applications yet.")}</p>
          )}
          <Link href={applications.length > 0 ? "/dashboard/player/matches?tab=applications" : "/groups"} className="pk-hm2__more">
            {applications.length > 0 ? t("See all applications") : t("Find a group")} <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </BoardRow>

        <BoardRow
          icon={<CalendarDays className="h-5 w-5" aria-hidden />}
          hue={HUE.sky}
          title={t("Upcoming activity")}
          pill={matchCount > 0 ? t(`${matchCount} match${matchCount === 1 ? "" : "es"}`) : upRows.length > 0 ? t(`${upRows.length} to do`) : t("All clear")}
          tone={upRows.length > 0 ? "warn" : "muted"}
        >
          {upRows.length > 0 ? (
            <div className="pk-hm2__uprows">
              {upRows.slice(0, 4).map((row) => (
                <Link key={row.key} href={row.href} className="pk-uprow">
                  <span className="pk-dblock">
                    <span>{row.dow}</span>
                    {row.dayNum ? <b>{row.dayNum}</b> : row.kind === "due" ? <Banknote className="h-5 w-5" /> : <Star className="h-5 w-5" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="pk-uprow__title">{row.title}</span>
                    <span className="pk-uprow__meta">{row.meta}</span>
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
          ) : (
            <p className="pk-hm2__line">{t("Nothing needs you right now.")}</p>
          )}
          <Link href="/dashboard/player/matches" className="pk-hm2__more">
            {t("Open your schedule")} <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </BoardRow>

        <BoardRow
          icon={<CalendarCheck className="h-5 w-5" aria-hidden />}
          hue={HUE.green}
          title={t("My bookings")}
          pill={heldBookings.length > 0 ? t(`${heldBookings.length} upcoming`) : t("None")}
          tone={heldBookings.length > 0 ? "ok" : "muted"}
        >
          {nextHeld ? (
            <p className="pk-hm2__line">
              {nextHeld.field?.name} · {day(nextHeld.slot!.date, { weekday: "short", month: "short", day: "numeric" })} {hm(nextHeld.slot!.start_time)}
            </p>
          ) : (
            <p className="pk-hm2__line">{t("No bookings yet")}</p>
          )}
          <Link href={nextHeld ? "/dashboard/player/matches" : "/fields"} className="pk-hm2__more">
            {nextHeld ? t("Open your schedule") : t("Browse fields")} <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </BoardRow>

        <BoardRow
          icon={<Wallet className="h-5 w-5" aria-hidden />}
          hue={HUE.amber}
          title={t("Payments")}
          pill={dueTotal > 0 ? t(`${formatBirr(dueTotal)} due`) : t("Nothing due")}
          tone={dueTotal > 0 ? "warn" : "ok"}
        >
          {transactions.length > 0 ? (
            transactions.map((tx) => (
              <div key={tx.key} className="pk-hm2__tx">
                <span className="min-w-0 flex-1">
                  <b>{tx.title}</b>
                  <small>
                    {day(tx.date, { month: "short", day: "numeric" })} · {formatBirr(tx.amount)}
                  </small>
                </span>
                <span className={`pk-pill pk-pill--${tx.tone}`}>{tx.status}</span>
              </div>
            ))
          ) : (
            <p className="pk-hm2__line">{t("Nothing owed, nothing paid yet.")}</p>
          )}
          <Link href="/dashboard/player/payments" className="pk-hm2__more">
            {dueTotal > 0 ? t("Pay now") : t("See payments")} <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </BoardRow>
      </div>

      {/* ---- fields near you ---- */}
      <section className="pk-hm2__fields" aria-labelledby="hm2-near">
        <div className="pk-hm2__sechead">
          <h2 id="hm2-near">{t("Fields near you")}</h2>
          <Link href="/fields" className="pk-hm2__seclink">
            {t("See all")} <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
        <div className="pk-hm2__cards">
          {near.map(({ field, km }) => {
            const open = availability(field);
            return (
              <Link
                key={field.id}
                href={`/fields/${field.id}`}
                className="pk-hm2__fcard"
                style={field.image_url ? ({ "--img": `url(${resizedPhoto(field.image_url)})` } as CSSProperties) : undefined}
              >
                <span aria-hidden className="pk-hm2__fscrim" />
                <span className="pk-hm2__fchip">{km != null ? `${fmtKm(km)} · ${field.sub_city}` : field.sub_city}</span>
                <span className="pk-hm2__ffoot">
                  <b>{field.name}</b>
                  <small>
                    {formatBirr(field.price_per_hour)}
                    {t("/hr")} · <span className={`is-${open.tone}`}>{open.text}</span>
                  </small>
                  <span className="pk-hm2__book">{t("Book")}</span>
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* ---- picked for you ---- */}
      <section className="pk-hm2__picks" aria-labelledby="hm2-picks">
        <div className="pk-hm2__sechead">
          <h2 id="hm2-picks">{t("Picked for you")}</h2>
          <Link href="/groups" className="pk-hm2__seclink">
            {t("All groups")} <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
        <p className="pk-hm2__why">
          {prefs.play_times.length || prefs.sub_cities.length || profile.preferred_position
            ? t("Scored on your level, reliability, position, play times and areas.")
            : t("Scored on your level and reliability. Add your positions and play times in Settings for better picks.")}
        </p>
        {picks.length > 0 ? (
          <div className="pk-hm2__picklist">
            {picks.map(({ group: g, km, score }) => {
              const slot = g.next_match?.slot;
              const spots = g.max_players - g.current_players;
              const reasons = reasonsFor(g, km);
              return (
                <Link key={g.id} href={`/groups/${g.id}`} className="pk-hm2__pick">
                  <span
                    className="pk-hm2__pickthumb"
                    style={g.field?.image_url ? { backgroundImage: `url(${resizedPhoto(g.field.image_url, 256)})` } : undefined}
                  />
                  <span className="pk-hm2__pickbody">
                    <b>{g.title}</b>
                    <small>
                      <CalendarDays className="h-3.5 w-3.5" aria-hidden />
                      {slot
                        ? `${day(slot.date, { weekday: "short", month: "short", day: "numeric" })} · ${hm(slot.start_time)}`
                        : t("No match booked yet")}
                    </small>
                    {g.field && (
                      <small>
                        <MapPin className="h-3.5 w-3.5" aria-hidden />
                        {g.field.name}
                        {g.field.field_type ? ` · ${g.field.field_type}` : ""}
                      </small>
                    )}
                    <span className="pk-hm2__tags">
                      <span>
                        <Users className="h-3.5 w-3.5" aria-hidden />
                        {g.current_players} / {g.max_players}
                      </span>
                      <span>{t(SKILL_LABEL[g.skill_level] ?? g.skill_level)}</span>
                      {Number(g.price_per_player) > 0 && <span>{t(`${formatBirr(Number(g.price_per_player))} / player`)}</span>}
                    </span>
                    {reasons.length > 0 && (
                      <span className="pk-hm2__reasons">
                        {reasons.map((r) => (
                          <span key={r}>{r}</span>
                        ))}
                      </span>
                    )}
                  </span>
                  <span className="pk-hm2__pickend">
                    <span className="pk-hm2__score">{t(`${score}% match`)}</span>
                    <small>{t(`${spots} spot${spots === 1 ? "" : "s"} left`)}</small>
                    <ChevronRight className="h-5 w-5" aria-hidden />
                  </span>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="pk-hm2__empty">
            <p>{t("No open group fits you right now. New groups open daily.")}</p>
            <Link href="/groups/create" className="pk-btn pk-btn--secondary pk-btn--sm">
              {t("Create a group")}
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}

/** A row of the right column that opens in place to show its details. */
function BoardRow({
  icon,
  hue,
  title,
  pill,
  tone,
  children,
}: {
  icon: ReactNode;
  hue: string;
  title: string;
  pill: string;
  tone: "ok" | "warn" | "bad" | "muted";
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className={cn("pk-hm2__row", open && "is-open")}>
      <button type="button" className="pk-hm2__rowbtn" aria-expanded={open} aria-controls={id} onClick={() => setOpen((v) => !v)}>
        <span className="pk-hue" style={{ "--row-hue": hue } as CSSProperties}>
          {icon}
        </span>
        <span className="pk-hm2__rowtitle">{title}</span>
        <span className={`pk-pill pk-pill--${tone}`}>{pill}</span>
        <ChevronDown className="pk-hm2__chev h-4 w-4" aria-hidden />
      </button>
      {open && (
        <div id={id} className="pk-hm2__panel">
          {children}
        </div>
      )}
    </div>
  );
}
