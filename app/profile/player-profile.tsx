"use client";

// ---------------------------------------------------------------------------
// Player profile, after Profile.dc.html (2026-11-28).
//
// The cover (the player's photo, or a floodlit pitch until one is set) carries
// the Anton title, the cover button and the bell; the ringed avatar with the
// rating overlaps its foot beside the Anton name, the handle line, the bio
// and Edit profile; then one four cell ledger and segmented tabs with counts.
// Overview holds the stories, the dark Consistency card beside the awards,
// and the match history with its filters; Stats opens on the games played by
// period. Games, Friends, Awards and Groups each take the space below the
// tabs on their own.
// ---------------------------------------------------------------------------

import { useRef, useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  Check,
  ChevronRight,
  Clock3,
  Coins,
  ImagePlus,
  Loader2,
  Lock,
  MapPin,
  Star,
  Trophy,
  Users,
  Wallet,
  X,
  Zap,
} from "lucide-react";
import { ChromeBell, PlayerShell } from "@/components/player/player-shell";
import { DisplayTitle } from "@/components/display-title";
import { AddStoryBadge, HighlightsRow } from "@/components/player/player-stories";
import { EditProfileModal } from "@/components/player/edit-profile-modal";
import { matchDateLabel, MatchRows } from "@/components/player/match-history";
import { SKILL_LABEL } from "@/components/group-card";
import { FriendButton, MessageButton } from "@/components/player/chat-buttons";
import type { FriendRows } from "@/lib/data/messages";
import { FriendRow } from "@/components/player/friends";
import { CoverStudio } from "@/components/player/cover-editor";
import {
  achievementsFor,
  isDone,
  progress,
  TROPHY_IMAGE,
  type Achievement,
} from "@/components/player/achievements";
import {
  fieldsPlayed,
  groupTone,
  matchesByGroup,
  matchesByWeekday,
  weekdayOf,
  weeklyStreak,
} from "@/components/player/record";
import { todayInAddis } from "@/lib/fields/availability";
import { useLanguage } from "@/lib/i18n";
import { cn, formatBirr, initials as toInitials } from "@/lib/utils";
import { shrinkImage } from "@/lib/images";
import { removeCover, updateCover } from "./actions";
import type { MatchRow, PlayerStats, TransactionRow } from "@/lib/data/player";
import type { Profile, Story } from "@/types/database";

type Tab = "overview" | "games" | "stats" | "friends" | "awards" | "clubs";
export type GameFilter = "all" | "month" | "upcoming" | "attended";
type HistoryFilter = "all" | "upcoming" | "played" | "weekend";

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

const TABS: [Tab, string][] = [
  ["overview", "Overview"],
  ["games", "Games"],
  ["stats", "Stats"],
  ["friends", "Friends"],
  ["awards", "Awards"],
  ["clubs", "Groups"],
];

/** The donut's slice colors, most played group first. */
const SLICES = ["#16a34a", "#fbbf24", "#60a5fa", "#a78bfa"];

/** Percentage, clamped and rounded, safe when the denominator is zero. */
const pct = (part: number, whole: number) =>
  whole <= 0 ? 0 : Math.max(0, Math.min(100, Math.round((part / whole) * 100)));

const dateLabel = (iso: string, lang: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

export function PlayerProfile({
  profile,
  stories,
  archive,
  stats,
  friends = { friends: [], incoming: [], outgoing: [] },
  openEditor = false,
  initialTab = "overview",
}: {
  profile: Profile;
  stories: Story[];
  /** Everything ever posted, for the highlight picker. */
  archive: Story[];
  stats: PlayerStats;
  friends?: FriendRows;
  /** Arrive with the edit dialog already open (the console's settings gear). */
  openEditor?: boolean;
  /** The bell's toast lands on the Friends tab. */
  initialTab?: Tab;
}) {
  const { lang, t } = useLanguage();
  const router = useRouter();
  const [editing, setEditing] = useState(openEditor);
  const [studio, setStudio] = useState(false);
  const [tab, setTab] = useState<Tab>(initialTab);
  const [awardsOpen, setAwardsOpen] = useState(false);
  const [gameFilter, setGameFilter] = useState<GameFilter>("all");
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>("all");
  const [coverUrl, setCoverUrl] = useState(profile.cover_url ?? null);
  const [coverError, setCoverError] = useState<string | null>(null);
  const [coverBusy, startCover] = useTransition();
  const coverInput = useRef<HTMLInputElement>(null);

  const handle = profile.username ? `@${profile.username}` : profile.full_name;
  const initials = toInitials(profile.full_name);
  const memberSince = new Date(profile.created_at).toLocaleDateString(
    "en-US",
    { month: "short", year: "numeric" },
  );
  const achievements = achievementsFor(profile, stats);
  const skillLabel = SKILL_LABEL[profile.skill_level] ? t(SKILL_LABEL[profile.skill_level]) : profile.skill_level;
  const friendCount = friends.friends.length;
  const weekend = stats.history.filter((m) => m.status === "attended" && weekdayOf(m.date) >= 5).length;
  const weekendPct = pct(weekend, stats.matchesPlayed);
  const doneCount = achievements.filter(isDone).length;

  // Match history: the overview's filters, all on the player's own record.
  const historyShown = stats.history.filter((m) =>
    historyFilter === "upcoming"
      ? m.status === "upcoming"
      : historyFilter === "played"
        ? m.status === "attended"
        : historyFilter === "weekend"
          ? weekdayOf(m.date) >= 5
          : true,
  );

  // Games played by period, counted from the attended matches.
  const today = todayInAddis();
  const thisWeek = mondayOf(today);
  const lastWeek = shiftDays(thisWeek, -7);
  const lastMonth = (() => {
    const d = new Date(`${today.slice(0, 7)}-01T12:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() - 1);
    return d.toISOString().slice(0, 7);
  })();
  const monthName = (ym: string) =>
    new Date(`${ym}-01T12:00:00Z`).toLocaleDateString("en-US", { month: "long", timeZone: "UTC" });
  const attended = stats.history.filter((m) => m.status === "attended");
  const played: [string, number][] = [
    [t("This week"), attended.filter((m) => m.date >= thisWeek).length],
    [t("Last week"), attended.filter((m) => m.date >= lastWeek && m.date < thisWeek).length],
    [monthName(today.slice(0, 7)), attended.filter((m) => m.date.startsWith(today.slice(0, 7))).length],
    [monthName(lastMonth), attended.filter((m) => m.date.startsWith(lastMonth)).length],
    [today.slice(0, 4), attended.filter((m) => m.date.startsWith(today.slice(0, 4))).length],
    [t("All time"), stats.matchesPlayed],
  ];
  const tabCount: Partial<Record<Tab, number>> = {
    friends: friendCount,
    awards: doneCount,
    clubs: stats.memberships.length,
  };

  const uploadCover = (file: File | undefined) => {
    if (!file) return;
    setCoverError(null);
    startCover(async () => {
      const fd = new FormData();
      fd.append("cover", await shrinkImage(file, 2400));
      const res = await updateCover(fd);
      if (res.ok && res.url) {
        setCoverUrl(res.url);
        setStudio(false);
        router.refresh();
      } else {
        setCoverError(res.error ?? t("Upload failed."));
      }
    });
  };

  const deleteCover = () => {
    setCoverError(null);
    startCover(async () => {
      const res = await removeCover();
      if (res.ok) {
        setCoverUrl(null);
        setStudio(false);
        router.refresh();
      } else {
        setCoverError(res.error ?? t("Could not remove the cover."));
      }
    });
  };

  return (
    <PlayerShell
      profile={profile}
      duesOwed={stats.duesOwed}
      notifCount={stats.notifCount}
      friendRequests={stats.friendRequests}
      title="My profile"
    >
      {/* ---- the cover, then the identity over its foot ---- */}
      <section className={cn("pk-pro__cover", !coverUrl && "is-pitch")}>
        {coverUrl && (
          <span aria-hidden className="pk-pro__media">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={coverUrl} alt="" />
          </span>
        )}
        {!coverUrl && (
          <svg className="pk-pro__lines" viewBox="0 0 1200 300" preserveAspectRatio="xMidYMid slice" aria-hidden>
            <line x1="840" y1="-10" x2="840" y2="310" />
            <circle cx="840" cy="150" r="96" />
            <rect x="1080" y="40" width="140" height="220" />
            <rect x="1150" y="100" width="70" height="100" />
          </svg>
        )}
        <span aria-hidden className="pk-pro__scrim" />
        <div className="pk-pro__top">
          <div className="min-w-0">
            <p className="pk-pro__eyebrow">{t("Player profile")}</p>
            <DisplayTitle text={t("My profile")} className="pk-pro__title" />
          </div>
          <span className="pk-pro__tools">
            <input
              ref={coverInput}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                uploadCover(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <button type="button" className="pk-pro__glass" onClick={() => setStudio(true)} aria-label={t("Change cover photo")}>
              {coverBusy ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImagePlus className="h-5 w-5" />}
            </button>
            <ChromeBell />
          </span>
        </div>
      </section>

      <section className="pk-pro__id" aria-label={t("Player")}>
        <div className="pk-pro__who">
          <span className="pk-pro__avatar">
            {profile.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={profile.avatar_url} alt="" />
            ) : (
              initials
            )}
          </span>
          <AddStoryBadge />
          <span className="pk-pro__rating">
            <Star className="h-3.5 w-3.5 fill-current" aria-hidden />
            {profile.rating.toFixed(1)}
            <span className="sr-only"> {t("player rating")}</span>
          </span>
        </div>
        <div className="pk-pro__text">
          <DisplayTitle as="p" text={profile.full_name} className="pk-pro__name" />
          <p className="pk-pro__line">
            <b>{handle}</b>
            {stats.location && <span>{stats.location}</span>}
            <span className="pk-pro__level">{skillLabel}</span>
            <button type="button" className="pk-pro__friends" onClick={() => setTab("friends")}>
              {t(friendCount === 1 ? "1 friend" : `${friendCount} friends`)}
            </button>
          </p>
          {profile.bio?.trim() && <p className="pk-pro__bio">{profile.bio.trim()}</p>}
          {coverError && <p className="pk-help pk-help--error">{coverError}</p>}
        </div>
        <button type="button" onClick={() => setEditing(true)} className="pk-btn pk-btn--primary pk-pro__edit">
          {t("Edit profile")}
        </button>
      </section>

      <section className="pk-pro__ledger" aria-label={t("Profile numbers")}>
        <div>
          <b>{stats.matchesPlayed}</b>
          <small>{t("Matches played")}</small>
        </div>
        <div>
          <b className="is-green">{stats.attendancePct}%</b>
          <small>{t("On time")}</small>
        </div>
        <div>
          <b>{stats.fieldsVisited}</b>
          <small>{t("Fields played")}</small>
        </div>
        <div>
          <b>{memberSince}</b>
          <small>{t("Joined")}</small>
        </div>
      </section>

      {studio && (
        <CoverStudio
          coverUrl={coverUrl}
          busy={coverBusy}
          onClose={() => setStudio(false)}
          onPick={() => coverInput.current?.click()}
          onSave={(file) => uploadCover(file)}
          onDelete={deleteCover}
        />
      )}

      {/* ---- the six tabs ---- */}
      <div className="pk-pro__tabs" role="tablist" aria-label={t("Profile sections")}>
        {TABS.map(([key, en]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            className={cn(tab === key && "is-on")}
            onClick={() => setTab(key)}
          >
            {t(en)}
            {tabCount[key] != null && <span>{tabCount[key]}</span>}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <>
          <HighlightsRow stories={stories} archive={archive} />
          <div className="pk-pro__grid">
            <section className="pk-pro__cons" aria-labelledby="pro-cons">
              <div className="pk-pro__conshead">
                <span className="pk-pro__consicon">
                  <Zap className="h-5 w-5" aria-hidden />
                </span>
                <div>
                  <DisplayTitle as="h3" id="pro-cons" text={t("Consistency")} className="pk-pro__h3" />
                  <p>{t("What organizers see before they approve you")}</p>
                </div>
              </div>
              {(
                [
                  [<Clock3 key="a" className="h-4 w-4" aria-hidden />, t("Attendance on time"), stats.attendancePct, true],
                  [<Check key="b" className="h-4 w-4" aria-hidden />, t("Dues paid on time"), stats.paymentsPct, true],
                  [<CalendarDays key="c" className="h-4 w-4" aria-hidden />, t("Weekend games"), weekendPct, stats.matchesPlayed > 0],
                ] as [ReactNode, string, number, boolean][]
              ).map(([icon, label, value, live]) => (
                <div key={label} className="pk-pro__rate">
                  <span className="pk-pro__ratelabel">
                    {icon}
                    {label}
                  </span>
                  <b className={live ? undefined : "is-dim"}>{value}%</b>
                  <span className="pk-pro__track">
                    <span style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
                  </span>
                  {!live && <small>{t("Play one weekend match to start this score.")}</small>}
                </div>
              ))}
            </section>

            <section className="pk-pro__card pk-pro__awards" aria-labelledby="pro-aw">
              <div className="pk-pro__cardhead">
                <DisplayTitle as="h3" id="pro-aw" text={t("Awards")} className="pk-pro__h3" />
                <span className="pk-pro__note">{t(`${doneCount} of ${achievements.length} unlocked`)}</span>
              </div>
              <div className="pk-pro__medals">
                {[...achievements].sort((x, y) => progress(y) - progress(x)).slice(0, 3).map((a) => (
                  <div key={a.key} className={cn("pk-pro__medal", isDone(a) && "is-done")}>
                    <span className="pk-pro__medalring">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={a.image} alt="" />
                    </span>
                    <b>{a.title[0]}</b>
                    <span className={`pk-pill pk-pill--${isDone(a) ? "ok" : "muted"}`}>{a.count ?? `${a.current} ${t("of")} ${a.target}`}</span>
                  </div>
                ))}
              </div>
              <span className="pk-pro__track pk-pro__track--soft" aria-hidden>
                <span style={{ width: `${pct(doneCount, achievements.length)}%` }} />
              </span>
              <button type="button" onClick={() => setTab("awards")} className="pk-btn pk-btn--secondary pk-btn--sm pk-pro__seeall">
                {t(`See all ${achievements.length} awards`)}
              </button>
            </section>

            <section className="pk-pro__card pk-pro__history" aria-labelledby="pro-mh">
              <div className="pk-pro__cardhead">
                <DisplayTitle as="h3" id="pro-mh" text={t("Match history")} className="pk-pro__h3" />
                <div className="pk-pro__filters" role="group" aria-label={t("Filter matches")}>
                  {(
                    [
                      ["all", t("All")],
                      ["upcoming", t("Upcoming")],
                      ["played", t("Played")],
                      ["weekend", t("Weekend")],
                    ] as [HistoryFilter, string][]
                  ).map(([key, label]) => (
                    <button key={key} type="button" aria-pressed={historyFilter === key} onClick={() => setHistoryFilter(key)}>
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <p className="pk-pro__note">
                {historyFilter === "all"
                  ? t(`${stats.history.length} game${stats.history.length === 1 ? "" : "s"} on record`)
                  : t(`1 filter active, ${historyShown.length} game${historyShown.length === 1 ? "" : "s"} shown`)}
              </p>
              {historyShown.length > 0 ? (
                <div className="pk-mt-hist">
                  <MatchRows rows={historyShown.slice(0, 6)} />
                </div>
              ) : (
                <div className="pk-pro__empty">
                  <span className="pk-pro__emptyicon">
                    <Trophy className="h-6 w-6" aria-hidden />
                  </span>
                  <b>{t("No games on record yet")}</b>
                  <p>{t("Book a field or join a group, and every match you play lands here with the pitch, the time and who played.")}</p>
                  <Link href="/fields" className="pk-btn pk-btn--secondary pk-btn--sm">
                    {t("Browse fields")}
                  </Link>
                </div>
              )}
            </section>
          </div>
        </>
      )}

      {tab === "awards" && (
        <AwardsCard list={achievements} open={awardsOpen} onToggle={() => setAwardsOpen((v) => !v)} />
      )}

      {tab === "games" && (
        <GamesCard history={stats.history} filter={gameFilter} onFilter={setGameFilter} />
      )}

      {tab === "stats" && (
        <section className="pk-pro__card" aria-labelledby="pro-played">
          <DisplayTitle as="h3" id="pro-played" text={t("Games played")} className="pk-pro__h3" />
          <div className="pk-pro__played">
            {played.map(([label, n]) => (
              <div key={label}>
                <b>{n}</b>
                <small>{label}</small>
              </div>
            ))}
          </div>
        </section>
      )}
      {tab === "stats" && (
        <div className="pk-grid pk-grid--stats">
          <RecordCard stats={stats} />
          <PaymentsCard rows={stats.transactions} />
          <ConsistencyCard stats={stats} />
        </div>
      )}

      {tab === "friends" && (
        <section className="pk-card">
          <div className="pk-pf__friends-head">
            <div>
              <p className="pk-pf__friends-n">{t(friendCount === 1 ? "1 friend" : `${friendCount} friends`)}</p>
              <p className="pk-pf__friends-sub">
                {friends.incoming.length > 0
                  ? t(friends.incoming.length === 1 ? "1 request waiting on you" : `${friends.incoming.length} requests waiting on you`)
                  : friends.outgoing.length > 0
                    ? t(friends.outgoing.length === 1 ? "1 request sent" : `${friends.outgoing.length} requests sent`)
                    : t("Find players by name or @username")}
              </p>
            </div>
            <Link href="/network?view=friends" className="pk-btn pk-btn--primary pk-btn--sm">
              {t("Open Friends")} <span aria-hidden>→</span>
            </Link>
          </div>
          {friends.incoming.length > 0 && (
            <div className="pk-friends">
              {friends.incoming.map(({ friendship, player }) => (
                <FriendRow key={friendship.id} player={player}>
                  <FriendButton otherId={player.id} state="incoming" friendshipId={friendship.id} />
                </FriendRow>
              ))}
            </div>
          )}
          {friends.friends.length > 0 && (
            <div className="pk-friends">
              {friends.friends.slice(0, 5).map(({ friendship, player }) => (
                <FriendRow key={friendship.id} player={player}>
                  <MessageButton otherId={player.id} className="pk-btn pk-btn--secondary pk-btn--sm" />
                </FriendRow>
              ))}
            </div>
          )}
        </section>
      )}

      {tab === "clubs" && <ClubsCard stats={stats} />}

      {editing && <EditProfileModal profile={profile} onClose={() => setEditing(false)} />}
    </PlayerShell>
  );
}

/** One measured bar: a tinted chip, the fill, its label and the value. */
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

function PaymentsCard({ rows }: { rows: TransactionRow[] }) {
  const { lang, t } = useLanguage();
  const [kind, setKind] = useState<"all" | TransactionRow["kind"]>("all");
  const shown = kind === "all" ? rows : rows.filter((r) => r.kind === kind);
  const paid = rows.filter((r) => r.status === "paid").reduce((n, r) => n + r.amount, 0);
  const owed = rows.filter((r) => r.status === "unpaid").reduce((n, r) => n + r.amount, 0);
  const month = (iso: string) =>
    new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", {
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
  const badge = (status: TransactionRow["status"]) =>
    status === "paid" ? (
      <span className="pk-badge pk-badge--success">{t("Paid")}</span>
    ) : status === "unpaid" ? (
      <span className="pk-badge pk-badge--warning">{t("Unpaid")}</span>
    ) : status === "partially_paid" ? (
      <span className="pk-badge pk-badge--warning">{t("Part paid")}</span>
    ) : status === "cancelled" ? (
      <span className="pk-badge pk-badge--muted">{t("Cancelled")}</span>
    ) : status === "refunded" ? (
      <span className="pk-badge pk-badge--muted">{t("Refunded")}</span>
    ) : (
      <span className="pk-badge pk-badge--muted">{t("Waived")}</span>
    );
  const filters: [typeof kind, string][] = [
    ["all", t("All")],
    ["dues", t("Dues")],
    ["booking", t("Bookings")],
  ];
  return (
    <section className="pk-card">
      <div className="pk-card__head" style={{ marginBottom: "0.75rem" }}>
        <span className="pk-card__icon">
          <Wallet className="h-3.5 w-3.5" />
        </span>
        <div>
          <h2 className="pk-card__title">{t("Payments and transactions")}</h2>
          <p className="pk-card__desc">{t("Your dues and bookings. Only you and Kuas Meda admins see this.")}</p>
        </div>
      </div>
      <div className="pk-pay__totals">
        <div>
          <small>{t("Paid")}</small>
          <b>{formatBirr(paid)}</b>
        </div>
        <div className={owed > 0 ? "is-owed" : undefined}>
          <small>{t("Still owed")}</small>
          <b>{formatBirr(owed)}</b>
        </div>
      </div>
      {rows.length > 0 && (
        <div className="pk-fb__chips pk-pay__filters" role="group" aria-label={t("Show")}>
          {filters.map(([key, label]) => (
            <button key={key} type="button" className={cn("pk-fb__chip", kind === key && "is-on")} aria-pressed={kind === key} onClick={() => setKind(key)}>
              {label}
            </button>
          ))}
        </div>
      )}
      {shown.length ? (
        <div className="pk-table--pay">
          <div className="pk-table__head">
            <span>{t("Date")}</span>
            <span>{t("What")}</span>
            <span>{t("Amount")}</span>
            <span className="text-right">{t("Status")}</span>
          </div>
          {shown.map((r, i) => (
            <div key={r.id} className="pk-table__row pk-table__row--live" style={{ animationDelay: `${Math.min(i, 8) * 0.06}s` }}>
              <span>{dateLabel(r.date, lang)}</span>
              <span className="pk-pay__what">
                {r.title}
                <small>
                  {r.kind === "dues"
                    ? t(`Monthly dues · ${month(r.period)}`)
                    : t(`Booking · ${dateLabel(r.period, lang)}${r.time ? ` ${r.time}` : ""}`)}
                </small>
              </span>
              <span>{formatBirr(r.amount)}</span>
              <span className="text-right">{badge(r.status)}</span>
            </div>
          ))}
        </div>
      ) : (
        <div className="pk-empty pk-empty--soft">
          <p>{rows.length ? t("Nothing of this kind yet.") : t("No payments yet. Dues and bookings show here.")}</p>
        </div>
      )}
    </section>
  );
}

function ConsistencyCard({ stats }: { stats: PlayerStats }) {
  const { t } = useLanguage();
  const streak = weeklyStreak(stats.history, todayInAddis());
  const onTime = Math.round((stats.matchesPlayed * stats.attendancePct) / 100);
  const missed = stats.history.filter((m) => m.status === "removed").length;
  return (
    <section className="pk-card">
      <div className="pk-card__head" style={{ marginBottom: "0.5rem" }}>
        <span className="pk-card__iconbig pk-card__iconbig--emerald">
          <Zap className="h-5 w-5" />
        </span>
        <h2 className="pk-card__title">{t("Consistency")}</h2>
      </div>
      <div className="pk-rates pk-rates--card">
        <RateRow
          icon={<Clock3 className="h-[15px] w-[15px]" />}
          label={t("Attendance on time")}
          value={`${stats.attendancePct}%`}
          width={stats.attendancePct}
          color="#16a34a"
          tint="rgba(22, 163, 74, 0.13)"
          delay={0.1}
        />
        <RateRow
          icon={<Zap className="h-[15px] w-[15px]" />}
          label={t("Weekly streak")}
          value={t(`${streak} weeks`)}
          width={Math.min(100, streak * 25)}
          color="#34d399"
          tint="rgba(52, 211, 153, 0.13)"
          delay={0.19}
        />
        <RateRow
          icon={<Check className="h-[15px] w-[15px]" />}
          label={t("On time arrivals")}
          value={t(`${onTime} of ${stats.matchesPlayed}`)}
          width={stats.attendancePct}
          color="#60a5fa"
          tint="rgba(96, 165, 250, 0.13)"
          delay={0.28}
        />
        <RateRow
          icon={<X className="h-[15px] w-[15px]" />}
          label={t("Missed games")}
          value={String(missed)}
          width={pct(missed, stats.history.length)}
          color="#fbbf24"
          tint="rgba(251, 191, 36, 0.13)"
          delay={0.37}
        />
        <RateRow
          icon={<Coins className="h-[15px] w-[15px]" />}
          label={t("Dues paid to date")}
          value={formatBirr(stats.totalSpent)}
          width={100}
          color="#059669"
          tint="rgba(5, 150, 105, 0.13)"
          delay={0.46}
        />
      </div>
    </section>
  );
}

function ClubsCard({ stats }: { stats: PlayerStats }) {
  const { lang, t } = useLanguage();
  const fields = fieldsPlayed(stats.history);
  return (
    <section className="pk-card">
      <h2 className="pk-subtitle">{t("Your groups")}</h2>
      {stats.memberships.length ? (
        <div className="pk-clubs">
          {stats.memberships.map((g) => (
            <Link key={g.groupId} href={`/groups/${g.groupId}`} className="pk-club">
              <span className="pk-club__icon">
                <Users className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="pk-club__name">{g.title}</p>
                <p className="pk-club__meta">
                  {t(`${g.players} players`)} · {g.fieldName} · {g.subCity}
                </p>
              </div>
              <span className="pk-badge pk-badge--muted">
                {g.captain ? t("Owner") : t("Member")}
              </span>
            </Link>
          ))}
        </div>
      ) : (
        <div className="pk-empty">
          <p className="pk-empty__title">{t("No groups yet")}</p>
          <p className="pk-empty__sub">{t("Join a group to see it here.")}</p>
          <Link href="/groups" className="pk-btn pk-btn--primary pk-btn--sm">
            {t("Find groups")}
          </Link>
        </div>
      )}

      <h2 className="pk-subtitle">{t("Fields you play")}</h2>
      {fields.length ? (
        <div className="pk-pitches">
          {fields.map((f, i) => (
            <Link key={f.fieldId} href={`/fields/${f.fieldId}`} className="pk-pitch" style={{ animationDelay: `${0.1 + i * 0.09}s` }}>
              <div className="pk-pitch__art">
                {stats.fieldCovers[f.fieldId] && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={stats.fieldCovers[f.fieldId]} alt="" />
                )}
                <span className="pk-pitch__visits">{t(`${f.visits} visits`)}</span>
                <div className="pk-pitch__caption">
                  <p>{f.name}</p>
                  <p>
                    <MapPin className="h-[11px] w-[11px]" />
                    {t(`${f.subCity} sub city`)}
                  </p>
                </div>
              </div>
              <div className="pk-pitch__foot">
                <span>{f.groups.join(" · ")}</span>
                <span>{t(`Last: ${dateLabel(f.last, lang)}`)}</span>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="pk-empty pk-empty--soft">
          <p>{t("Join a group to see it here.")}</p>
        </div>
      )}
    </section>
  );
}
