"use client";

// The weekly calendar from the Player Matches artboard: a mini month on the
// left with the selected match and the payments panel under it, the week's
// hours on the right. Real matches come from the record; the player can also
// write their own onto it, and those stay in this browser.

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Plus,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { groupTone, weekdayOf } from "@/components/player/record";
import { ADDIS_TZ, addDays, todayInAddis } from "@/lib/fields/availability";
import { useLanguage } from "@/lib/i18n";
import { cn, formatBirr, formatMonth } from "@/lib/utils";
import type { DueRow, MatchRow } from "@/lib/data/player";

type Tone = "green" | "amber" | "blue" | "emerald";
const TONES: Tone[] = ["green", "amber", "blue", "emerald"];
const SWATCH: Record<Tone, string> = {
  green: "#22c55e",
  amber: "#fbbf24",
  blue: "#60a5fa",
  emerald: "#34d399",
};

interface OwnEvent {
  id: string;
  title: string;
  group: string;
  field: string;
  date: string;
  start: number;
  dur: number;
  tone: Tone;
}

interface CalEvent {
  key: string;
  title: string;
  group: string;
  field: string;
  date: string;
  start: number;
  dur: number;
  tone: Tone;
  href?: string;
  ownId?: string;
}

const STORAGE_KEY = "km-matches-events";
const FIRST_HOUR = 8;
const LAST_HOUR = 21;
const ROW = 44;
const HOURS = Array.from({ length: LAST_HOUR - FIRST_HOUR + 1 }, (_, i) => FIRST_HOUR + i);
const START_OPTIONS = Array.from({ length: 16 }, (_, i) => i + 6);

const MONTHS = {
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  am: ["ጃንዋሪ", "ፌብሩዋሪ", "ማርች", "ኤፕሪል", "ሜይ", "ጁን", "ጁላይ", "ኦገስት", "ሴፕቴምበር", "ኦክቶበር", "ኖቬምበር", "ዲሴምበር"],
};
const DAYS = {
  en: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
  am: ["ሰኞ", "ማክሰኞ", "ረቡዕ", "ሐሙስ", "ዓርብ", "ቅዳሜ", "እሁድ"],
};
const DAYS_SHORT = {
  en: ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"],
  am: ["ሰኞ", "ማክ", "ረቡ", "ሐሙ", "ዓር", "ቅዳ", "እሁ"],
};

const pad = (n: number) => String(n).padStart(2, "0");
const clock = (h: number) => `${pad(Math.floor(h))}:${h % 1 ? "30" : "00"}`;
const toHours = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return h + (m || 0) / 60;
};
const parts = (iso: string) => iso.split("-").map(Number) as [number, number, number];
/** yyyy-mm-dd for a day of a month; a day past the end rolls into the next. */
const isoOf = (y: number, m0: number, d: number) =>
  new Date(Date.UTC(y, m0, d)).toISOString().slice(0, 10);

export function MatchCalendar({
  matches,
  dues,
  duesOwed,
}: {
  matches: MatchRow[];
  dues: DueRow[];
  duesOwed: number;
}) {
  const { lang, t } = useLanguage();
  const L = lang === "am" ? "am" : "en";
  const today = todayInAddis();
  const [sel, setSel] = useState(today);
  const [month, setMonth] = useState(() => {
    const [y, m] = parts(today);
    return { y, m: m - 1 };
  });
  const [own, setOwn] = useState<OwnEvent[]>([]);
  const [picked, setPicked] = useState<string | null>(null);
  const [now, setNow] = useState<{ h: number; label: string } | null>(null);
  const [draft, setDraft] = useState<{
    title: string;
    group: string;
    field: string;
    date: string;
    start: string;
    dur: string;
    tone: Tone;
  } | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setOwn(JSON.parse(raw));
    } catch {
      /* ignore */
    }
  }, []);

  // The now line reads the Addis clock after mount, so the server and the
  // browser paint the same page.
  useEffect(() => {
    const tick = () => {
      const [h, m] = new Intl.DateTimeFormat("en-GB", {
        timeZone: ADDIS_TZ,
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      })
        .format(new Date())
        .split(":")
        .map(Number);
      setNow({ h: h + m / 60, label: `${pad(h)}:${pad(m)}` });
    };
    tick();
    const id = window.setInterval(tick, 60_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!draft) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDraft(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [draft]);

  const persist = (list: OwnEvent[]) => {
    setOwn(list);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch {
      /* ignore */
    }
  };

  const events = useMemo<CalEvent[]>(
    () => [
      ...matches.map((m) => ({
        key: `m-${m.id}-${m.date}`,
        title: m.title,
        group: m.title,
        field: `${m.fieldName} · ${m.subCity}`,
        date: m.date,
        start: toHours(m.start),
        dur: Math.max(0.5, toHours(m.end) - toHours(m.start)),
        tone: (m.status === "upcoming" ? "green" : m.status === "attended" ? "emerald" : "amber") as Tone,
        href: `/groups/${m.id}`,
      })),
      ...own.map((e) => ({ key: `o-${e.id}`, ...e, ownId: e.id })),
    ],
    [matches, own],
  );

  const goTo = (iso: string) => {
    setSel(iso);
    const [y, m] = parts(iso);
    setMonth({ y, m: m - 1 });
  };
  const shiftMonth = (by: number) =>
    setMonth((cur) => {
      const d = new Date(Date.UTC(cur.y, cur.m + by, 1));
      return { y: d.getUTCFullYear(), m: d.getUTCMonth() };
    });

  const weekStart = addDays(sel, -weekdayOf(sel));
  const week = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const firstOffset = weekdayOf(isoOf(month.y, month.m, 1));
  const cells = Array.from({ length: 42 }, (_, i) => isoOf(month.y, month.m, 1 - firstOffset + i));
  const current = events.find((e) => e.key === picked) ?? null;
  const [sy, sm, sd] = parts(sel);
  const todayCol = week.indexOf(today);
  const nowTop =
    now && now.h >= FIRST_HOUR && now.h <= LAST_HOUR && todayCol >= 0
      ? (now.h - FIRST_HOUR) * ROW
      : null;

  const dateLabel = (iso: string) =>
    new Date(`${iso}T12:00:00Z`).toLocaleDateString(lang === "am" ? "am-ET" : "en-US", {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
  const monthShort = (iso: string) =>
    L === "am" ? MONTHS.am[parts(iso)[1] - 1] : MONTHS.en[parts(iso)[1] - 1].slice(0, 3);

  const due = dues.find((d) => d.status === "unpaid") ?? null;
  const paid = dues.filter((d) => d.status === "paid").slice(0, 3);

  const openDraft = () =>
    setDraft({ title: "", group: "", field: "", date: sel, start: "18", dur: "1", tone: "green" });
  const saveDraft = () => {
    if (!draft) return;
    const e: OwnEvent = {
      id: `u${Date.now()}`,
      title: draft.title.trim() || draft.group.trim() || t("Match", "ጨዋታ"),
      group: draft.group.trim() || t("My group", "የእኔ ቡድን"),
      field: draft.field.trim() || t("Field to be set", "ሜዳ ገና ይመረጣል"),
      date: draft.date || sel,
      start: Number(draft.start),
      dur: Number(draft.dur),
      tone: draft.tone,
    };
    persist([...own, e]);
    setDraft(null);
    setPicked(`o-${e.id}`);
    goTo(e.date);
  };
  const removeOwn = (id: string) => {
    persist(own.filter((e) => e.id !== id));
    setPicked(null);
  };

  return (
    <section className="pk-card">
      <div className="pk-cal__head">
        <div className="pk-cal__date">
          <span>{monthShort(sel)}</span>
          <span>{sd}</span>
        </div>
        <div className="pk-cal__sel">
          <h2>{`${MONTHS[L][sm - 1]} ${sd}, ${sy}`}</h2>
          <p>{DAYS[L][weekdayOf(sel)]}</p>
        </div>
        <div className="pk-cal__nav">
          <button
            type="button"
            className="pk-chipbtn"
            onClick={() => goTo(addDays(sel, -7))}
            aria-label={t("Previous week", "ያለፈው ሳምንት")}
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button type="button" className="pk-cal__today" onClick={() => goTo(today)}>
            {t("Today", "ዛሬ")}
          </button>
          <button
            type="button"
            className="pk-chipbtn"
            onClick={() => goTo(addDays(sel, 7))}
            aria-label={t("Next week", "ቀጣዩ ሳምንት")}
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
        <span className="pk-cal__view">{t("Weekly view", "ሳምንታዊ እይታ")}</span>
        <button type="button" className="pk-btn pk-btn--primary pk-btn--sm" onClick={openDraft}>
          <Plus className="h-3.5 w-3.5" />
          {t("Add match", "ጨዋታ ያክሉ")}
        </button>
      </div>

      <div className="pk-cal__grid">
        <div>
          <div className="pk-mini__bar">
            <button
              type="button"
              className="pk-chipbtn pk-chipbtn--bare"
              onClick={() => shiftMonth(-1)}
              aria-label={t("Previous month", "ያለፈው ወር")}
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <p>
              {MONTHS[L][month.m]} {month.y}
            </p>
            <button
              type="button"
              className="pk-chipbtn pk-chipbtn--bare"
              onClick={() => shiftMonth(1)}
              aria-label={t("Next month", "ቀጣዩ ወር")}
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="pk-mini__grid">
            {DAYS_SHORT[L].map((d) => (
              <span key={d} className="pk-mini__dow">
                {d}
              </span>
            ))}
            {cells.map((iso) => (
              <button
                key={iso}
                type="button"
                onClick={() => goTo(iso)}
                className={cn(
                  "pk-mini__cell",
                  parts(iso)[1] - 1 !== month.m && "is-out",
                  iso === today && "is-today",
                  iso === sel && "is-sel",
                )}
              >
                {parts(iso)[2]}
              </button>
            ))}
          </div>

          <div className="pk-cal__panel">
            {current ? (
              <>
                <div className="pk-cal__evtitle">
                  <i style={{ background: SWATCH[current.tone] }} />
                  <h3>{current.title}</h3>
                </div>
                <p className="pk-cal__evline">
                  <CalendarDays className="h-[13px] w-[13px]" />
                  {dateLabel(current.date)} · {clock(current.start)} {t("to", "እስከ")}{" "}
                  {clock(current.start + current.dur)}
                </p>
                <p className="pk-cal__evline">
                  <MapPin className="h-[13px] w-[13px]" />
                  {current.field}
                </p>
                <p className="pk-cal__evline">
                  <Users className="h-[13px] w-[13px]" />
                  {current.group}
                </p>
                {current.ownId ? (
                  <button
                    type="button"
                    className="pk-cal__remove"
                    onClick={() => removeOwn(current.ownId!)}
                  >
                    {t("Remove from calendar", "ከቀን መቁጠሪያ ያስወግዱ")}
                  </button>
                ) : (
                  <Link href={current.href!} className="pk-ghostbtn pk-cal__open">
                    {t("Open group", "ቡድኑን ይክፈቱ")}
                  </Link>
                )}
              </>
            ) : (
              <p className="pk-cal__hint">
                {t(
                  "Select a match on the calendar to see its details.",
                  "ዝርዝሩን ለማየት በቀን መቁጠሪያው ላይ ጨዋታ ይምረጡ።",
                )}
              </p>
            )}
          </div>

          <div className="pk-cal__panel">
            <div className="pk-cal__paybar">
              <div>
                <span className="pk-chipsq pk-chipsq--amber">
                  <Wallet className="h-[17px] w-[17px]" />
                </span>
                <h3>{t("Payments", "ክፍያዎች")}</h3>
              </div>
              <Link href="/dashboard/player/payments">{t("View all", "ሁሉንም ይመልከቱ")}</Link>
            </div>
            {due && (
              <div className="pk-paydue">
                <div className="pk-paydue__row">
                  <div className="min-w-0">
                    <p className="pk-paydue__group">{due.groupTitle}</p>
                    <p className="pk-paydue__meta">
                      {t(`Due for ${formatMonth(due.period)}`, `ለ${formatMonth(due.period)} የሚከፈል`)}
                    </p>
                  </div>
                  <span className="pk-paydue__amt">{formatBirr(duesOwed)}</span>
                </div>
                <Link href="/dashboard/player/payments" className="pk-btn pk-btn--primary pk-btn--sm">
                  {t("Pay dues", "ክፍያ ይክፈሉ")}
                </Link>
              </div>
            )}
            {paid.map((d, i) => {
              const tone = groupTone(d.groupTitle);
              return (
                <div key={d.id} className="pk-payrow" style={{ animationDelay: `${0.15 + i * 0.08}s` }}>
                  <span
                    className="pk-payrow__chip"
                    style={{ background: tone.chip, boxShadow: `0 6px 14px -8px ${tone.shadow}` }}
                  >
                    <Wallet className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0">
                    <p className="pk-payrow__group">{d.groupTitle}</p>
                    <p className="pk-payrow__date">{dateLabel(d.date)}</p>
                  </div>
                  <span className="pk-payrow__amt">{formatBirr(d.amount)}</span>
                </div>
              );
            })}
            {!due && paid.length === 0 && (
              <p className="pk-cal__hint">{t("No payments yet.", "ገና ክፍያ የለም።")}</p>
            )}
          </div>
        </div>

        <div className="pk-cal__week">
          <div className="pk-cal__days">
            <span />
            {week.map((iso, i) => (
              <button
                key={iso}
                type="button"
                className={cn("pk-cal__day", iso === sel && "is-sel")}
                onClick={() => goTo(iso)}
              >
                <p>{DAYS[L][i]}</p>
                <p>
                  {dateLabel(iso)} {parts(iso)[0]}
                </p>
              </button>
            ))}
          </div>
          <div className="pk-cal__body">
            <div>
              {HOURS.map((h) => (
                <div key={h} className="pk-cal__hour">
                  {pad(h)}:00
                </div>
              ))}
            </div>
            {week.map((iso) => (
              <div key={iso} className={cn("pk-cal__col", iso === sel && "is-sel")}>
                {events
                  .filter((e) => e.date === iso && e.start >= FIRST_HOUR && e.start <= LAST_HOUR)
                  .map((e) => (
                    <button
                      key={e.key}
                      type="button"
                      className={`pk-cal__ev pk-cal__ev--${e.tone}`}
                      style={{ top: (e.start - FIRST_HOUR) * ROW + 2, height: e.dur * ROW - 4 }}
                      onClick={() => {
                        setPicked(e.key);
                        goTo(e.date);
                      }}
                    >
                      <p className="pk-cal__ev-title">{e.title}</p>
                      <p className="pk-cal__ev-when">
                        {clock(e.start)} {t("to", "እስከ")} {clock(Math.min(e.start + e.dur, LAST_HOUR + 1))}
                      </p>
                      {e.dur > 1 && <p className="pk-cal__ev-field">{e.field}</p>}
                    </button>
                  ))}
              </div>
            ))}
            {nowTop !== null && now && (
              <div className="pk-cal__now" style={{ top: nowTop }}>
                <span>{now.label}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {draft && (
        <div className="pk-modal" onClick={() => setDraft(null)}>
          <div
            className="pk-modal__box"
            role="dialog"
            aria-modal="true"
            aria-label={t("New match", "አዲስ ጨዋታ")}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pk-modal__head">
              <div>
                <h2 className="pk-modal__title">{t("New match", "አዲስ ጨዋታ")}</h2>
                <p className="pk-modal__sub">
                  {t(
                    "Book it on your calendar with time, place and group.",
                    "በቀን መቁጠሪያዎ ላይ በሰዓት፣ በቦታ እና በቡድን ያስይዙት።",
                  )}
                </p>
              </div>
              <button
                type="button"
                className="pk-modal__close"
                onClick={() => setDraft(null)}
                aria-label={t("Close", "ዝጋ")}
              >
                <X className="h-[15px] w-[15px]" />
              </button>
            </div>
            <div className="pk-form">
              <div>
                <label className="pk-label" htmlFor="ev-title">
                  {t("Title", "ርዕስ")}
                </label>
                <input
                  id="ev-title"
                  className="pk-input"
                  value={draft.title}
                  onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                  placeholder={t("Friday five", "አርብ አምስት")}
                />
              </div>
              <div className="pk-form__pair">
                <div>
                  <label className="pk-label" htmlFor="ev-group">
                    {t("Group", "ቡድን")}
                  </label>
                  <input
                    id="ev-group"
                    className="pk-input"
                    value={draft.group}
                    onChange={(e) => setDraft({ ...draft, group: e.target.value })}
                  />
                </div>
                <div>
                  <label className="pk-label" htmlFor="ev-field">
                    {t("Field", "ሜዳ")}
                  </label>
                  <input
                    id="ev-field"
                    className="pk-input"
                    value={draft.field}
                    onChange={(e) => setDraft({ ...draft, field: e.target.value })}
                  />
                </div>
              </div>
              <div className="pk-form__trio">
                <div>
                  <label className="pk-label" htmlFor="ev-date">
                    {t("Date", "ቀን")}
                  </label>
                  <input
                    id="ev-date"
                    type="date"
                    className="pk-input"
                    value={draft.date}
                    onChange={(e) => setDraft({ ...draft, date: e.target.value })}
                  />
                </div>
                <div>
                  <label className="pk-label" htmlFor="ev-start">
                    {t("Start", "መጀመሪያ")}
                  </label>
                  <select
                    id="ev-start"
                    className="pk-input"
                    value={draft.start}
                    onChange={(e) => setDraft({ ...draft, start: e.target.value })}
                  >
                    {START_OPTIONS.map((h) => (
                      <option key={h} value={String(h)}>
                        {pad(h)}:00
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="pk-label" htmlFor="ev-dur">
                    {t("Duration", "ቆይታ")}
                  </label>
                  <select
                    id="ev-dur"
                    className="pk-input"
                    value={draft.dur}
                    onChange={(e) => setDraft({ ...draft, dur: e.target.value })}
                  >
                    <option value="1">1 h</option>
                    <option value="1.5">1.5 h</option>
                    <option value="2">2 h</option>
                  </select>
                </div>
              </div>
              <div>
                <span className="pk-label">{t("Color", "ቀለም")}</span>
                <div className="pk-colorpick">
                  {TONES.map((tone) => (
                    <button
                      key={tone}
                      type="button"
                      aria-label={tone}
                      aria-pressed={draft.tone === tone}
                      className={cn(draft.tone === tone && "is-on")}
                      style={{ background: SWATCH[tone] }}
                      onClick={() => setDraft({ ...draft, tone })}
                    />
                  ))}
                </div>
              </div>
            </div>
            <div className="pk-modal__foot">
              <button
                type="button"
                className="pk-btn pk-btn--secondary pk-btn--sm"
                onClick={() => setDraft(null)}
              >
                {t("Cancel", "ይቅር")}
              </button>
              <button type="button" className="pk-btn pk-btn--primary pk-btn--sm" onClick={saveDraft}>
                {t("Add to calendar", "ወደ ቀን መቁጠሪያ ያክሉ")}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
