"use client";

// ---------------------------------------------------------------------------
// Player overview - a transcription of the "Player Overview" artboard: hero
// banner with avatar, rating badge, welcome + reliability meter; a floating
// stats bar (matches / attendance / groups / total spent); then About,
// Spending (week / all sparkline) and Activity (8-week bars) cards.
// ---------------------------------------------------------------------------

import Link from "next/link";
import { useState } from "react";
import { BarChart3, Check, Star, UserRound, Wallet } from "lucide-react";
import { PlayerShell, HeroSparks } from "@/components/player/player-shell";
import { useLanguage } from "@/lib/i18n";
import { formatBirr, initials as toInitials } from "@/lib/utils";
import type { PlayerStats } from "@/lib/data/player";
import type { Profile } from "@/types/database";

export default function PlayerDashboard({
  profile,
  stats,
}: {
  profile: Profile;
  stats: PlayerStats;
}) {
  const { t } = useLanguage();
  const [range, setRange] = useState<"week" | "all">("week");

  const handle = profile.username ? `@${profile.username}` : profile.full_name;
  const initials = toInitials(profile.full_name);
  const rel = Math.max(0, Math.min(100, profile.reliability_score));
  const onTime = Math.round((stats.matchesPlayed * stats.attendancePct) / 100);

  // Spending sparkline: 8 points over a 300x110 box, the latest full point dotted.
  const vals = range === "week" ? stats.spendWeek : stats.spendAll;
  const maxV = Math.max(...vals, 1);
  const pts = vals.map((v, i) => [12 + i * (276 / 7), 100 - (v / maxV) * 74] as const);
  const line = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const li = Math.max(0, vals.length - 2);
  const [dotX, dotY] = pts[li];
  const total = vals.reduce((a, b) => a + b, 0);

  const maxM = Math.max(...stats.activity, 1);
  const matchTotal = stats.activity.reduce((a, b) => a + b, 0);

  return (
    <PlayerShell profile={profile} duesOwed={stats.duesOwed} notifCount={stats.notifCount} search promo>
      {/* ---- hero ---- */}
      <section className="pk-hero">
        {profile.cover_url && (
          <div className="pk-hero__cover">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={profile.cover_url} alt="" />
          </div>
        )}
        <div className="pk-hero__shade" />
        <HeroSparks />

        <div className="pk-hero__row">
          <div className="pk-avatar">
            <div className="pk-avatar__ring">
              <div className="pk-avatar__inner">
                {profile.avatar_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={profile.avatar_url} alt="" />
                ) : (
                  initials
                )}
              </div>
            </div>
            <span className="pk-avatar__badge">
              <Star className="h-2.5 w-2.5 fill-[#fbbf24] text-[#fbbf24]" />
              {profile.rating.toFixed(1)}
            </span>
          </div>

          <div>
            <p className="pk-hero__eyebrow">{t("Welcome back", "እንኳን ደህና መጡ")}</p>
            <div className="pk-hero__namerow">
              <h1 className="pk-hero__name">{handle}</h1>
              <span className="pk-verified">
                <Check className="h-[11px] w-[11px]" strokeWidth={3} />
              </span>
            </div>
            <p className="pk-hero__sub">
              {profile.full_name} · {t("Player", "ተጫዋች")}
            </p>
          </div>

          <div className="pk-rel">
            <div className="pk-rel__top">
              <p className="pk-rel__title">{t("Reliability", "ታማኝነት")}</p>
              <span className="pk-rel__frac">
                {stats.matchesPlayed > 0
                  ? t(`${onTime}/${stats.matchesPlayed} on time`, `${onTime}/${stats.matchesPlayed} በሰዓቱ`)
                  : t("New player", "አዲስ ተጫዋች")}
              </span>
            </div>
            <div className="pk-rel__bar">
              <div className="pk-rel__fill" style={{ width: `${rel}%` }} />
              <span className="pk-rel__dot" style={{ left: `${rel}%` }} />
            </div>
            <div className="pk-rel__foot">
              <span className="pk-rel__hint">{t("On time record", "የሰዓት መዝገብ")}</span>
              <span className="pk-rel__value">{rel}%</span>
            </div>
          </div>
        </div>

        <div className="pk-herostats">
          <div className="pk-stats">
            <div className="pk-stat">
              <p className="pk-stat__label">{t("Matches", "ጨዋታዎች")}</p>
              <p className="pk-stat__value">{stats.matchesPlayed}</p>
            </div>
            <div className="pk-vsep" />
            <div className="pk-stat">
              <p className="pk-stat__label">{t("Attendance", "መገኘት")}</p>
              <p className="pk-stat__value pk-stat__value--green">{stats.attendancePct}%</p>
            </div>
            <div className="pk-vsep" />
            <div className="pk-stat">
              <p className="pk-stat__label">{t("Groups", "ቡድኖች")}</p>
              <p className="pk-stat__value">{stats.groupsJoined}</p>
            </div>
            <div className="pk-vsep" />
            <div className="pk-stat pk-stat--wide">
              <p className="pk-stat__label">{t("Total spent", "ጠቅላላ ወጪ")}</p>
              <p className="pk-stat__value">{formatBirr(stats.totalSpent)}</p>
            </div>
          </div>
        </div>
      </section>

      {/* ---- cards ---- */}
      <div className="pk-grid pk-grid--ov">
        <section className="pk-card">
          <div className="pk-card__head">
            <span className="pk-card__icon">
              <UserRound className="h-3.5 w-3.5" />
            </span>
            <h2 className="pk-card__title">{t("About", "ስለ እርስዎ")}</h2>
          </div>
          <p className="pk-card__body">
            {profile.bio?.trim() ||
              t(
                "Welcome to your player page on Kuas Meda, where your matches, reliability, and dues live in one place. Keep showing up on time and paying on time, and every group in Addis can see you are worth a slot.",
                "እንኳን ወደ የተጫዋች ገጽዎ በደህና መጡ። ጨዋታዎችዎ፣ ታማኝነትዎ እና ክፍያዎችዎ በአንድ ቦታ ይገኛሉ። በሰዓቱ ይገኙ፣ በሰዓቱ ይክፈሉ፤ በአዲስ አበባ ያለ እያንዳንዱ ቡድን ቦታ የሚገባዎት መሆኑን ያያል።",
              )}
          </p>
          <div className="pk-kv">
            <div>
              <p className="pk-kv__label">{t("Dues owed", "ያለብዎት ክፍያ")}</p>
              <p className="pk-kv__value" style={{ color: stats.duesOwed > 0 ? "#fbbf24" : "#34d399" }}>
                {formatBirr(stats.duesOwed)}
              </p>
            </div>
            <div className="pk-kv__sep" />
            <div>
              <p className="pk-kv__label">{t("Location", "አካባቢ")}</p>
              <p className="pk-kv__value">
                {stats.location
                  ? t(`${stats.location}, Addis Ababa`, `${stats.location}፣ አዲስ አበባ`)
                  : t("Addis Ababa", "አዲስ አበባ")}
              </p>
            </div>
          </div>
        </section>

        <section className="pk-card">
          <div className="pk-card__head">
            <span className="pk-card__icon">
              <Wallet className="h-3.5 w-3.5" />
            </span>
            <h2 className="pk-card__title">{t("Spending", "ወጪ")}</h2>
          </div>
          <div className="pk-seg">
            <button
              type="button"
              onClick={() => setRange("week")}
              className={`pk-seg__btn ${range === "week" ? "is-on" : ""}`}
            >
              {t("Week", "ሳምንት")}
            </button>
            <button
              type="button"
              onClick={() => setRange("all")}
              className={`pk-seg__btn ${range === "all" ? "is-on" : ""}`}
            >
              {t("All", "ሁሉም")}
            </button>
          </div>
          <div className="flex items-center justify-between gap-2">
            <p className="pk-headline">{formatBirr(total)}</p>
            {stats.duesOwed > 0 ? (
              <span className="pk-badge pk-badge--warning">
                {t(`${formatBirr(stats.duesOwed)} owed`, `${formatBirr(stats.duesOwed)} ያለብዎት`)}
              </span>
            ) : (
              <span className="pk-badge pk-badge--success">{t("All paid", "ሁሉም ተከፍሏል")}</span>
            )}
          </div>
          <svg viewBox="0 0 300 110" className="mt-2 block w-full" aria-hidden>
            <polyline
              points={line}
              fill="none"
              stroke="var(--kx-pitch-light)"
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx={dotX} cy={dotY} r={5} fill="#4ade80" stroke="var(--pk-card)" strokeWidth={3} />
            <text
              x={dotX}
              y={Math.max(12, dotY - 12)}
              textAnchor="middle"
              fill="var(--pk-muted)"
              fontSize={11}
              fontWeight={700}
            >
              {vals[li].toLocaleString("en-US")}
            </text>
          </svg>
          <div className="pk-axis">
            {vals.map((_, i) => (
              <span key={i}>{i + 1}</span>
            ))}
          </div>
        </section>

        <section className="pk-card">
          <div className="pk-card__head pk-card__head--between">
            <div>
              <span className="pk-card__icon">
                <BarChart3 className="h-3.5 w-3.5" />
              </span>
              <h2 className="pk-card__title">{t("Activity", "እንቅስቃሴ")}</h2>
            </div>
            <span className="pk-card__meta">{t("8 weeks", "8 ሳምንታት")}</span>
          </div>
          <p className="pk-headline pk-headline--big">
            {matchTotal} <span className="pk-headline__unit">{t("matches this season", "ጨዋታዎች በዚህ ወቅት")}</span>
          </p>
          <div className="pk-bars">
            {stats.activity.map((v, i) => {
              const last = i === stats.activity.length - 1;
              return (
                <div key={i} className="pk-bar">
                  <div
                    title={String(v)}
                    className={`pk-bar__fill ${last ? "is-last" : ""}`}
                    style={{ height: `${Math.max(8, Math.round((100 * v) / maxM))}%` }}
                  />
                  <span className={`pk-bar__n ${last ? "is-last" : ""}`}>{i + 1}</span>
                </div>
              );
            })}
          </div>
          <Link href="/dashboard/player/matches" className="pk-btn pk-btn--secondary pk-btn--block">
            {t("View match history", "የጨዋታ ታሪክ ይመልከቱ")}
          </Link>
        </section>
      </div>
    </PlayerShell>
  );
}
