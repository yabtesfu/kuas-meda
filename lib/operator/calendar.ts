/**
 * Pure date helpers for the operator console (dashboard mini calendar and the
 * full Calendar page). No "use client" or "server-only" so both sides can use
 * them.
 *
 * Every date in the product is a `yyyy-mm-dd` key in Addis Ababa wall clock
 * time. All arithmetic here runs on UTC midnight of that key, so the calendar
 * date never drifts whichever runtime time zone the code happens to run in
 * (a UTC server during SSR, a UTC+3 phone in the browser).
 */

export const WEEKDAYS: { en: string; }[] = [
  { en: "Mon", },
  { en: "Tue", },
  { en: "Wed", },
  { en: "Thu", },
  { en: "Fri", },
  { en: "Sat", },
  { en: "Sun", },
];

export const MONTHS: { en: string; }[] = [
  { en: "January", },
  { en: "February", },
  { en: "March", },
  { en: "April", },
  { en: "May", },
  { en: "June", },
  { en: "July", },
  { en: "August", },
  { en: "September", },
  { en: "October", },
  { en: "November", },
  { en: "December", },
];

const pad = (n: number) => String(n).padStart(2, "0");

/** `2026-08-26` into its numeric parts. Month is 1 to 12. */
export function parseKey(key: string): { y: number; m: number; d: number } {
  const [y, m, d] = key.split("-").map(Number);
  return { y, m, d };
}

export function toKey(y: number, m: number, d: number): string {
  return `${y}-${pad(m)}-${pad(d)}`;
}

/** The key `n` days after (or before, when negative) `key`. */
export function addDays(key: string, n: number): string {
  const { y, m, d } = parseKey(key);
  const date = new Date(Date.UTC(y, m - 1, d + n));
  return toKey(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

export function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** Weekday of the 1st of the month, Monday first (0 = Monday, 6 = Sunday). */
export function firstWeekday(y: number, m: number): number {
  return (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
}

/** Weekday of a key, Monday first. */
export function weekdayIndex(key: string): number {
  const { y, m, d } = parseKey(key);
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
}

/** Step a (year, month) pair by whole months, wrapping the year. */
export function shiftMonth(
  y: number,
  m: number,
  delta: number,
): { y: number; m: number } {
  const index = y * 12 + (m - 1) + delta;
  return { y: Math.floor(index / 12), m: (index % 12) + 1 };
}

/** "August" for a 1 to 12 month number. */
export function monthName(m: number, _lang?: "en"): string {
  return MONTHS[m - 1]?.en ?? "";
}

/** Whole minutes between two `HH:mm` clock times. */
export function minutesBetween(start: string, end: string): number {
  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  return eh * 60 + em - (sh * 60 + sm);
}

/** The Monday first calendar grid for a month: blanks, then 1..n. */
export function monthCells(y: number, m: number): (number | null)[] {
  const blanks = firstWeekday(y, m);
  const days = daysInMonth(y, m);
  const cells: (number | null)[] = [];
  for (let i = 0; i < blanks; i++) cells.push(null);
  for (let d = 1; d <= days; d++) cells.push(d);
  return cells;
}
