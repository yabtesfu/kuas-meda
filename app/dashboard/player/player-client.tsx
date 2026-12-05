"use client";

import { FriendsLink } from "@/components/player/friends-panel";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  Award,
  Banknote,
  CalendarCheck,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  MapPin,
  Search,
  UserPlus,
  Users,
  UsersRound,
  X,
  type LucideIcon,
} from "lucide-react";
import { ChromeBell, PlayerShell } from "@/components/player/player-shell";
import { fmtKm, kmTo, LocationPill, usePlayerLocation } from "@/components/player/player-location";
import { activityDate, activityText } from "@/components/player/activity-list";
import { DisplayTitle } from "@/components/display-title";
import { FieldArt } from "@/components/player/field-art";
import { searchGroups, type GroupHit } from "@/app/network/actions";
import { searchPlayers } from "@/app/messages/actions";
import { useLanguage } from "@/lib/i18n";
import { cn, initials } from "@/lib/utils";
import { todayInAddis } from "@/lib/fields/availability";
import type { ActivityFeed, ActivityItem } from "@/lib/data/activity";
import type { FieldWithWeek } from "@/lib/data/fields";
import type { PlayerStats } from "@/lib/data/player";
import type { ExploreGroup } from "@/lib/data/groups";
import type { FriendRows, PlayerSearchHit } from "@/lib/data/messages";
import type { PlayerPreferences, Profile } from "@/types/database";
import { fieldPlace, placeText } from "@/lib/locations";

type HomeProps = {
  profile: Profile;
  stats: PlayerStats;
  prefs: PlayerPreferences;
  fields: FieldWithWeek[];
  /** The group the player is in, with its next match, or null. */
  myGroup: ExploreGroup | null;
  friends: FriendRows;
  /** When each friend last wrote in a direct chat, by player id. */
  lastWord: Record<string, string>;
  activity: ActivityFeed;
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

const money = (n: number) => Number(n).toLocaleString("en-US");
const hm = (time: string) => time.slice(0, 5);
const dayLabel = (ymd: string, opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en", { ...opts, timeZone: "UTC" }).format(new Date(`${ymd}T12:00:00Z`));

/** The landing hero's photo set, public/img/hero/layered/, in the landing's order. */
const HERO_PHOTOS = ["team1", "couch", "team2", "tegbared", "running", "white", "day-throw"];

const LX = ["20%", "60%", "85%", "35%", "70%", "45%"];

const ACTIVITY_ICON: Record<ActivityItem["icon"], LucideIcon> = {
  calendar: CalendarDays,
  award: Award,
  money: Banknote,
  people: Users,
  group: UsersRound,
  check: Check,
};

function Home({ profile, stats, prefs, fields, myGroup, friends, lastWord, activity }: HomeProps) {
  const { t } = useLanguage();
  const todayIso = todayInAddis();

  // ---- distance and availability ------------------------------------------
  const loc = usePlayerLocation();
  const point = loc?.point ?? null;
  const kmToField = (f: { latitude?: number | null; longitude?: number | null } | null | undefined) =>
    point && f?.latitude != null && f?.longitude != null ? kmTo(point, f.latitude, f.longitude) : null;
  const [nowHm, setNowHm] = useState("");
  useEffect(() => {
    setNowHm(new Date().toLocaleTimeString("en-GB", { timeZone: "Africa/Addis_Ababa", hour: "2-digit", minute: "2-digit", hour12: false }));
  }, []);
  const openSlots = (f: FieldWithWeek) =>
    f.status !== "available"
      ? []
      : f.week_slots.filter((s) => s.status === "available" && (s.date > todayIso || (s.date === todayIso && (!nowHm || hm(s.start_time) >= nowHm))));
  const availText = (f: FieldWithWeek) => {
    const open = openSlots(f);
    const today = open.filter((s) => s.date === todayIso).length;
    if (today > 0) return t(`${today} open slot${today === 1 ? "" : "s"} today`);
    return open.length ? t("fully booked today") : t("fully booked this week");
  };

  // Without a location the row's corner shows what is open today instead of a distance.
  const openTodayLabel = (f: FieldWithWeek) => {
    const n = openSlots(f).filter((s) => s.date === todayIso).length;
    return n ? t(`${n} open today`) : t("Full today");
  };
  const area = loc?.area || stats.location || "";
  const withKm = fields.map((field) => ({ field, km: kmToField(field) }));
  const near = [...withKm]
    .sort((a, b) =>
      point
        ? (a.km ?? Infinity) - (b.km ?? Infinity)
        : Number(b.field.sub_city === area) - Number(a.field.sub_city === area) || a.field.name.localeCompare(b.field.name),
    )
    .slice(0, 6);

  // Recommended: the player's areas and size first, then what has open hours, then distance.
  const recScore = ({ field, km }: { field: FieldWithWeek; km: number | null }) =>
    (prefs.sub_cities.includes(field.sub_city) || field.sub_city === area ? 4 : 0) +
    (prefs.field_size && field.field_type === prefs.field_size ? 3 : 0) +
    (openSlots(field).length ? 2 : 0) +
    (km != null ? Math.max(0, 3 - km / 2) : 0);
  const recommended = [...withKm].sort((a, b) => recScore(b) - recScore(a) || a.field.name.localeCompare(b.field.name)).slice(0, 8);
  const where = (field: FieldWithWeek, km: number | null) => (km != null ? `${fieldPlace(field)}, ${fmtKm(km)}` : fieldPlace(field));

  // ---- the hero's three slides, each from real rows ------------------------
  const top = near[0];
  const next = myGroup?.next_match?.slot;
  const slides = [
    {
      title: "Your next game starts right here",
      body: t("Find a pitch, join a group, play on time. Booked fairly across Addis Ababa."),
      cta: t("Browse fields"),
      ctaHref: "/fields",
      icon: CalendarCheck,
      alt: t("Find an open group"),
      altHref: "/groups",
      at: "78% -20%",
    },
    top && {
      title: top.field.name,
      body:
        top.km != null
          ? t(`Closest to you, ${fmtKm(top.km)} away in ${fieldPlace(top.field)}. ${top.field.field_type}, ${money(top.field.price_per_hour)} Br/hr, ${availText(top.field)}.`)
          : t(`In ${fieldPlace(top.field)}. ${top.field.field_type}, ${money(top.field.price_per_hour)} Br/hr, ${availText(top.field)}.`),
      cta: t("See open slots"),
      ctaHref: `/fields/${top.field.id}`,
      icon: MapPin,
      alt: t("All fields near you"),
      altHref: "/fields#fields",
      at: "55% -30%",
    },
    myGroup
      ? {
          title: myGroup.title,
          body: next
            ? t(
                `Next match ${dayLabel(next.date, { weekday: "short", month: "short", day: "numeric" })} at ${hm(next.start_time)}. ${myGroup.current_players} of ${myGroup.max_players} players are in.`,
              )
            : t(`Your group has ${myGroup.current_players} of ${myGroup.max_players} players and no match booked yet. Invite friends, then book a field together.`),
          cta: next ? t("See the match") : t("Book for the group"),
          ctaHref: "/fields?view=matches#matches",
          icon: Users,
          alt: t("Open group"),
          altHref: `/groups/${myGroup.id}`,
          at: "90% -10%",
        }
      : {
          title: "Find your group",
          body: t("Groups near you need players. Apply to one, or start your own and book together."),
          cta: t("Find an open group"),
          ctaHref: "/groups",
          icon: Users,
          alt: t("Create a group"),
          altHref: "/groups/create",
          at: "90% -10%",
        },
  ].filter((s): s is NonNullable<typeof s> => !!s);
  const [slide, setSlide] = useState(0);
  // The landing's seven hero photos turn behind the slides on their own clock; a slide change moves them on too.
  const [photo, setPhoto] = useState(0);
  const heroRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let seen = true;
    const io = new IntersectionObserver(([e]) => (seen = e.isIntersecting));
    if (heroRef.current) io.observe(heroRef.current);
    const id = window.setInterval(() => {
      if (seen && !document.hidden) setPhoto((p) => (p + 1) % HERO_PHOTOS.length);
    }, 7000);
    return () => {
      window.clearInterval(id);
      io.disconnect();
    };
  }, []);
  const cur = slides[slide % slides.length];
  const go = (n: number) => {
    setSlide((n + slides.length) % slides.length);
    setPhoto((p) => (p + 1) % HERO_PHOTOS.length);
  };
  const SlideIcon = cur.icon;

  // ---- one search for fields, groups and players ---------------------------
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [groupHits, setGroupHits] = useState<GroupHit[]>([]);
  const [playerHits, setPlayerHits] = useState<PlayerSearchHit[]>([]);
  const [searching, setSearching] = useState(false);
  const q = query.trim().toLowerCase();
  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) {
      setGroupHits([]);
      setPlayerHits([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    let stale = false;
    const id = window.setTimeout(async () => {
      const [groups, players] = await Promise.all([searchGroups(term), searchPlayers(term).catch(() => ({ hits: [] as PlayerSearchHit[] }))]);
      if (stale) return;
      setGroupHits(groups.slice(0, 3));
      setPlayerHits(players.hits.slice(0, 3));
      setSearching(false);
    }, 250);
    return () => {
      stale = true;
      window.clearTimeout(id);
    };
  }, [query]);
  const fieldHits = q
    ? withKm.filter(({ field }) => `${field.name} ${placeText(field)} ${field.location_name}`.toLowerCase().includes(q)).slice(0, 4)
    : [];
  const noHits = !searching && fieldHits.length + groupHits.length + playerHits.length === 0;

  // ---- the side column ------------------------------------------------------
  const friendRows = friends.friends.slice(0, 4);
  const sent = friends.outgoing.slice(0, 4);
  const acts = activity.items.slice(0, 5);
  const kindLabel = (a: ActivityItem) => {
    if (a.kind === "award") return t("Award unlocked");
    if (a.kind === "money") return t("Dues paid");
    if (a.id === "joined") return t("Joined");
    if (a.kind === "people") return t("Friends");
    return t("Your group");
  };
  const actLines = (a: ActivityItem): { title: string; meta: string } => {
    const when = a.at ? activityDate(a.at) : "";
    if (a.kind === "award") return { title: a.who, meta: t(a.text.replace(/^unlocked\. /, "").replace(/\.$/, "")) };
    if (a.kind === "money") return { title: `${a.who} ${t("monthly dues")}`, meta: [a.amount != null ? `${money(a.amount)} Br` : "", when].filter(Boolean).join(", ") };
    if (a.id === "joined") return { title: t("Welcome to Kuas Meda"), meta: when };
    if (a.notification) return { title: a.who, meta: `${activityText(a, t).replace(/\.$/, "")}, ${when}` };
    return { title: a.who, meta: t("No match booked this week") };
  };

  return (
    <div className="pk-hm3">
      <div className="pk-hm3__center">
        <div className="pk-hm3__top">
          <div className="pk-hm3__search">
            <label className="pk-hm3__searchbox">
              {searching ? <Loader2 className="h-[18px] w-[18px] animate-spin" aria-hidden /> : <Search className="h-[18px] w-[18px]" aria-hidden />}
              <span className="sr-only">{t("Search")}</span>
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
                placeholder={t("Search fields, groups and players")}
                autoComplete="off"
              />
              {query && (
                <button type="button" className="pk-hm3__clear" onClick={() => setQuery("")} aria-label={t("Clear the search")}>
                  <X className="h-4 w-4" aria-hidden />
                </button>
              )}
            </label>
            {searchOpen && q.length >= 2 && (
              <div className="pk-hm3__drop">
                {fieldHits.length > 0 && <p className="pk-hm3__droplabel">{t("Fields")}</p>}
                {fieldHits.map(({ field, km }) => (
                  <Link key={field.id} href={`/fields/${field.id}`} onMouseDown={(e) => e.preventDefault()} className="pk-hm3__hit">
                    <FieldArt field={field} width={256} className="pk-hm3__hitthumb" />
                    <span className="min-w-0 flex-1">
                      <b>{field.name}</b>
                      <small>
                        {where(field, km)} · {money(field.price_per_hour)} Br/hr
                      </small>
                    </span>
                  </Link>
                ))}
                {groupHits.length > 0 && <p className="pk-hm3__droplabel">{t("Groups")}</p>}
                {groupHits.map((g) => (
                  <Link key={g.id} href={`/groups/${g.id}`} onMouseDown={(e) => e.preventDefault()} className="pk-hm3__hit">
                    <span className="pk-hm3__hitchip" aria-hidden>
                      <Users className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <b>{g.title}</b>
                      <small>
                        {g.field?.sub_city ? `${fieldPlace({ ...g.field, sub_city: g.field.sub_city })} · ` : ""}
                        {g.current_players} / {g.max_players} {t("players")}
                      </small>
                    </span>
                  </Link>
                ))}
                {playerHits.length > 0 && <p className="pk-hm3__droplabel">{t("Players")}</p>}
                {playerHits.map((p) => (
                  <Link key={p.id} href={`/players/${p.username ?? p.id}`} onMouseDown={(e) => e.preventDefault()} className="pk-hm3__hit">
                    <span className="pk-hm3__hitchip is-person" aria-hidden>
                      {p.avatar_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={p.avatar_url} alt="" />
                      ) : (
                        initials(p.full_name)
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <b>{p.full_name}</b>
                      {p.username && <small>@{p.username}</small>}
                    </span>
                  </Link>
                ))}
                {noHits && <p className="pk-hm3__none">{t("Nothing matches that yet.")}</p>}
              </div>
            )}
          </div>
          <LocationPill className="pk-hm3__loc" />
          <span className="pk-hm3__bell">
            <ChromeBell />
          </span>
        </div>

        <section ref={heroRef} aria-roledescription="carousel" aria-label={t("Highlights")} className="pk-hm3__hero">
          {/* Only the photo on show and the next one carry their URLs, so the other five never load early. */}
          {HERO_PHOTOS.map((name, k) => {
            const near = k === photo || k === (photo + 1) % HERO_PHOTOS.length;
            return (
              <span
                key={name}
                aria-hidden
                className={cn("pk-hm3__photo", k === photo && "is-on")}
                style={
                  near
                    ? ({
                        "--photo": `image-set(url(/img/hero/layered/${name}-1280.webp) 1x, url(/img/hero/layered/${name}-1920.webp) 2x)`,
                        "--photo-phone": `url(/img/hero/layered/${name}-phone-1080.webp)`,
                      } as CSSProperties)
                    : undefined
                }
              />
            );
          })}
          <div className="pk-hm3__herocopy" aria-live="polite">
            <DisplayTitle as="h1" text={cur.title} className="pk-hm3__herotitle" />
            <p>{cur.body}</p>
            <div className="pk-hm3__heroacts">
              <Link href={cur.ctaHref} className="pk-kb pk-kb--primary">
                <span className="pk-kb__ic">
                  <SlideIcon className="h-[18px] w-[18px]" aria-hidden />
                </span>
                <span className="pk-kb__t">{cur.cta}</span>
                <span className="pk-kb__go">
                  <ChevronRight className="h-[15px] w-[15px]" strokeWidth={2.4} aria-hidden />
                </span>
              </Link>
              <Link href={cur.altHref} className="pk-hm3__alt">
                <span aria-hidden>
                  <ChevronRight className="h-[13px] w-[13px]" strokeWidth={2.4} />
                </span>
                {cur.alt}
              </Link>
            </div>
          </div>
          {slides.length > 1 && (
            <>
              <div className="pk-hm3__dots" role="group" aria-label={t("Choose slide")}>
                {slides.map((s, k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => go(k)}
                    aria-label={`${t("Slide")} ${k + 1}, ${t(s.title)}`}
                    aria-current={k === slide % slides.length}
                    className={cn(k === slide % slides.length && "is-on")}
                  />
                ))}
              </div>
              <div className="pk-hm3__arrows">
                <button type="button" onClick={() => go(slide - 1)} aria-label={t("Previous slide")}>
                  <ChevronLeft className="h-4 w-4" strokeWidth={2.2} aria-hidden />
                </button>
                <button type="button" onClick={() => go(slide + 1)} aria-label={t("Next slide")}>
                  <ChevronRight className="h-4 w-4" strokeWidth={2.2} aria-hidden />
                </button>
              </div>
            </>
          )}
        </section>

        {recommended.length > 0 && (
          <section aria-labelledby="hm-rec" className="pk-hm3__sec">
            <div className="pk-hm3__sechead">
              <h2 id="hm-rec">{t("Recommended for you")}</h2>
              <Link href="/fields#fields">
                {t("View all")}
                <ChevronRight className="h-3.5 w-3.5" aria-hidden />
              </Link>
            </div>
            <div className="pk-hm3__rec">
              {recommended.map(({ field, km }, i) => (
                <Link key={field.id} href={`/fields/${field.id}`} className="pk-hm3__card" aria-label={field.name}>
                  <FieldArt field={field} lx={LX[i % LX.length]} />
                  <span className="pk-hm3__cardfade" aria-hidden />
                  <span className="pk-hm3__size">{field.field_type}</span>
                  <span className="pk-hm3__cardtext">
                    <b>{field.name}</b>
                    <span>
                      <em>{money(field.price_per_hour)} Br/hr</em>
                      {where(field, km)}
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {near.length > 0 && (
          <section aria-labelledby="hm-near" className="pk-hm3__sec">
            <div className="pk-hm3__sechead">
              <h2 id="hm-near">{t("Fields near you")}</h2>
              <Link href="/fields#fields">
                {t("View all")}
                <ChevronRight className="h-3.5 w-3.5" aria-hidden />
              </Link>
            </div>
            <div className="pk-hm3__near">
              {near.map(({ field, km }, i) => (
                <Link key={field.id} href={`/fields/${field.id}`} className="pk-hm3__nrow">
                  <FieldArt field={field} width={256} lx={LX[i % LX.length]} className="pk-hm3__nthumb" />
                  <span className="pk-hm3__nmid">
                    <b>{field.name}</b>
                    <span>
                      <span className="pk-hm3__chip">{field.field_type}</span>
                      {fieldPlace(field)}
                    </span>
                  </span>
                  <span className="pk-hm3__nend">
                    <b>{km != null ? fmtKm(km) : openTodayLabel(field)}</b>
                    <span>{money(field.price_per_hour)} Br/hr</span>
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>

      <aside className="pk-hm3__side" aria-label={t("Friends and activity")}>
        <section aria-labelledby="hm-fr" className="pk-hm3__col">
          <div className="pk-hm3__colhead">
            <h2 id="hm-fr">
              {t("Friends")} <span>{friends.friends.length}</span>
            </h2>
            <FriendsLink>
              {t("View all")}
              <ChevronRight className="h-3.5 w-3.5" aria-hidden />
            </FriendsLink>
          </div>
          {friendRows.length === 0 && sent.length === 0 && (
            <FriendsLink className="pk-hm3__empty">
              <span className="pk-hm3__face is-quiet" aria-hidden>
                <UserPlus className="h-4 w-4" />
              </span>
              <span>
                <b>{t("Add your first friend")}</b>
                <small>{t("Find players you know or played with")}</small>
              </span>
            </FriendsLink>
          )}
          {friendRows.map(({ player }) => (
            <Link key={player.id} href={`/players/${player.username ?? player.id}`} className="pk-hm3__friend">
              <span className="pk-hm3__face" aria-hidden>
                {player.avatar_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={player.avatar_url} alt="" />
                ) : (
                  initials(player.full_name)
                )}
              </span>
              <span>
                <b>{player.full_name}</b>
                <small>{lastWord[player.id] ? `${t("Last message")} ${activityDate(lastWord[player.id])}` : t("No messages yet")}</small>
              </span>
            </Link>
          ))}
          {sent.length > 0 && <p className="pk-hm3__sub">{t("Requests sent")}</p>}
          {sent.map(({ player }) => (
            <Link key={player.id} href={`/players/${player.username ?? player.id}`} className="pk-hm3__friend is-sent">
              <span className="pk-hm3__face is-pitch" aria-hidden>
                {initials(player.full_name)}
              </span>
              <span>
                <b>{player.full_name}</b>
                <small>{t("Waiting for an answer")}</small>
              </span>
            </Link>
          ))}
        </section>

        <section aria-labelledby="hm-act" className="pk-hm3__col">
          <div className="pk-hm3__colhead">
            <h2 id="hm-act">{t("Activity")}</h2>
          </div>
          {acts.map((a) => {
            const Icon = ACTIVITY_ICON[a.icon];
            const { title, meta } = actLines(a);
            return (
              <div key={a.id} className="pk-hm3__act">
                <span className={cn("pk-nitem__chip", `is-${a.kind}`)} aria-hidden>
                  <Icon className="h-[15px] w-[15px]" strokeWidth={2} />
                </span>
                <span>
                  <small className={cn(a.kind === "award" && "is-ok")}>{kindLabel(a)}</small>
                  <b>{title}</b>
                  {meta && <small>{meta}</small>}
                </span>
              </div>
            );
          })}
        </section>
      </aside>
    </div>
  );
}
