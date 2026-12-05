"use client";

import { useActionState, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, CalendarSearch, ChevronLeft as LeftIcon, ChevronRight as RightIcon } from "lucide-react";
import { bookSlot } from "@/app/fields/actions";
import { payForSlot } from "@/app/payments/actions";
import { useLanguage } from "@/lib/i18n";
import type { FieldSlot } from "@/types/database";
import {
  addDays,
  bookableWeek,
  byDate,
  describeDay,
  shortTime,
} from "@/lib/fields/availability";
import { formatBirr } from "@/lib/utils";

type BookingPanelProps = {
  slots: FieldSlot[];
  todayIso: string;
  /** False when the pitch is out of service, under construction, or booked. */
  bookable: boolean;
  /** False for guests and for non-players; they get a login prompt instead. */
  canBook: boolean;
  loginHref: string;
  /** The console skin. */
  console?: boolean;
  /** Open groups on this field, so a slot row can show whose game it is. */
  groups?: { slotId: string; title: string; current: number; max: number }[];
  /** The field's operator takes payment online (console only). */
  payOnline?: boolean;
};

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const WEEKDAY_INITIALS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
/** How far ahead the console's day strip reaches: eight weeks. */
const CONSOLE_WEEKS = 8;

export function BookingPanel({
  slots,
  todayIso,
  bookable,
  canBook,
  loginHref,
  console: inConsole = false,
  groups = [],
  payOnline = false,
}: BookingPanelProps) {
  const { lang, t } = useLanguage();
  const [dayIndex, setDayIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [state, formAction, pending] = useActionState(bookSlot, { ok: false });
  const [payState, payAction, paying] = useActionState(payForSlot, { ok: false });

  const week = useMemo(() => bookableWeek(todayIso), [todayIso]);
  const selected = week[dayIndex] ?? week[0];
  const byDay = useMemo(() => byDate(slots), [slots]);

  const openCount = useMemo(() => {
    const counts = new Map<string, number>();
    for (const day of week) {
      counts.set(
        day.iso,
        (byDay.get(day.iso) ?? []).filter((s) => s.status === "available").length,
      );
    }
    return counts;
  }, [week, byDay]);

  const monthCells = useMemo(() => {
    const today = describeDay(todayIso);
    const [y, m] = todayIso.split("-").map(Number);
    const firstWeekday = new Date(Date.UTC(y, m - 1, 1, 12)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(y, m, 0, 12)).getUTCDate();
    const cells: ({ dayOfMonth: number; index: number | null; iso: string } | null)[] = [];
    for (let i = 0; i < firstWeekday; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const offset = d - today.dayOfMonth;
      const live = offset >= 0 && offset < week.length;
      cells.push({
        dayOfMonth: d,
        index: live ? offset : null,
        iso: live ? week[offset].iso : "",
      });
    }
    return cells;
  }, [todayIso, week]);

  const [y, m] = todayIso.split("-").map(Number);
  const daySlots = byDay.get(selected.iso) ?? [];

  // The console's strip: eight weeks, seven days at a time, each day with its open hours.
  const days = useMemo(
    () => Array.from({ length: CONSOLE_WEEKS * 7 }, (_, i) => describeDay(addDays(todayIso, i), i)),
    [todayIso],
  );
  const dayStats = useMemo(
    () =>
      days.map((d) => {
        const list = byDay.get(d.iso) ?? [];
        return { listed: list.length, open: list.filter((x) => x.status === "available").length };
      }),
    [days, byDay],
  );
  const [page, setPage] = useState(0);
  const pickDay = (i: number) => {
    setDayIndex(i);
    setPage(Math.floor(i / 7));
    setPicked(null);
  };
  // "#day-2026-12-10" (the field page's next open hour links here) picks that day.
  useEffect(() => {
    if (!inConsole) return;
    const read = () => {
      const m = /^#day-(\d{4}-\d{2}-\d{2})$/.exec(window.location.hash);
      const i = m ? days.findIndex((d) => d.iso === m[1]) : -1;
      if (i < 0) return;
      setDayIndex(i);
      setPage(Math.floor(i / 7));
      setPicked(null);
      document.getElementById("book")?.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, [inConsole, days]);

  if (inConsole) {
    const sel = days[dayIndex] ?? days[0];
    const consoleSlots = byDay.get(sel.iso) ?? [];
    const open = consoleSlots.filter((sl) => sl.status === "available");
    const current = consoleSlots.find((sl) => sl.id === picked) ?? open[0] ?? null;
    const groupOn = (slotId: string) => groups.find((g) => g.slotId === slotId);
    const fmt = (iso: string, o: Intl.DateTimeFormatOptions) =>
      new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { ...o, timeZone: "UTC" });
    const shown = days.slice(page * 7, page * 7 + 7);
    const first = shown[0].iso;
    const last = shown[shown.length - 1].iso;
    const monthLabel =
      first.slice(0, 7) === last.slice(0, 7)
        ? fmt(first, { month: "long", year: "numeric" })
        : `${fmt(first, { month: "short" })} ${t("to")} ${fmt(last, { month: "short", year: "numeric" })}`;
    const nextOpen = dayStats.findIndex((d, i) => i > dayIndex && d.open > 0);
    const stat = dayStats[dayIndex];
    return (
      <div className="pk-fd__slots" id="book">
        <div className="pk-dstrip">
          <div className="pk-dstrip__head">
            <h2 className="pk-dstrip__month">{monthLabel}</h2>
            <span className="pk-dstrip__nav">
              <button type="button" aria-label={t("Previous week")} disabled={page === 0} onClick={() => pickDay((page - 1) * 7)}>
                <LeftIcon className="h-4 w-4" aria-hidden />
              </button>
              <button type="button" aria-label={t("Next week")} disabled={page === CONSOLE_WEEKS - 1} onClick={() => pickDay((page + 1) * 7)}>
                <RightIcon className="h-4 w-4" aria-hidden />
              </button>
            </span>
          </div>
          <div className="pk-dstrip__days" role="group" aria-label={t("Pick a day")}>
            {shown.map((d) => {
              const st = dayStats[d.index];
              const state = st.open > 0 ? "is-open" : st.listed > 0 ? "is-full" : "is-none";
              return (
                <button
                  key={d.iso}
                  type="button"
                  id={`day-${d.iso}`}
                  onClick={() => pickDay(d.index)}
                  aria-pressed={d.index === dayIndex}
                  aria-label={`${fmt(d.iso, { weekday: "long", month: "long", day: "numeric" })}, ${
                    st.open > 0 ? t(`${st.open} open`) : st.listed > 0 ? t("fully booked") : t("no hours listed")
                  }`}
                  className={`pk-dstrip__day ${state} ${d.index === dayIndex ? "is-on" : ""}`}
                >
                  <small>{d.index === 0 ? t("Today") : d.short}</small>
                  <b>{d.dayOfMonth}</b>
                  <i>
                    {st.open > 0 ? (
                      <>
                        {st.open}
                        <span className="pk-dstrip__u"> {t("open")}</span>
                      </>
                    ) : st.listed > 0 ? (
                      t("Full")
                    ) : null}
                  </i>
                </button>
              );
            })}
          </div>
          <div className="pk-dstrip__weeks" role="group" aria-label={t("Weeks ahead")}>
            {Array.from({ length: CONSOLE_WEEKS }, (_, w) => {
              const n = dayStats.slice(w * 7, w * 7 + 7).reduce((a, d) => a + d.open, 0);
              return (
                <button
                  key={w}
                  type="button"
                  aria-pressed={w === page}
                  aria-label={`${t("Week of")} ${fmt(days[w * 7].iso, { month: "short", day: "numeric" })}, ${t(`${n} open`)}`}
                  className={`${w === page ? "is-on" : ""} ${n > 0 ? "has-open" : ""}`}
                  onClick={() => pickDay(w * 7)}
                >
                  <i />
                </button>
              );
            })}
          </div>
        </div>
        <div className="pk-dstrip__dayhead">
          <h2 className="pk-fd__h2">
            {dayIndex === 0 ? t("Today's hours") : fmt(sel.iso, { weekday: "long", month: "short", day: "numeric" })}
          </h2>
          {stat.open > 0 && <span className="pk-dstrip__count">{t(`${stat.open} open`)}</span>}
        </div>
        <div className="pk-fd__rows">
          {!bookable ? (
            <p className="pk-railempty">{t("This pitch is not accepting bookings right now.")}</p>
          ) : consoleSlots.length === 0 || open.length === 0 ? (
            <div className="pk-dstrip__empty">
              <p>{consoleSlots.length === 0 ? t("No hours listed for this day yet.") : t("Every hour on this day is booked.")}</p>
              {nextOpen > 0 && (
                <button type="button" className="pk-dstrip__jump" onClick={() => pickDay(nextOpen)}>
                  <CalendarSearch className="h-3.5 w-3.5" aria-hidden />
                  {t("Next open")} {fmt(days[nextOpen].iso, { weekday: "short", month: "short", day: "numeric" })}
                </button>
              )}
            </div>
          ) : (
            consoleSlots.map((sl) => {
              const taken = sl.status !== "available";
              const g = groupOn(sl.id);
              const pct = taken ? 100 : g ? Math.round((g.current / g.max) * 100) : 0;
              const on = current?.id === sl.id;
              return (
                <button
                  key={sl.id}
                  type="button"
                  disabled={taken}
                  onClick={() => setPicked(sl.id)}
                  aria-pressed={on}
                  className={`pk-fd__slot ${on ? "is-on" : ""} ${taken ? "is-taken" : ""}`}
                >
                  <span>
                    <b>
                      {shortTime(sl.start_time)} {t("to")} {shortTime(sl.end_time)}
                    </b>
                    <small>
                      {taken
                        ? t("Booked")
                        : g
                          ? `${g.title} · ${t(`${g.current} of ${g.max} joined`)}`
                          : `${t("Open")} · ${formatBirr(sl.price)} · ${t("request now")}`}
                    </small>
                  </span>
                  <span className="pk-ring" aria-hidden>
                    <svg viewBox="0 0 46 46">
                      <circle className="pk-ring__track" cx="23" cy="23" r="19" />
                      <circle className="pk-ring__fill" cx="23" cy="23" r="19" style={{ strokeDasharray: `${((pct / 100) * 119.4).toFixed(1)} 119.4` }} />
                    </svg>
                    <small>{pct}%</small>
                  </span>
                </button>
              );
            })
          )}
        </div>
        {bookable && current && (
          canBook && payOnline ? (
            <div className="pk-fd__request pk-fd__pay">
              <form action={payAction}>
                <input type="hidden" name="slot_id" value={current.id} />
                <button type="submit" disabled={paying || pending || state.ok} className="pk-btn pk-btn--primary pk-btn--block">
                  {paying ? t("Opening the payment page") : t(`Pay ${formatBirr(current.price)} and book`)}
                  {!paying && <ArrowRight className="h-4 w-4" />}
                </button>
              </form>
              <form action={formAction}>
                <input type="hidden" name="slot_id" value={current.id} />
                <button type="submit" disabled={paying || pending || state.ok} className="pk-btn pk-btn--secondary pk-btn--block">
                  {state.ok ? t("Requested, pay at the pitch") : pending ? t("Sending") : t("Request and pay at the pitch")}
                </button>
              </form>
              {payState.error || state.error ? <p className="pk-fd__error">{payState.error ?? state.error}</p> : null}
            </div>
          ) : canBook ? (
            <form action={formAction} className="pk-fd__request">
              <input type="hidden" name="slot_id" value={current.id} />
              <button type="submit" disabled={pending || state.ok} className="pk-btn pk-btn--primary pk-btn--block">
                {state.ok
                  ? t("Requested")
                  : pending
                    ? t("Sending")
                    : t(`Request ${shortTime(current.start_time)} to ${shortTime(current.end_time)}`)}
                {!state.ok && <ArrowRight className="h-4 w-4" />}
              </button>
              {state.error ? <p className="pk-fd__error">{state.error}</p> : null}
            </form>
          ) : (
            <Link href={loginHref} className="pk-btn pk-btn--primary pk-btn--block pk-fd__request">
              {t("Log in to book")}
            </Link>
          )
        )}
        <p className="pk-fd__hint">
          {payOnline && canBook
            ? t("Pay by Telebirr or CBE transfer. Once the bank confirms it, your slot is booked.")
            : t("Requests go to the operator. The slot is held for you once they approve.")}
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-[20px] border border-[hsl(var(--kmf-line))] bg-[hsl(var(--kmf-card))] p-[17px]">
      <h2 lang="tr" className="m-0 text-[14px] font-bold uppercase tracking-[0.03em]">
        Book a slot
      </h2>
      <p className="m-0 mb-3 mt-[5px] text-[12.5px] leading-[1.5] text-[hsl(var(--kmf-muted))]">
        Requests go to the operator. The slot is held for you once they approve.
      </p>

      {/* ---- availability calendar ---- */}
      <div className="rounded-2xl border border-[hsl(var(--kmf-line))] bg-[hsl(var(--kmf-panel))] p-[13px_13px_11px] shadow-[0_14px_34px_hsl(var(--kmf-shadow)/0.4)]">
        <div className="flex items-center justify-between gap-2.5">
          <span className="flex items-center gap-2">
            <span className="grid h-[22px] w-[22px] place-items-center rounded-full border-[1.5px] border-pitch dark:border-[#4ade80]">
              <ClockIcon className="h-[11px] w-[11px] text-pitch dark:text-[#4ade80]" />
            </span>
            <span lang="tr" className="text-[11px] font-bold uppercase tracking-[0.14em]">
              Availability
            </span>
          </span>
        </div>

        <div className="mt-[11px] flex items-center justify-between gap-2">
          <div className="flex gap-1.5">
            <span className="flex items-center gap-[5px] rounded-lg border border-[hsl(var(--kmf-line))] bg-[hsl(var(--kmf-raise))] px-[9px] py-[5px] text-[11px] font-bold">
              {MONTHS[m - 1]} {y}
            </span>
            <span className="flex items-center gap-[5px] rounded-lg border border-[hsl(var(--kmf-line))] bg-[hsl(var(--kmf-raise))] px-[9px] py-[5px] text-[11px] font-bold">
              {selected.short} {selected.dayOfMonth}
            </span>
          </div>
          <div className="flex gap-[5px]">
            <CalButton
              label="Previous day"
              onClick={() => setDayIndex((i) => Math.max(0, i - 1))}
              disabled={dayIndex === 0}
            >
              <ChevronLeft className="h-3 w-3" />
            </CalButton>
            <CalButton label="Jump to today" onClick={() => setDayIndex(0)}>
              <CalendarIcon className="h-[11px] w-[11px]" />
            </CalButton>
            <CalButton
              label="Next day"
              onClick={() => setDayIndex((i) => Math.min(week.length - 1, i + 1))}
              disabled={dayIndex === week.length - 1}
            >
              <ChevronRight className="h-3 w-3" />
            </CalButton>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-7 gap-[2px]">
          {WEEKDAY_INITIALS.map((d) => (
            <span key={d} className="text-center text-[9px] font-bold text-[hsl(var(--kmf-faint))]">
              {d}
            </span>
          ))}
        </div>

        <div className="mt-[3px] grid grid-cols-7 gap-[2px]">
          {monthCells.map((cell, i) => {
            if (!cell) return <span key={`pad-${i}`} className="h-[30px]" />;
            const live = cell.index !== null;
            const isSelected = cell.index === dayIndex;
            const isToday = cell.index === 0;
            const count = live ? (openCount.get(cell.iso) ?? 0) : 0;
            return (
              <button
                key={`d-${cell.dayOfMonth}`}
                type="button"
                disabled={!live}
                onClick={() => live && setDayIndex(cell.index as number)}
                aria-pressed={isSelected}
                aria-label={`${MONTHS[m - 1]} ${cell.dayOfMonth}${live ? `, ${count} open` : ""}`}
                className={[
                  "relative h-[30px] rounded-[9px] border p-0 text-[11px] font-semibold transition-colors",
                  isSelected
                    ? "border-pitch bg-pitch text-white"
                    : isToday
                      ? "border-pitch/70 bg-[hsl(var(--kmf-raise))] text-[hsl(var(--kmf-ink))]"
                      : live
                        ? "border-transparent bg-[hsl(var(--kmf-raise))] text-[hsl(var(--kmf-ink))] hover:border-pitch/50"
                        : "cursor-default border-transparent bg-transparent text-[hsl(var(--kmf-dim))]",
                ].join(" ")}
              >
                {cell.dayOfMonth}
                {live && count > 0 ? (
                  <span className="absolute -left-[3px] -top-1 grid h-[14px] min-w-[14px] place-items-center rounded-md border-[1.5px] border-[hsl(var(--kmf-panel))] bg-pitch px-[3px] text-[8.5px] font-bold text-white">
                    {count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      <p lang="tr" className="m-0 mt-3.5 text-[10px] font-bold uppercase tracking-[0.13em] text-[hsl(var(--kmf-faint))]">
        Slots · {selected.short} · {selected.label}
      </p>

      {/* ---- slot list ---- */}
      <div className="mt-3 grid gap-[7px]">
        {!bookable ? (
          <p className="m-0 text-[13px] text-[hsl(var(--kmf-muted))]">
            This pitch is not accepting bookings right now.
          </p>
        ) : daySlots.length === 0 ? (
          <p className="m-0 text-[13px] text-[hsl(var(--kmf-muted))]">
            No open slots for this day.
          </p>
        ) : (
          daySlots.map((slot) => (
            <SlotRow key={slot.id} slot={slot} canBook={canBook} loginHref={loginHref} />
          ))
        )}
      </div>

      <p className="m-0 mt-3 rounded-[10px] bg-[hsl(var(--kmf-inner))] px-3 py-2.5 text-[11.5px] leading-[1.5] text-[hsl(var(--kmf-faint))]">
        Pay on time. An unpaid slot can be released to another group.
      </p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */

function SlotRow({
  slot, canBook, loginHref,
}: {
  slot: FieldSlot;
  canBook: boolean;
  loginHref: string;
}) {
  const [state, formAction, pending] = useActionState(bookSlot, { ok: false });
  const taken = slot.status !== "available";

  return (
    <div className="flex items-center justify-between gap-2.5 rounded-[13px] border border-[hsl(var(--kmf-line))] px-3 py-[9px]">
      <div>
        <p className="m-0 text-[13.5px] font-bold">
          {shortTime(slot.start_time)} to {shortTime(slot.end_time)}
        </p>
        <p className="m-0 mt-px text-[11.5px] text-[hsl(var(--kmf-faint))]">
          {formatBirr(slot.price)}
        </p>
        {state.error ? (
          <p className="m-0 mt-1 text-[11.5px] font-semibold text-red-500">{state.error}</p>
        ) : null}
      </div>

      {state.ok ? (
        <span className="flex items-center gap-[5px] text-[12px] font-bold text-pitch dark:text-[#4ade80]">
          <CheckIcon className="h-[13px] w-[13px]" />
          Requested
        </span>
      ) : taken ? (
        <span className="rounded-full bg-[hsl(var(--kmf-raise))] px-2.5 py-1 text-[11px] font-bold text-[hsl(var(--kmf-muted))]">
          Booked
        </span>
      ) : canBook ? (
        <form action={formAction}>
          <input type="hidden" name="slot_id" value={slot.id} />
          <button
            type="submit"
            disabled={pending}
            className="rounded-full border border-white/[0.28] bg-[linear-gradient(180deg,rgba(255,255,255,.22),rgba(255,255,255,0)_46%),linear-gradient(180deg,#1db457,#15803d)] px-4 py-[7px] text-[12px] font-bold text-white shadow-[0_0_12px_rgba(34,197,94,.3),inset_0_1px_0_rgba(255,255,255,.4),inset_0_-5px_10px_rgba(0,0,0,.24)] transition-transform hover:-translate-y-px disabled:opacity-60"
          >
            {pending ? "Sending…" : "Book"}
          </button>
        </form>
      ) : (
        <Link
          href={loginHref}
          className="rounded-full border border-[hsl(var(--kmf-line))] px-4 py-[7px] text-[12px] font-bold text-[hsl(var(--kmf-ink))] no-underline hover:border-pitch/50"
        >
          Log in
        </Link>
      )}
    </div>
  );
}

function CalButton({
  label, onClick, disabled, children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="grid h-6 w-[26px] place-items-center rounded-lg bg-[hsl(var(--kmf-raise))] text-[hsl(var(--kmf-muted))] transition-colors hover:text-[hsl(var(--kmf-ink))] disabled:opacity-40"
    >
      {children}
    </button>
  );
}

/* ---- icons ---- */
const s = { fill: "none", strokeWidth: 2.4, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

function ClockIcon({ className }: { className?: string }) {
  return <svg viewBox="0 0 24 24" className={className} stroke="currentColor" {...s} aria-hidden><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>;
}
function ChevronLeft({ className }: { className?: string }) {
  return <svg viewBox="0 0 24 24" className={className} stroke="currentColor" fill="none" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m15 18-6-6 6-6" /></svg>;
}
function ChevronRight({ className }: { className?: string }) {
  return <svg viewBox="0 0 24 24" className={className} stroke="currentColor" fill="none" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m9 18 6-6-6-6" /></svg>;
}
function CalendarIcon({ className }: { className?: string }) {
  return <svg viewBox="0 0 24 24" className={className} stroke="currentColor" fill="none" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="3" y="4" width="18" height="18" rx="3" /><path d="M8 2v4M16 2v4M3 10h18" /></svg>;
}
function CheckIcon({ className }: { className?: string }) {
  return <svg viewBox="0 0 24 24" className={className} stroke="currentColor" fill="none" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M20 6 9 17l-5-5" /></svg>;
}
