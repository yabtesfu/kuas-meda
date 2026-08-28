"use client";

// ---------------------------------------------------------------------------
// Player overview, built from the "Player Overview" artboard.
//
// Reading down: an Anton greeting with the day's controls, four gradient
// counters, the season chart paired with the group we want them to join, three
// rings and a standing invitation to play tonight, then their stories.
//
// Every number is real. Where the artboard drew a decorative progress strip
// under a counter, the strip below carries a measurement, and the comment on
// each one says which.
// ---------------------------------------------------------------------------

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CalendarDays,
  ChevronDown,
  Globe,
  RefreshCw,
  ShieldCheck,
  Trophy,
  Wallet,
} from "lucide-react";
import { LogoMark } from "@/components/logo";
import {
  PlayerShell,
  PlayerPageHead,
  PlayerFootNote,
} from "@/components/player/player-shell";
import { StoryRail } from "@/components/player/player-stories";
import { useLanguage } from "@/lib/i18n";
import { formatBirr } from "@/lib/utils";
import type { FeaturedGroup, PlayerStats } from "@/lib/data/player";
import type { Profile, Story } from "@/types/database";

/** Percentage, clamped and rounded, safe when the denominator is zero. */
const pct = (part: number, whole: number) =>
  whole <= 0 ? 0 : Math.max(0, Math.min(100, Math.round((part / whole) * 100)));

export default function PlayerDashboard({
  profile,
  stats,
  featured,
  stories,
}: {
  profile: Profile;
  stats: PlayerStats;
  featured: FeaturedGroup | null;
  stories: Story[];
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

  const rel = Math.max(0, Math.min(100, profile.reliability_score));
  const seasonSpend = stats.seasonSpend.reduce((a, b) => a + b, 0);
  const weeksPlayed = stats.seasonMatches.filter((n) => n > 0).length;

  return (
    <PlayerShell
      profile={profile}
      duesOwed={stats.duesOwed}
      notifCount={stats.notifCount}
      title="Overview"
      titleAm="አጠቃላይ እይታ"
      search
      promo
      dues={false}
      chip="hello"
      themeControl="switch"
      settings
    >
      <div className="pk-ovwrap">
      <div className="pk-ovmain">
      <PlayerPageHead
        title={`${greetWord}, ${firstName}!`}
        actions={
          <>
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
            <Link href="/groups" className="pk-ghostbtn">
              {t("All groups", "ሁሉም ቡድኖች")}
              <ChevronDown className="h-3.5 w-3.5" />
            </Link>
          </>
        }
      />

      {/* ---- four counters ---- */}
      <div className="pk-tiles">
        <Tile
          tone="pitch"
          icon={<Trophy className="h-[18px] w-[18px]" />}
          value={String(stats.matchesPlayed)}
          label={t("Matches played", "የተጫወቷቸው ጨዋታዎች")}
          /* Strip: how many of the last 12 weeks they turned out at all. */
          fill={pct(weeksPlayed, stats.seasonMatches.length)}
        />
        <Tile
          tone="teal"
          icon={<ShieldCheck className="h-[18px] w-[18px]" />}
          value={`${stats.attendancePct}%`}
          label={t("Attendance on time", "በሰዓቱ መገኘት")}
          /* Strip: the score itself. */
          fill={stats.attendancePct}
        />
        <Tile
          tone="navy"
          icon={<Wallet className="h-[18px] w-[18px]" />}
          value={formatBirr(stats.totalSpent)}
          label={t("Total spent", "ጠቅላላ ወጪ")}
          /* Strip: the share of everything they have ever paid that fell in this season. */
          fill={pct(seasonSpend, stats.totalSpent)}
        />
        <Tile
          tone="mint"
          icon={<Wallet className="h-[18px] w-[18px]" />}
          value={formatBirr(stats.duesOwed)}
          label={t("Dues owed", "ያለብዎት ክፍያ")}
          /* Strip: the share of every due raised against them that is settled. */
          fill={stats.paymentsPct}
        />
      </div>

      {/* ---- season chart + the group to join ---- */}
      <div className="pk-chartrow">
        <SeasonChart matches={stats.seasonMatches} spend={stats.seasonSpend} />

        <section className="pk-featured">
          <h3 className="pk-featured__title">{t("Featured group", "የተመረጠ ቡድን")}</h3>
          <div className="pk-featured__rings">
            <span />
            <span />
            <span />
            <span className="pk-featured__core">
              <LogoMark className="h-10 w-10" idPrefix="pk-featured" />
            </span>
          </div>
          {featured ? (
            <>
              <p className="pk-featured__name">{featured.title}</p>
              <p className="pk-featured__meta">
                {t(
                  `${featured.players} of ${featured.maxPlayers} players`,
                  `${featured.players} ከ${featured.maxPlayers} ተጫዋቾች`,
                )}{" "}
                · {featured.fieldName} · {featured.subCity}
              </p>
              <p className="pk-featured__meta">
                {new Date(`${featured.date}T12:00:00Z`).toLocaleDateString(
                  lang === "am" ? "am-ET" : "en-US",
                  { month: "short", day: "numeric", timeZone: "UTC" },
                )}{" "}
                · {featured.start.slice(0, 5)} {t("to", "እስከ")} {featured.end.slice(0, 5)} ·{" "}
                {formatBirr(featured.price)}
              </p>
              <Link href={`/groups/${featured.id}`} className="pk-btn pk-btn--primary pk-featured__cta">
                {t("Join group", "ቡድን ይቀላቀሉ")}
              </Link>
            </>
          ) : (
            <>
              <p className="pk-featured__name">{t("Nothing open right now", "አሁን ክፍት የለም")}</p>
              <p className="pk-featured__meta">
                {t(
                  "Every open group either has you in it or is full. New slots go up daily.",
                  "እያንዳንዱ ክፍት ቡድን እርስዎን ይዟል ወይም ሞልቷል። አዲስ ቦታዎች በየቀኑ ይወጣሉ።",
                )}
              </p>
              <Link href="/fields" className="pk-btn pk-btn--primary pk-featured__cta">
                {t("Browse fields", "ሜዳዎችን ይመልከቱ")}
              </Link>
            </>
          )}
        </section>
      </div>

      </div>

      <aside className="pk-ovside">
        <StoryRail stories={stories} />
      {/* ---- rings + tonight, stacked under the stories ---- */}
      <div className="pk-sidecards">
        <Ring
          value={rel}
          color="var(--kx-pitch-light)"
          title={t("Reliability", "ታማኝነት")}
          sub={
            stats.matchesPlayed > 0
              ? t(
                  `${Math.round((stats.matchesPlayed * rel) / 100)} of ${stats.matchesPlayed} on time`,
                  `ከ${stats.matchesPlayed} ${Math.round((stats.matchesPlayed * rel) / 100)} በሰዓቱ`,
                )
              : t("New player", "አዲስ ተጫዋች")
          }
        />
        <Ring
          value={stats.attendancePct}
          color="#2dd4bf"
          title={t("Attendance", "መገኘት")}
          sub={t("Rated by your team mates", "በቡድን አጋሮችዎ የተሰጠ")}
        />
        <Ring
          value={stats.paymentsPct}
          color="#34d399"
          title={t("Payments on time", "በሰዓቱ ክፍያ")}
          sub={
            stats.unpaidCount > 0
              ? t(
                  `${stats.unpaidCount} still open`,
                  `${stats.unpaidCount} አሁንም ክፍት`,
                )
              : t("Every due settled", "እያንዳንዱ ክፍያ ተከፍሏል")
          }
        />

        <Link href="/groups" className="pk-tonight">
          <span className="pk-tonight__icon">
            <Globe className="h-[22px] w-[22px]" />
          </span>
          <span>
            <span className="pk-tonight__title">{t("Find a game tonight", "ዛሬ ማታ ጨዋታ ያግኙ")}</span>
            <span className="pk-tonight__sub">
              {t("Open groups near you have free slots.", "በአቅራቢያዎ ያሉ ክፍት ቡድኖች ነጻ ቦታ አላቸው።")}
            </span>
          </span>
          <ArrowRight className="pk-tonight__arrow h-[18px] w-[18px]" strokeWidth={2.5} />
        </Link>
      </div>
      </aside>
      </div>

      <PlayerFootNote />
    </PlayerShell>
  );
}

/** One of the four gradient counters. */
function Tile({
  tone,
  icon,
  value,
  label,
  fill,
}: {
  tone: "pitch" | "teal" | "navy" | "mint";
  icon: React.ReactNode;
  value: string;
  label: string;
  fill: number;
}) {
  return (
    <div className={`pk-tile pk-tile--${tone}`}>
      <span className="pk-tile__icon">{icon}</span>
      <p className="pk-tile__value">{value}</p>
      <p className="pk-tile__label">{label}</p>
      <div className="pk-tile__strip">
        <div style={{ width: `${Math.max(0, Math.min(100, fill))}%` }} />
      </div>
    </div>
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
        <h3 className="pk-card__title">{t("Season activity", "የወቅቱ እንቅስቃሴ")}</h3>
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

/** A donut and its caption. */
function Ring({
  value,
  color,
  title,
  sub,
}: {
  value: number;
  color: string;
  title: string;
  sub: string;
}) {
  const C = 2 * Math.PI * 26;
  const shown = Math.max(0, Math.min(100, value));
  return (
    <section className="pk-ringcard">
      <div className="pk-ringcard__dial">
        <svg viewBox="0 0 64 64" width={64} height={64} aria-hidden>
          <circle cx={32} cy={32} r={26} fill="none" stroke="var(--pk-track)" strokeWidth={6} />
          <circle
            cx={32}
            cy={32}
            r={26}
            fill="none"
            stroke={color}
            strokeWidth={6}
            strokeLinecap="round"
            strokeDasharray={`${((C * shown) / 100).toFixed(1)} ${C.toFixed(1)}`}
            transform="rotate(-90 32 32)"
          />
        </svg>
        <span>{shown}%</span>
      </div>
      <div>
        <p className="pk-ringcard__title">{title}</p>
        <p className="pk-ringcard__sub">{sub}</p>
      </div>
    </section>
  );
}
