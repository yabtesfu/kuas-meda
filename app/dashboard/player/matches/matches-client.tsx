"use client";

import Link from "next/link";
import { CalendarDays, Clock3, MapPin, ShieldCheck, Trophy, Users } from "lucide-react";
import {
  PlayerShell,
  PlayerPageHead,
  PlayerFootNote,
} from "@/components/player/player-shell";
import { MatchHistoryTable, matchDateLabel } from "@/components/player/match-history";
import { addDays, todayInAddis } from "@/lib/fields/availability";
import { useLanguage } from "@/lib/i18n";
import { formatBirr } from "@/lib/utils";
import type { PlayerStats } from "@/lib/data/player";
import type { Profile } from "@/types/database";

/** Percentage, clamped and rounded, safe when the denominator is zero. */
const pct = (part: number, whole: number) =>
  whole <= 0 ? 0 : Math.max(0, Math.min(100, Math.round((part / whole) * 100)));

export default function MatchesClient({
  profile,
  stats,
}: {
  profile: Profile;
  stats: PlayerStats;
}) {
  const { lang, t } = useLanguage();

  const weekEnd = addDays(todayInAddis(), 7);
  const thisWeek = stats.upcoming.filter((m) => m.date < weekEnd).length;

  return (
    <PlayerShell
      profile={profile}
      duesOwed={stats.duesOwed}
      notifCount={stats.notifCount}
      title="Matches"
      titleAm="ጨዋታዎች"
    >
      <PlayerPageHead
        title={t("Matches", "ጨዋታዎች")}
        actions={
          <Link href="/groups" className="pk-ghostbtn">
            <Users className="h-3.5 w-3.5" />
            {t("Find a game", "ጨዋታ ያግኙ")}
          </Link>
        }
      />

      <div className="pk-tiles">
        <div className="pk-tile pk-tile--teal">
          <span className="pk-tile__icon">
            <Clock3 className="h-[18px] w-[18px]" />
          </span>
          <p className="pk-tile__value">{stats.upcoming.length}</p>
          <p className="pk-tile__label">{t("Coming up", "መጪ")}</p>
          {/* Strip: how much of what is booked falls inside the next seven days. */}
          <div className="pk-tile__strip">
            <div style={{ width: `${pct(thisWeek, stats.upcoming.length)}%` }} />
          </div>
        </div>
        <div className="pk-tile pk-tile--pitch">
          <span className="pk-tile__icon">
            <Trophy className="h-[18px] w-[18px]" />
          </span>
          <p className="pk-tile__value">{stats.matchesPlayed}</p>
          <p className="pk-tile__label">{t("Matches played", "የተጫወቷቸው ጨዋታዎች")}</p>
          {/* Strip: played games as a share of every game on record. */}
          <div className="pk-tile__strip">
            <div style={{ width: `${pct(stats.matchesPlayed, stats.history.length)}%` }} />
          </div>
        </div>
        <div className="pk-tile pk-tile--navy">
          <span className="pk-tile__icon">
            <MapPin className="h-[18px] w-[18px]" />
          </span>
          <p className="pk-tile__value">{stats.fieldsVisited}</p>
          <p className="pk-tile__label">{t("Fields visited", "የጎበኟቸው ሜዳዎች")}</p>
          {/* Strip: distinct fields against games played, so a full bar means a new pitch every time. */}
          <div className="pk-tile__strip">
            <div style={{ width: `${pct(stats.fieldsVisited, stats.matchesPlayed)}%` }} />
          </div>
        </div>
        <div className="pk-tile pk-tile--mint">
          <span className="pk-tile__icon">
            <ShieldCheck className="h-[18px] w-[18px]" />
          </span>
          <p className="pk-tile__value">{stats.attendancePct}%</p>
          <p className="pk-tile__label">{t("Attendance on time", "በሰዓቱ መገኘት")}</p>
          {/* Strip: the score itself. */}
          <div className="pk-tile__strip">
            <div style={{ width: `${stats.attendancePct}%` }} />
          </div>
        </div>
      </div>

      <section className="pk-card">
        <div className="pk-card__head pk-card__head--between">
          <div>
            <span className="pk-card__icon">
              <Clock3 className="h-3.5 w-3.5" />
            </span>
            <h2 className="pk-card__title">{t("Upcoming", "መጪ")}</h2>
          </div>
          <span className="pk-card__meta">
            {t(`${stats.upcoming.length} booked`, `${stats.upcoming.length} ተይዘዋል`)}
          </span>
        </div>
        {stats.upcoming.length === 0 ? (
          <div className="pk-empty">
            <p className="pk-empty__title">{t("Nothing booked yet", "ገና የተያዘ ነገር የለም")}</p>
            <p className="pk-empty__sub">
              {t("Join an open group and it will show up here.", "ክፍት ቡድን ይቀላቀሉ እና እዚህ ይታያል።")}
            </p>
            <Link href="/groups" className="pk-btn pk-btn--primary pk-btn--sm">
              {t("Find a game", "ጨዋታ ያግኙ")}
            </Link>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {stats.upcoming.map((m) => (
              <Link
                key={m.id}
                href={`/groups/${m.id}`}
                className="rounded-[1rem] border border-[var(--pk-line)] bg-[var(--pk-input)] p-4 no-underline transition-colors hover:border-[rgba(34,197,94,.4)]"
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="m-0 text-[0.95rem] font-bold text-[var(--pk-ink-2)]">{m.title}</p>
                  {m.date < weekEnd && (
                    <span className="pk-badge pk-badge--info">{t("This week", "በዚህ ሳምንት")}</span>
                  )}
                </div>
                <p className="m-0 mt-1 flex items-center gap-1.5 text-[0.8rem] text-[var(--pk-muted)]">
                  <MapPin className="h-3.5 w-3.5" /> {m.fieldName} · {m.subCity}
                </p>
                <p className="m-0 mt-1 flex items-center gap-1.5 text-[0.8rem] text-[var(--pk-muted)]">
                  <CalendarDays className="h-3.5 w-3.5" /> {matchDateLabel(m, lang)}
                </p>
                <p className="m-0 mt-2 text-[0.85rem] font-bold text-[var(--pk-green)]">
                  {formatBirr(m.price)}{" "}
                  <span className="font-medium text-[var(--pk-faint)]">{t("per player", "በተጫዋች")}</span>
                </p>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="pk-card">
        <div className="pk-card__head" style={{ marginBottom: "0.75rem" }}>
          <span className="pk-card__icon">
            <CalendarDays className="h-3.5 w-3.5" />
          </span>
          <div>
            <h2 className="pk-card__title">{t("Match history", "የጨዋታ ታሪክ")}</h2>
            <p className="pk-card__desc">
              {t("Every game you have been part of, newest first.", "የተሳተፉባቸው ሁሉም ጨዋታዎች፣ አዲሱ መጀመሪያ።")}
            </p>
          </div>
        </div>
        <MatchHistoryTable rows={stats.history} />
      </section>

      <PlayerFootNote />
    </PlayerShell>
  );
}
