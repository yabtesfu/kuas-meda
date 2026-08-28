"use client";

import Link from "next/link";
import { CalendarDays, Clock3, MapPin, ShieldCheck, Trophy, Users } from "lucide-react";
import {
  PlayerShell,
  PlayerPageHead,
  PlayerFootNote,
} from "@/components/player/player-shell";
import { MatchHistoryTable, matchDateLabel } from "@/components/player/match-history";
import { useLanguage } from "@/lib/i18n";
import { formatBirr } from "@/lib/utils";
import type { PlayerStats } from "@/lib/data/player";
import type { Profile } from "@/types/database";

export default function MatchesClient({
  profile,
  stats,
}: {
  profile: Profile;
  stats: PlayerStats;
}) {
  const { lang, t } = useLanguage();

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
          <div className="pk-tile__strip">
            <div style={{ width: stats.upcoming.length > 0 ? "100%" : "0%" }} />
          </div>
        </div>
        <div className="pk-tile pk-tile--pitch">
          <span className="pk-tile__icon">
            <Trophy className="h-[18px] w-[18px]" />
          </span>
          <p className="pk-tile__value">{stats.matchesPlayed}</p>
          <p className="pk-tile__label">{t("Matches played", "የተጫወቷቸው ጨዋታዎች")}</p>
          <div className="pk-tile__strip">
            <div
              style={{
                width: `${stats.history.length ? Math.round((100 * stats.matchesPlayed) / stats.history.length) : 0}%`,
              }}
            />
          </div>
        </div>
        <div className="pk-tile pk-tile--navy">
          <span className="pk-tile__icon">
            <MapPin className="h-[18px] w-[18px]" />
          </span>
          <p className="pk-tile__value">{stats.fieldsVisited}</p>
          <p className="pk-tile__label">{t("Fields visited", "የጎበኟቸው ሜዳዎች")}</p>
          <div className="pk-tile__strip">
            <div
              style={{
                width: `${stats.matchesPlayed ? Math.round((100 * stats.fieldsVisited) / stats.matchesPlayed) : 0}%`,
              }}
            />
          </div>
        </div>
        <div className="pk-tile pk-tile--mint">
          <span className="pk-tile__icon">
            <ShieldCheck className="h-[18px] w-[18px]" />
          </span>
          <p className="pk-tile__value">{stats.attendancePct}%</p>
          <p className="pk-tile__label">{t("Attendance on time", "በሰዓቱ መገኘት")}</p>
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
          <span className="pk-card__meta">{stats.upcoming.length}</span>
        </div>
        {stats.upcoming.length === 0 ? (
          <div className="pk-empty">
            <p className="pk-empty__title">{t("Nothing booked yet", "ገና የተያዘ ነገር የለም")}</p>
            <p className="pk-empty__sub">
              {t("Join an open group and it will show up here.", "ክፍት ቡድን ይቀላቀሉ እና እዚህ ይታያል።")}
            </p>
            <Link href="/groups" className="pk-btn pk-btn--primary" style={{ fontSize: "0.82rem" }}>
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
                <p className="m-0 text-[0.95rem] font-bold text-[var(--pk-ink-2)]">{m.title}</p>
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
