"use client";

import { FriendsLink } from "@/components/player/friends-panel";
import { useState, type ReactNode } from "react";
import Link from "next/link";
import {
  Award,
  CalendarDays,
  LayoutGrid,
  Menu,
  Settings,
  UserPlus,
  Check,
  ChevronRight,
  Clock3,
  Lock,
  Star,
  Trophy,
  Users,
} from "lucide-react";
import { ChromeBell, PlayerShell } from "@/components/player/player-shell";
import { PitchIcon } from "@/components/player/player-rail";
import { AddStoryBadge, HighlightsRow } from "@/components/player/player-stories";
import { matchDateLabel } from "@/components/player/match-history";
import { SKILL_LABEL } from "@/components/group-card";
import type { FriendRows } from "@/lib/data/messages";
import {
  achievementsFor,
  isDone,
  progress,
  TROPHY_IMAGE,
  type Achievement,
} from "@/components/player/achievements";
import {
  groupTone,
  matchesByGroup,
  matchesByWeekday,
  weekdayOf,
} from "@/components/player/record";
import { todayInAddis } from "@/lib/fields/availability";
import { useLanguage } from "@/lib/i18n";
import { cn, formatBirr, initials as toInitials } from "@/lib/utils";
import type { MatchRow, PlayerStats } from "@/lib/data/player";
import type { Profile, Story } from "@/types/database";

export type ProfileTab = "stats" | "games" | "awards";
export type GameFilter = "all" | "month" | "upcoming" | "attended";

/** Monday of the week an Addis date falls in, as yyyy-mm-dd. */
const mondayOf = (iso: string) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - weekdayOf(iso));
  return d.toISOString().slice(0, 10);
};
const shiftDays = (iso: string, days: number) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

/** The donut's slice colors, most played group first. */
const SLICES = ["#16a34a", "#fbbf24", "#60a5fa", "#a78bfa"];

/** Percentage, clamped and rounded, safe when the denominator is zero. */
const pct = (part: number, whole: number) =>
  whole <= 0 ? 0 : Math.max(0, Math.min(100, Math.round((part / whole) * 100)));


export function PlayerProfile({
  profile,
  stories,
  archive,
  stats,
  friends = { friends: [], incoming: [], outgoing: [] },
  initialTab = "stats",
}: {
  profile: Profile;
  stories: Story[];
  /** Everything ever posted, for the highlight picker. */
  archive: Story[];
  stats: PlayerStats;
  friends?: FriendRows;
  initialTab?: ProfileTab;
}) {
  const { t } = useLanguage();
  const [tab, setTab] = useState<ProfileTab>(initialTab);
  const [gameFilter, setGameFilter] = useState<"all" | "played" | "upcoming">("all");
  const [shared, setShared] = useState("");

  const handle = profile.username ?? profile.full_name.split(" ")[0];
  const initials = toInitials(profile.full_name);
  const joined = new Date(profile.created_at).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "Africa/Addis_Ababa" });
  const achievements = achievementsFor(profile, stats);
  const unlocked = achievements.filter(isDone);
  const skillLabel = SKILL_LABEL[profile.skill_level] ? t(SKILL_LABEL[profile.skill_level]) : profile.skill_level;
  const friendCount = friends.friends.length;
  const groupCount = stats.memberships.length;
  const weekend = stats.history.filter((m) => m.status === "attended" && weekdayOf(m.date) >= 5).length;

  const today = todayInAddis();
  const thisWeek = mondayOf(today);
  const lastWeek = shiftDays(thisWeek, -7);
  const lastMonth = (() => {
    const d = new Date(`${today.slice(0, 7)}-01T12:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() - 1);
    return d.toISOString().slice(0, 7);
  })();
  const monthName = (ym: string) => new Date(`${ym}-01T12:00:00Z`).toLocaleDateString("en-US", { month: "long", timeZone: "UTC" });
  const attended = stats.history.filter((m) => m.status === "attended");
  const played: [string, number][] = [
    [t("This week"), attended.filter((m) => m.date >= thisWeek).length],
    [t("Last week"), attended.filter((m) => m.date >= lastWeek && m.date < thisWeek).length],
    [monthName(today.slice(0, 7)), attended.filter((m) => m.date.startsWith(today.slice(0, 7))).length],
    [monthName(lastMonth), attended.filter((m) => m.date.startsWith(lastMonth)).length],
    [today.slice(0, 4), attended.filter((m) => m.date.startsWith(today.slice(0, 4))).length],
  ];
  const meters: [string, number][] = [
    [t("Attendance on time"), stats.attendancePct],
    [t("Dues paid on time"), stats.paymentsPct],
    [t("Weekend games"), pct(weekend, stats.matchesPlayed)],
  ];
  const games = stats.history.filter((m) => (gameFilter === "all" ? m.status !== "removed" : gameFilter === "played" ? m.status === "attended" : m.status === "upcoming"));

  const share = async () => {
    const url = `${window.location.origin}/players/${profile.username ?? profile.id}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: profile.full_name, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setShared(t("Profile link copied"));
    } catch {
      /* the share sheet was dismissed */
    }
  };

  const avatar = (size: "lg" | "md") => (
    <div className={cn("pk-pr__avatar", `is-${size}`)}>
      <span className="pk-pr__face">
        {profile.avatar_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={profile.avatar_url} alt="" />
        ) : (
          initials
        )}
      </span>
      <AddStoryBadge className="pk-storyplus pk-pr__story" />
    </div>
  );
  const rating = (
    <span className="pk-pr__rating">
      <Star className="h-4 w-4" fill="currentColor" aria-hidden />
      {Number(profile.rating ?? 0).toFixed(1)}
      <span className="sr-only"> {t("player rating")}</span>
    </span>
  );
  const highlights = (
    <HighlightsRow
      stories={stories}
      archive={archive}
      always
      extra={stats.memberships.slice(0, 3).map((m) => (
        <Link key={m.groupId} href={`/groups/${m.groupId}`} className="pk-story">
          <span className="pk-story__ring pk-pr__groupring">
            <Users className="h-6 w-6" strokeWidth={1.6} aria-hidden />
          </span>
          <span className="pk-story__label">{m.title}</span>
        </Link>
      ))}
    />
  );
  const TAB_ICON = { stats: LayoutGrid, games: PitchIcon, awards: Award } as const;
  const tabs = (
    <div className="pk-pr__tabs" role="tablist" aria-label={t("Profile sections")}>
      {(
        [
          ["stats", t("Stats")],
          ["games", t("Games")],
          ["awards", t("Awards")],
        ] as const
      ).map(([key, label]) => {
        const Icon = TAB_ICON[key];
        return (
          <button key={key} type="button" role="tab" aria-selected={tab === key} className={cn(tab === key && "is-on")} onClick={() => setTab(key)}>
            <Icon className="h-[18px] w-[18px]" aria-hidden />
            {label}
          </button>
        );
      })}
    </div>
  );

  return (
    <PlayerShell profile={profile} duesOwed={stats.duesOwed} notifCount={stats.notifCount} friendRequests={stats.friendRequests} title="My profile">
      <div className="pk-pr">
        {/* Phone: the Instagram arrangement */}
        <section className="pk-pr__phone" aria-label={t("Player")}>
          <div className="pk-pr__bar">
            <span className="pk-pr__handle">{handle}</span>
            <ChromeBell />
            <Link href="/settings" aria-label={t("Settings")} className="pk-pr__ibtn">
              <Menu className="h-5 w-5" aria-hidden />
            </Link>
          </div>
          <div className="pk-pr__pmain">
            {avatar("md")}
            <div className="pk-pr__pinfo">
              <h2>{profile.full_name}</h2>
              <div className="pk-pr__pcounts">
                <span>
                  <b>{stats.matchesPlayed}</b>
                  <small>{t(stats.matchesPlayed === 1 ? "match" : "matches")}</small>
                </span>
                <FriendsLink>
                  <b>{friendCount}</b>
                  <small>{t(friendCount === 1 ? "friend" : "friends")}</small>
                </FriendsLink>
                <Link href="/groups">
                  <b>{groupCount}</b>
                  <small>{t(groupCount === 1 ? "group" : "groups")}</small>
                </Link>
              </div>
            </div>
          </div>
          <div className="pk-pr__pmeta">
            <div>
              {profile.username && <b>@{profile.username}</b>}
              <span className="pk-pr__level">{skillLabel}</span>
              {rating}
            </div>
            {profile.bio && <p>{profile.bio}</p>}
          </div>
          <div className="pk-pr__acts">
            <Link href="/settings?section=profile" className="pk-kb pk-kb--soft pk-kb--sm pk-kb--noic pk-kb--nogo">
              <span className="pk-kb__t">{t("Edit profile")}</span>
            </Link>
            <button type="button" onClick={share} className="pk-kb pk-kb--soft pk-kb--sm pk-kb--noic pk-kb--nogo">
              <span className="pk-kb__t">{t("Share profile")}</span>
            </button>
            <FriendsLink aria-label={t("Add a friend")} className="pk-pr__ibtn">
              <UserPlus className="h-5 w-5" aria-hidden />
            </FriendsLink>
          </div>
          {highlights}
          {tabs}
        </section>

        {/* Desktop: the same, centred */}
        <section className="pk-pr__desk" aria-label={t("Player")}>
          <div className="pk-pr__head">
            {avatar("lg")}
            <div className="pk-pr__info">
              <div className="pk-pr__line">
                <h1>{handle}</h1>
                <Link href="/settings" aria-label={t("Settings")} className="pk-pr__gear">
                  <Settings className="h-[22px] w-[22px]" strokeWidth={1.8} aria-hidden />
                </Link>
              </div>
              <div className="pk-pr__who">
                <b>{profile.full_name}</b>
                <span className="pk-pr__level">{skillLabel}</span>
                {rating}
              </div>
              <div className="pk-pr__counts">
                <span>
                  <b>{stats.matchesPlayed}</b> {t(stats.matchesPlayed === 1 ? "match" : "matches")}
                </span>
                <FriendsLink>
                  <b>{friendCount}</b> {t(friendCount === 1 ? "friend" : "friends")}
                </FriendsLink>
                <Link href="/groups">
                  <b>{groupCount}</b> {t(groupCount === 1 ? "group" : "groups")}
                </Link>
                <span>
                  <b className="is-green">{stats.attendancePct}%</b> {t("on time")}
                </span>
              </div>
              <p className="pk-pr__bio">
                {profile.bio ? `${profile.bio} ` : ""}
                {t(`Joined ${joined}.`)}
              </p>
            </div>
          </div>
          <div className="pk-pr__acts">
            <Link href="/settings?section=profile" className="pk-kb pk-kb--soft pk-kb--sm pk-kb--noic pk-kb--nogo">
              <span className="pk-kb__t">{t("Edit profile")}</span>
            </Link>
            <button type="button" onClick={share} className="pk-kb pk-kb--soft pk-kb--sm pk-kb--noic pk-kb--nogo">
              <span className="pk-kb__t">{t("Share profile")}</span>
            </button>
          </div>
          {highlights}
          <div className="pk-pr__tabwrap">{tabs}</div>
        </section>
        <p className="sr-only" role="status">
          {shared}
        </p>

        <div className="pk-pr__body">
          {tab === "stats" && (
            <section className="pk-pr__card" aria-labelledby="pr-rel">
              <div>
                <h3 id="pr-rel">{t("Reliability")}</h3>
                <p className="pk-pr__sub">{t("What organizers see before they approve you")}</p>
              </div>
              {meters.map(([label, v]) => (
                <div key={label} className="pk-pr__meter">
                  <span>{label}</span>
                  <span className="pk-pr__track" aria-hidden>
                    <span style={{ width: `${v}%` }} />
                  </span>
                  <b className={cn(v === 0 && "is-zero")}>{v}%</b>
                </div>
              ))}
              <div className="pk-pr__rule" />
              <h3>{t("Games played")}</h3>
              <div className="pk-pr__played">
                {played.map(([label, n]) => (
                  <div key={label}>
                    <b>{n}</b>
                    <small>{label}</small>
                  </div>
                ))}
              </div>
            </section>
          )}

          {tab === "games" && (
            <section className="pk-pr__card" aria-label={t("Games")}>
              <div role="group" aria-label={t("Filter games")} className="pk-pr__filters">
                {(
                  [
                    ["all", t("All"), stats.history.filter((m) => m.status !== "removed").length],
                    ["played", t("Played"), attended.length],
                    ["upcoming", t("Upcoming"), stats.history.filter((m) => m.status === "upcoming").length],
                  ] as const
                ).map(([key, label, n]) => (
                  <button key={key} type="button" aria-pressed={gameFilter === key} className={cn("pk-nchip", gameFilter === key && "is-on")} onClick={() => setGameFilter(key)}>
                    {label} <span>{n}</span>
                  </button>
                ))}
              </div>
              {games.length === 0 ? (
                <div className="pk-pr__empty">
                  <p>{gameFilter === "upcoming" ? t("No games coming up") : t("No games played yet")}</p>
                  <p>{t("Book a field or join a group, and every match you play lands here.")}</p>
                  <Link href="/fields" className="pk-kb pk-kb--primary pk-kb--sm">
                    <span className="pk-kb__ic">
                      <CalendarDays className="h-4 w-4" aria-hidden />
                    </span>
                    <span className="pk-kb__t">{t("Find a field")}</span>
                    <span className="pk-kb__go">
                      <ChevronRight className="h-4 w-4" aria-hidden />
                    </span>
                  </Link>
                </div>
              ) : (
                <div className="pk-pl__later">
                  {games.map((m) => (
                    <Link key={m.id} href={`/groups/${m.groupId}?tab=matches`} className="pk-pl__lmatch">
                      <span className="pk-pl__datetile">
                        <small>{new Date(`${m.date}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", timeZone: "UTC" })}</small>
                        <b>{Number(m.date.slice(8, 10))}</b>
                      </span>
                      <span className="pk-pl__lmtext">
                        <b>{m.title}</b>
                        <span>
                          {m.start.slice(0, 5)}, {m.fieldName}, {m.subCity}
                        </span>
                      </span>
                      <span className="pk-pl__lmend">{m.status === "upcoming" ? t("Upcoming") : t("Played")}</span>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          )}

          {tab === "awards" && (
            <section className="pk-pr__card" aria-label={t("All awards")}>
              <h3>
                {t("Awards")} <span className="pk-pr__count">{t(`${unlocked.length} of ${achievements.length} unlocked`)}</span>
              </h3>
              <div className="pk-pr__awards">
                {unlocked.map((a) => (
                  <div key={a.key} className="pk-pr__award">
                    <span className="pk-pr__awardchip" aria-hidden>
                      <Award className="h-5 w-5" />
                    </span>
                    <span>
                      <b>{t(a.title[0])}</b>
                      <small className="is-ok">{t("Unlocked")}</small>
                    </span>
                  </div>
                ))}
                {achievements
                  .filter((a) => !isDone(a))
                  .map((a) => (
                    <div key={a.key} className="pk-pr__award is-locked">
                      <span className="pk-pr__awardchip" aria-hidden>
                        <Lock className="h-[18px] w-[18px]" />
                      </span>
                      <span>
                        <b>{t("Locked award")}</b>
                        <small>{t("Keep playing to reveal it")}</small>
                      </span>
                    </div>
                  ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </PlayerShell>
  );
}

export function RateRow({
  icon,
  label,
  value,
  width,
  color,
  tint,
  delay,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  width: number;
  color: string;
  tint: string;
  delay: number;
}) {
  return (
    <div className="pk-rate" style={{ animationDelay: `${delay}s` }}>
      <span className="pk-rate__chip" style={{ background: tint, color }}>
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <div className="pk-rate__track">
          <div
            className="pk-rate__fill"
            style={{
              width: `${Math.max(2, Math.min(100, width))}%`,
              background: color,
              animationDelay: `${delay}s`,
            }}
          />
        </div>
        <p className="pk-rate__label">{label}</p>
      </div>
      <span className="pk-rate__value">{value}</span>
    </div>
  );
}

/** Football record: the donut by group, matches by weekday, three rates. */
export function RecordCard({ stats, dues = true }: { stats: PlayerStats; dues?: boolean }) {
  const { t } = useLanguage();

  const groups = matchesByGroup(stats.history);
  const rest = groups.slice(3).reduce((sum, g) => sum + g.count, 0);
  const legend = [
    ...groups.slice(0, 3).map((g, i) => ({ label: g.title, count: g.count, color: SLICES[i] })),
    ...(rest ? [{ label: t("Other groups"), count: rest, color: SLICES[3] }] : []),
  ];
  const total = Math.max(1, legend.reduce((sum, l) => sum + l.count, 0));
  // The ring's circumference is 100, so a slice's dash is its share, less a
  // 3 unit gap that keeps neighbours apart.
  let before = 0;
  const slices = legend.map((l) => {
    const share = (l.count / total) * 100;
    const dash = Math.max(share - 3, 1);
    const slice = { color: l.color, dash: `${dash.toFixed(2)} ${(100 - dash).toFixed(2)}`, turn: (before / total) * 360 };
    before += l.count;
    return slice;
  });

  const days = matchesByWeekday(stats.history);
  const max = Math.max(...days, 1);
  const best = days.indexOf(Math.max(...days));
  const labels = [t("Mon"), t("Tue"), t("Wed"), t("Thu"), t("Fri"), t("Sat"), t("Sun")];
  const weekend = stats.history.filter((m) => m.status === "attended" && weekdayOf(m.date) >= 5).length;
  const weekendPct = pct(weekend, stats.matchesPlayed);

  return (
    <section className="pk-card">
      <div className="pk-card__head" style={{ marginBottom: "0.5rem" }}>
        <span className="pk-card__icon">
          <Trophy className="h-3.5 w-3.5" />
        </span>
        <h2 className="pk-card__title">{t("Football record")}</h2>
      </div>

      <div className="pk-rec__top">
        <div className="pk-rec__donut">
          <svg viewBox="0 0 42 42" width={118} height={118} aria-hidden>
            <circle cx={21} cy={21} r={15.9155} fill="none" stroke="var(--pk-track)" strokeWidth={4.5} />
            {slices.map((s, i) => (
              <circle
                key={i}
                cx={21}
                cy={21}
                r={15.9155}
                fill="none"
                stroke={s.color}
                strokeWidth={4.5}
                strokeLinecap="round"
                strokeDasharray={s.dash}
                transform={`rotate(${s.turn.toFixed(1)} 21 21)`}
              />
            ))}
          </svg>
          <div className="pk-rec__center">
            <div>
              <p>{stats.matchesPlayed}</p>
              <p>{t("Matches")}</p>
            </div>
          </div>
        </div>
        <div className="pk-rec__legend">
          {legend.length ? (
            legend.map((l, i) => (
              <div key={l.label} className="pk-rec__leg" style={{ animationDelay: `${0.15 + i * 0.09}s` }}>
                <i style={{ background: l.color }} />
                <span>{l.label}</span>
                <b>{l.count}</b>
              </div>
            ))
          ) : (
            <p className="pk-cal__hint">
              {t("Your groups show up here after your first match.")}
            </p>
          )}
        </div>
      </div>

      <div className="pk-rec__days">
        <p className="pk-rec__eyebrow">{t("Matches by day")}</p>
        <div className="pk-rec__bars">
          {days.map((n, i) => {
            const height = n === 0 ? 8 : Math.round((n / max) * 100);
            const isBest = n > 0 && i === best;
            return (
              <div key={i} className="pk-rec__bar">
                {isBest && (
                  <div className="pk-rec__tip" style={{ bottom: height + 8 }}>
                    {n}
                  </div>
                )}
                <div
                  className="pk-rec__fill"
                  style={{
                    height,
                    background:
                      n === 0
                        ? "rgba(34, 197, 94, 0.15)"
                        : isBest
                          ? "var(--kx-pitch)"
                          : n >= max - 1
                            ? "#16a34a"
                            : "rgba(34, 197, 94, 0.35)",
                    animationDelay: `${0.2 + i * 0.07}s`,
                  }}
                >
                  {isBest && <Star className="h-[9px] w-[9px] fill-current" />}
                </div>
              </div>
            );
          })}
        </div>
        <div className="pk-rec__labels">
          {labels.map((l, i) => (
            <p key={l} className={cn(i === best && days[i] > 0 && "is-best")}>
              {l}
            </p>
          ))}
        </div>
      </div>

      <div className="pk-rates">
        <RateRow
          icon={<Clock3 className="h-[15px] w-[15px]" />}
          label={t("Attendance on time")}
          value={`${stats.attendancePct}%`}
          width={stats.attendancePct}
          color="#16a34a"
          tint="rgba(22, 163, 74, 0.13)"
          delay={0.15}
        />
        {dues && (
          <RateRow
            icon={<Check className="h-[15px] w-[15px]" />}
            label={t("Dues paid on time")}
            value={`${stats.paymentsPct}%`}
            width={stats.paymentsPct}
            color="#34d399"
            tint="rgba(52, 211, 153, 0.13)"
            delay={0.24}
          />
        )}
        <RateRow
          icon={<CalendarDays className="h-[15px] w-[15px]" />}
          label={t("Weekend games")}
          value={`${weekendPct}%`}
          width={weekendPct}
          color="#60a5fa"
          tint="rgba(96, 165, 250, 0.13)"
          delay={0.33}
        />
      </div>
    </section>
  );
}

/** A badge tile. The awards grid shows locked ones under a lock. */
function BadgeTile({ a, big = false, delay }: { a: Achievement; big?: boolean; delay: number }) {
  const { lang } = useLanguage();
  const done = isDone(a);
  const locked = big && !done;
  return (
    <div className={cn("pk-badge-tile", locked && "is-locked")} style={{ animationDelay: `${delay}s` }}>
      <span className="pk-badge-tile__art">
        {locked ? (
          <Lock className="h-[30px] w-[30px]" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={a.image} alt="" />
        )}
      </span>
      <p className="pk-badge-tile__title">{a.title[0]}</p>
      {big && done && <p className="pk-badge-tile__desc">{a.desc[0]}</p>}
      {!locked && (
        <div className="pk-badge-tile__bar">
          <div>
            <div style={{ width: `${Math.round(progress(a) * 100)}%`, background: done ? "#34d399" : "#fbbf24" }} />
          </div>
          <span>{a.count ?? `${a.current}/${a.target}`}</span>
        </div>
      )}
    </div>
  );
}

export function AwardsCard({ list, open, onToggle }: { list: Achievement[]; open: boolean; onToggle: () => void }) {
  const { t } = useLanguage();
  const done = list.filter(isDone).length;
  const shown = open ? list : list.filter(isDone).slice(0, 4);
  return (
    <section className="pk-card">
      <div className="pk-ach-head">
        <div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={TROPHY_IMAGE} alt="" />
          <div>
            <h2>{t("Achievements")}</h2>
            <p>{t("Unlock them by playing on Kuas Meda.")}</p>
          </div>
        </div>
        <div>
          <span className="pk-badge pk-badge--muted">{t(`${done} of ${list.length}`)}</span>
          <button
            type="button"
            className="pk-chipbtn"
            onClick={onToggle}
            aria-expanded={open}
            aria-label={t("Show all achievements")}
          >
            <ChevronRight className="h-[15px] w-[15px]" style={{ transform: open ? "rotate(90deg)" : "none" }} />
          </button>
        </div>
      </div>
      <div className="pk-badges pk-badges--all">
        {shown.map((a, i) => (
          <BadgeTile key={a.key} a={a} big delay={i * 0.06} />
        ))}
        {shown.length === 0 && (
          <div className="pk-empty pk-empty--soft" style={{ gridColumn: "1 / -1" }}>
            <p>{t("No achievements unlocked yet. Play your first game to earn one.")}</p>
          </div>
        )}
      </div>
    </section>
  );
}

function statusBadge(status: MatchRow["status"], t: (en: string) => string) {
  switch (status) {
    case "attended":
      return <span className="pk-badge pk-badge--success">{t("Attended")}</span>;
    case "upcoming":
      return <span className="pk-badge pk-badge--info">{t("Upcoming")}</span>;
    default:
      return <span className="pk-badge pk-badge--danger">{t("Removed")}</span>;
  }
}

export function GamesCard({
  history,
  filter,
  onFilter,
  linkTo = "group",
}: {
  history: MatchRow[];
  filter: GameFilter;
  onFilter: (f: GameFilter) => void;
  /** Another player's games link to the field and show no money. */
  linkTo?: "group" | "field";
}) {
  const { lang, t } = useLanguage();
  const month = todayInAddis().slice(0, 7);
  const rows = history.filter((m) =>
    filter === "all" ? true : filter === "month" ? m.date.startsWith(month) : m.status === filter,
  );
  const chips: [GameFilter, string][] = [
    ["all", t("All")],
    ["month", t("This month")],
    ["upcoming", t("Upcoming")],
    ["attended", t("Attended")],
  ];
  return (
    <section className="pk-card">
      <div className="pk-card__head pk-card__head--between" style={{ flexWrap: "wrap", marginBottom: "0.9rem" }}>
        <div>
          <span className="pk-card__iconbig pk-card__iconbig--pitch">
            <Trophy className="h-[22px] w-[22px]" />
          </span>
          <div>
            <h2 className="pk-card__title">{t("Games")}</h2>
            <p className="pk-card__desc">
              {t("Every game you have played on Kuas Meda.")}
            </p>
          </div>
        </div>
        <div className="pk-chips">
          {chips.map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={cn("pk-chip-btn", filter === key && "is-on")}
              aria-pressed={filter === key}
              onClick={() => onFilter(key)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {rows.length ? (
        <div className="pk-table--games">
          <div className="pk-table__head">
            <span />
            <span>{t("Group")}</span>
            <span>{t("Field")}</span>
            <span>{t("Date")}</span>
            <span>{t("Status")}</span>
            <span className="text-right">{linkTo === "group" ? t("Paid") : ""}</span>
          </div>
          {rows.map((m, i) => {
            const tone = groupTone(m.title);
            return (
              <div key={`${m.id}-${m.date}`} className="pk-table__row pk-table__row--live" style={{ animationDelay: `${i * 0.07}s` }}>
                <span>
                  <span className="pk-gamechip" style={{ background: tone.chip, boxShadow: `0 6px 14px -8px ${tone.shadow}` }}>
                    <Trophy className="h-5 w-5" />
                  </span>
                </span>
                <span>
                  <Link href={linkTo === "field" ? `/fields/${m.fieldId}` : `/groups/${m.groupId}`} className="no-underline hover:text-[var(--pk-green)]">
                    {m.title}
                  </Link>
                </span>
                <span>
                  {m.fieldName} · {m.subCity}
                </span>
                <span>{matchDateLabel(m, lang)}</span>
                <span>{statusBadge(m.status, t)}</span>
                <span className="pk-table__paid">{linkTo === "group" ? formatBirr(m.price) : ""}</span>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="pk-empty">
          <p className="pk-empty__title">{t("No matches yet")}</p>
          {linkTo === "group" && (
            <>
              <p className="pk-empty__sub">
                {t("Join an open group and your games will show up here.")}
              </p>
              <Link href="/groups" className="pk-btn pk-btn--primary pk-btn--sm">
                {t("Find a game")}
              </Link>
            </>
          )}
        </div>
      )}
    </section>
  );
}
