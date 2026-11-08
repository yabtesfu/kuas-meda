"use client";

// Player matches, from the Matches templates: the four season counters, the
// first in pitch green, that open a sheet; the month calendar on a photograph
// with a dot on every match day; the next match as a photo card; and the
// match history as rows with a date block.

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Clock3, MapPin, Plus, ShieldCheck, Trophy, X } from "lucide-react";
import { PlayerShell, PlayerPageHead } from "@/components/player/player-shell";
import { matchDateLabel, MatchRows } from "@/components/player/match-history";
import { fieldsPlayed } from "@/components/player/record";
import { addDays, todayInAddis } from "@/lib/fields/availability";
import { useLanguage } from "@/lib/i18n";
import { cn, formatBirr, hhmm } from "@/lib/utils";
import type { PlayerStats } from "@/lib/data/player";
import type { ApplicationWithRelations, Profile } from "@/types/database";
import { ApplicationsSection } from "@/app/applications/applications-client";

type Sheet = "upcoming" | "played" | "fields";

export default function MatchesClient({
  profile,
  stats,
  applications,
  initialTab,
}: {
  profile: Profile;
  stats: PlayerStats;
  applications: ApplicationWithRelations[];
  initialTab: "matches" | "applications";
}) {
  const { lang, t } = useLanguage();
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [tab, setTab] = useState(initialTab);
  const pickTab = (next: "matches" | "applications") => {
    setTab(next);
    const url = new URL(window.location.href);
    if (next === "matches") url.searchParams.delete("tab");
    else url.searchParams.set("tab", next);
    window.history.replaceState(null, "", url);
  };
  const waiting = applications.filter((a) => a.status === "pending").length;
  const todayIso = todayInAddis();
  const locale = "en-US";
  const day = (iso: string, opts: Intl.DateTimeFormatOptions) =>
    new Date(`${iso}T12:00:00Z`).toLocaleDateString(locale, { ...opts, timeZone: "UTC" });

  // ---- the month ------------------------------------------------------------
  const [month, setMonth] = useState(todayIso.slice(0, 7));
  const [picked, setPicked] = useState(todayIso);
  const [y, m] = month.split("-").map(Number);
  const firstWeekday = (new Date(Date.UTC(y, m - 1, 1, 12)).getUTCDay() + 6) % 7;
  const daysInMonth = new Date(Date.UTC(y, m, 0, 12)).getUTCDate();
  const cells: (string | null)[] = [
    ...Array<null>(firstWeekday).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`),
  ];
  const onDay = (iso: string) => stats.history.filter((h) => h.date === iso && h.status !== "removed");
  const shiftMonth = (by: number) => {
    const d = new Date(Date.UTC(y, m - 1 + by, 1, 12));
    setMonth(d.toISOString().slice(0, 7));
  };
  const pickedRows = onDay(picked);
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    new Date(Date.UTC(2024, 0, 1 + i, 12)).toLocaleDateString(locale, { weekday: "short", timeZone: "UTC" }).slice(0, 2),
  );

  const nextMatch = stats.upcoming[0];
  const played = stats.history.filter((h) => h.status !== "upcoming");
  const weekEnd = addDays(todayIso, 7);
  const thisWeek = stats.upcoming.filter((x) => x.date < weekEnd).length;

  return (
    <PlayerShell
      profile={profile}
      duesOwed={stats.duesOwed}
      notifCount={stats.notifCount}
      friendRequests={stats.friendRequests}
      title="Matches"
    >
      <PlayerPageHead
        eyebrow={t("Your season")}
        title={t("Matches")}
        actions={
          <Link href="/groups" className="pk-btn pk-btn--primary pk-pagehead__cta pk-pagehead__cta--ghost">
            <Plus className="h-4 w-4" />
            {t("Find a game")}
          </Link>
        }
      />

      <nav className="pk-fb__chips pk-gp__tabs" aria-label={t("Matches sections")}>
        <button type="button" className={cn("pk-fb__chip", tab === "matches" && "is-on")} aria-pressed={tab === "matches"} onClick={() => pickTab("matches")}>
          {t("Matches")}
        </button>
        <button type="button" className={cn("pk-fb__chip", tab === "applications" && "is-on")} aria-pressed={tab === "applications"} onClick={() => pickTab("applications")}>
          {t(waiting > 0 ? `Applications ${waiting}` : "Applications")}
        </button>
      </nav>

      {tab === "applications" && <ApplicationsSection applications={applications} />}

      {tab === "matches" && (
      <>
      <div className="pk-mt-tiles">
        <button type="button" className="pk-mt-tile is-pitch" onClick={() => setSheet("upcoming")}>
          <span className="pk-mt-tile__icon">
            <Clock3 className="h-[18px] w-[18px]" />
          </span>
          <span>
            <span className="pk-mt-tile__value">{stats.upcoming.length}</span>
            <span className="pk-mt-tile__label">
              {t("Coming up")}
              {thisWeek > 0 && ` · ${t(`${thisWeek} this week`)}`}
            </span>
          </span>
        </button>
        <button type="button" className="pk-mt-tile" onClick={() => setSheet("played")}>
          <span className="pk-mt-tile__icon">
            <Trophy className="h-[18px] w-[18px]" />
          </span>
          <span>
            <span className="pk-mt-tile__value">{stats.matchesPlayed}</span>
            <span className="pk-mt-tile__label">{t("Matches played")}</span>
          </span>
        </button>
        <button type="button" className="pk-mt-tile" onClick={() => setSheet("fields")}>
          <span className="pk-mt-tile__icon">
            <MapPin className="h-[18px] w-[18px]" />
          </span>
          <span>
            <span className="pk-mt-tile__value">{stats.fieldsVisited}</span>
            <span className="pk-mt-tile__label">{t("Fields visited")}</span>
          </span>
        </button>
        <Link href="/profile" className="pk-mt-tile">
          <span className="pk-mt-tile__icon">
            <ShieldCheck className="h-[18px] w-[18px]" />
          </span>
          <span>
            <span className="pk-mt-tile__value">{stats.attendancePct}%</span>
            <span className="pk-mt-tile__label">{t("Attendance on time")}</span>
          </span>
        </Link>
      </div>

      <div className="pk-mt-grid">
        <section className="pk-card pk-photo pk-mt-cal" style={{ "--pk-photo": "url(/player-home/upcoming.webp)" } as React.CSSProperties}>
          <div className="pk-mt-cal__head">
            <p className="pk-mt-cal__month">{day(`${month}-01`, { month: "long", year: "numeric" })}</p>
            <span className="pk-mt-cal__nav">
              <button type="button" onClick={() => shiftMonth(-1)} aria-label={t("Previous month")}>
                <ChevronLeft className="h-[18px] w-[18px]" />
              </button>
              <button type="button" onClick={() => shiftMonth(1)} aria-label={t("Next month")}>
                <ChevronRight className="h-[18px] w-[18px]" />
              </button>
            </span>
          </div>
          <div className="pk-mt-cal__dows" aria-hidden>
            {weekdays.map((w) => (
              <span key={w}>{w}</span>
            ))}
          </div>
          <div className="pk-mt-cal__grid">
            {cells.map((iso, i) =>
              iso ? (
                <button
                  key={iso}
                  type="button"
                  onClick={() => setPicked(iso)}
                  aria-pressed={iso === picked}
                  aria-label={`${day(iso, { weekday: "long", month: "long", day: "numeric" })}${onDay(iso).length ? `, ${onDay(iso).length} ${t("match")}` : ""}`}
                  className={`pk-mt-cal__day ${iso === todayIso ? "is-today" : ""} ${iso === picked ? "is-picked" : ""} ${iso < todayIso ? "is-past" : ""}`}
                >
                  {Number(iso.slice(8))}
                  {onDay(iso).length > 0 && <i aria-hidden />}
                </button>
              ) : (
                <span key={`pad-${i}`} />
              ),
            )}
          </div>
          {pickedRows.length > 0 && (
            <div className="pk-mt-cal__picked">
              {pickedRows.map((r) => (
                <Link key={`${r.id}-${r.date}`} href={`/groups/${r.groupId}`} className="pk-mt-cal__row">
                  <b>{r.title}</b>
                  <small>
                    {r.fieldName} · {hhmm(r.start)} {t("to")} {hhmm(r.end)}
                  </small>
                </Link>
              ))}
            </div>
          )}
        </section>

        <div className="pk-mt-side">
          <section className="pk-card pk-photo pk-mt-next" style={{ "--pk-photo": "url(/player-home/picks.webp)" } as React.CSSProperties}>
            {nextMatch ? (
              <>
                <div className="min-w-0">
                  <p className="pk-mt-next__eyebrow">
                    {t("Next match")} · {day(nextMatch.date, { weekday: "short", month: "short", day: "numeric" })} ·{" "}
                    {hhmm(nextMatch.start)} {t("to")} {hhmm(nextMatch.end)}
                  </p>
                  <h3 lang="tr" className="pk-mt-next__title">
                    {nextMatch.title}
                  </h3>
                  <p className="pk-mt-next__meta">
                    {nextMatch.fieldName} · {nextMatch.subCity} · {formatBirr(nextMatch.price)}
                  </p>
                </div>
                <Link href={`/groups/${nextMatch.id}`} className="pk-btn pk-btn--primary pk-btn--sm">
                  {t("Match details")}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            ) : (
              <>
                <div>
                  <p className="pk-mt-next__eyebrow">{t("Next match")}</p>
                  <h3 lang="tr" className="pk-mt-next__title">
                    {t("Nothing booked")}
                  </h3>
                  <p className="pk-mt-next__meta">{t("Join a group to line up your next game.")}</p>
                </div>
                <Link href="/groups" className="pk-btn pk-btn--primary pk-btn--sm">
                  {t("Find a game")}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </section>

          <section className="pk-card pk-mt-hist">
            <h3 className="pk-mt-hist__title">{t("Match history")}</h3>
            <MatchRows rows={played.slice(0, 8)} />
          </section>
        </div>
      </div>

      {sheet && <StatSheet kind={sheet} stats={stats} onClose={() => setSheet(null)} />}
      </>
      )}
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
    new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", {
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
      title: t("Coming up"),
      sub: t("Your booked matches ahead"),
    };
    rows = stats.upcoming.map((m) => ({
      key: `${m.id}-${m.date}`,
      chip: short(m.date),
      chipBg: "rgba(34, 197, 94, 0.13)",
      chipFg: "var(--pk-green)",
      a: m.title,
      b: `${m.fieldName} · ${m.subCity}`,
      c: `${hhmm(m.start)} ${t("to")} ${hhmm(m.end)}`,
      d: formatBirr(m.price),
    }));
  } else if (kind === "played") {
    const played = stats.history.filter((m) => m.status === "attended");
    head = {
      grad: "linear-gradient(140deg, #16a34a, #22c55e)",
      big: played.length,
      title: t("Matches played"),
      sub: t("Every match on your record"),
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
      title: t("Fields visited"),
      sub: t("Pitches you have played on"),
    };
    rows = fields.map((f) => ({
      key: f.fieldId,
      chip: f.name.slice(0, 2).toUpperCase(),
      chipBg: "rgba(96, 165, 250, 0.14)",
      chipFg: "#60a5fa",
      a: f.name,
      b: t(`${f.subCity} sub city`),
      c: t(`${f.visits} visits`),
      d: t(`Last: ${short(f.last)}`),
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
            <button type="button" className="pk-sheet__close" onClick={onClose} aria-label={t("Close")}>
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
            <p className="pk-sheet__empty">{t("Nothing here yet.")}</p>
          )}
        </div>
      </div>
    </div>
  );
}
