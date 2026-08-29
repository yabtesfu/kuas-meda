"use client";

// Player matches, from the Player Matches artboard: four counters that open a
// sheet, the weekly calendar with the payments panel, then the full history.

import Link from "next/link";
import { useEffect, useState } from "react";
import { CalendarDays, Clock3, MapPin, ShieldCheck, Trophy, Users, X } from "lucide-react";
import { PlayerShell, PlayerPageHead } from "@/components/player/player-shell";
import { MatchHistoryTable, matchDateLabel } from "@/components/player/match-history";
import { MatchCalendar } from "@/components/player/match-calendar";
import { fieldsPlayed } from "@/components/player/record";
import { addDays, todayInAddis } from "@/lib/fields/availability";
import { useLanguage } from "@/lib/i18n";
import { formatBirr, hhmm } from "@/lib/utils";
import type { PlayerStats } from "@/lib/data/player";
import type { Profile } from "@/types/database";

type Sheet = "upcoming" | "played" | "fields";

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
  const { t } = useLanguage();
  const [sheet, setSheet] = useState<Sheet | null>(null);

  const weekEnd = addDays(todayInAddis(), 7);
  const thisWeek = stats.upcoming.filter((m) => m.date < weekEnd).length;

  return (
    <PlayerShell
      profile={profile}
      duesOwed={stats.duesOwed}
      notifCount={stats.notifCount}
      title="Matches"
      titleAm="ጨዋታዎች"
      search={false}
      dues
      chip="handle"
      themeControl="icon"
      settings={false}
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
        <button
          type="button"
          className="pk-tile pk-tile--btn pk-tile--sea"
          onClick={() => setSheet("upcoming")}
        >
          <span className="pk-tile__icon">
            <Clock3 className="h-[18px] w-[18px]" />
          </span>
          <p className="pk-tile__value">{stats.upcoming.length}</p>
          <p className="pk-tile__label">{t("Coming up", "የሚመጡ")}</p>
          {/* Strip: how much of what is booked falls inside the next seven days. */}
          <div className="pk-tile__strip">
            <div style={{ width: `${pct(thisWeek, stats.upcoming.length)}%` }} />
          </div>
        </button>
        <button
          type="button"
          className="pk-tile pk-tile--btn pk-tile--pitch"
          onClick={() => setSheet("played")}
        >
          <span className="pk-tile__icon">
            <Trophy className="h-[18px] w-[18px]" />
          </span>
          <p className="pk-tile__value">{stats.matchesPlayed}</p>
          <p className="pk-tile__label">{t("Matches played", "የተጫወቷቸው ጨዋታዎች")}</p>
          {/* Strip: played games as a share of every game on record. */}
          <div className="pk-tile__strip">
            <div style={{ width: `${pct(stats.matchesPlayed, stats.history.length)}%` }} />
          </div>
        </button>
        <button
          type="button"
          className="pk-tile pk-tile--btn pk-tile--ink"
          onClick={() => setSheet("fields")}
        >
          <span className="pk-tile__icon">
            <MapPin className="h-[18px] w-[18px]" />
          </span>
          <p className="pk-tile__value">{stats.fieldsVisited}</p>
          <p className="pk-tile__label">{t("Fields visited", "የጎበኟቸው ሜዳዎች")}</p>
          {/* Strip: distinct fields against games played, so a full bar means a new pitch every time. */}
          <div className="pk-tile__strip">
            <div style={{ width: `${pct(stats.fieldsVisited, stats.matchesPlayed)}%` }} />
          </div>
        </button>
        <div className="pk-tile pk-tile--emerald">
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

      <MatchCalendar matches={stats.history} dues={stats.dues} duesOwed={stats.duesOwed} />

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

      {sheet && <StatSheet kind={sheet} stats={stats} onClose={() => setSheet(null)} />}
    </PlayerShell>
  );
}

/** The sheet a counter opens: a gradient head and one row per match or field. */
function StatSheet({
  kind,
  stats,
  onClose,
}: {
  kind: Sheet;
  stats: PlayerStats;
  onClose: () => void;
}) {
  const { lang, t } = useLanguage();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const short = (iso: string) =>
    new Date(`${iso}T12:00:00Z`).toLocaleDateString(lang === "am" ? "am-ET" : "en-US", {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });

  let head: { grad: string; big: number; title: string; sub: string };
  let rows: { key: string; chip: string; chipBg: string; chipFg: string; a: string; b: string; c: string; d: string }[];

  if (kind === "upcoming") {
    head = {
      grad: "linear-gradient(140deg, #0d9488, #16a34a)",
      big: stats.upcoming.length,
      title: t("Coming up", "የሚመጡ"),
      sub: t("Your booked matches ahead", "ወደፊት ያስያዙት ጨዋታዎች"),
    };
    rows = stats.upcoming.map((m) => ({
      key: `${m.id}-${m.date}`,
      chip: short(m.date),
      chipBg: "rgba(34, 197, 94, 0.13)",
      chipFg: "var(--pk-green)",
      a: m.title,
      b: `${m.fieldName} · ${m.subCity}`,
      c: `${hhmm(m.start)} ${t("to", "እስከ")} ${hhmm(m.end)}`,
      d: formatBirr(m.price),
    }));
  } else if (kind === "played") {
    const played = stats.history.filter((m) => m.status === "attended");
    head = {
      grad: "linear-gradient(140deg, #16a34a, #22c55e)",
      big: played.length,
      title: t("Matches played", "የተጫወቷቸው ጨዋታዎች"),
      sub: t("Every match on your record", "በመዝገብዎ ላይ ያለ እያንዳንዱ ጨዋታ"),
    };
    rows = played.map((m, i) => ({
      key: `${m.id}-${m.date}`,
      chip: String(i + 1),
      chipBg: "rgba(34, 197, 94, 0.13)",
      chipFg: "var(--pk-green)",
      a: m.title,
      b: `${m.fieldName} · ${m.subCity}`,
      c: matchDateLabel(m, lang),
      d: formatBirr(m.price),
    }));
  } else {
    const fields = fieldsPlayed(stats.history);
    head = {
      grad: "linear-gradient(150deg, #101b36, #0b1220)",
      big: fields.length,
      title: t("Fields visited", "የጎበኟቸው ሜዳዎች"),
      sub: t("Pitches you have played on", "የተጫወቱባቸው ሜዳዎች"),
    };
    rows = fields.map((f) => ({
      key: f.fieldId,
      chip: f.name.slice(0, 2).toUpperCase(),
      chipBg: "rgba(96, 165, 250, 0.14)",
      chipFg: "#60a5fa",
      a: f.name,
      b: t(`${f.subCity} sub city`, `${f.subCity} ክፍለ ከተማ`),
      c: t(`${f.visits} visits`, `${f.visits} ጉብኝቶች`),
      d: t(`Last: ${short(f.last)}`, `መጨረሻ: ${short(f.last)}`),
    }));
  }

  return (
    <div className="pk-modal pk-modal--sheet" onClick={onClose}>
      <div
        className="pk-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={head.title}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pk-sheet__head" style={{ background: head.grad }}>
          <div className="pk-sheet__top">
            <div>
              <p className="pk-sheet__big">{head.big}</p>
              <p className="pk-sheet__title">{head.title}</p>
              <p className="pk-sheet__sub">{head.sub}</p>
            </div>
            <button type="button" className="pk-sheet__close" onClick={onClose} aria-label={t("Close", "ዝጋ")}>
              <X className="h-[15px] w-[15px]" />
            </button>
          </div>
        </div>
        <div className="pk-sheet__body">
          {rows.map((r, i) => (
            <div key={r.key} className="pk-sheet__row" style={{ animationDelay: `${0.05 + i * 0.06}s` }}>
              <span className="pk-sheet__chip" style={{ background: r.chipBg, color: r.chipFg }}>
                {r.chip}
              </span>
              <div className="min-w-0 flex-1">
                <p className="pk-sheet__a">{r.a}</p>
                <p className="pk-sheet__b">{r.b}</p>
              </div>
              <div className="shrink-0 text-right">
                <p className="pk-sheet__c">{r.c}</p>
                <p className="pk-sheet__d">{r.d}</p>
              </div>
            </div>
          ))}
          {rows.length === 0 && (
            <p className="pk-sheet__empty">{t("Nothing here yet.", "እስካሁን ምንም የለም።")}</p>
          )}
        </div>
      </div>
    </div>
  );
}
