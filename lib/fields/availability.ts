// ---------------------------------------------------------------------------
// Day and slot helpers shared by the server queries and the browse UI.
//
// Deliberately NOT "server-only": the browser re-derives chips, counts and
// calendar badges as the player changes day or time-of-day, and it has to agree
// with what the server fetched. One implementation, both sides.
//
// Everything is anchored to Addis Ababa (UTC+3, no DST). A server in UTC would
// otherwise roll over to "tomorrow" at 21:00 local, hiding the evening slots
// players are most likely to be booking.
// ---------------------------------------------------------------------------

import type { FieldSlot } from "@/types/database";

export const ADDIS_TZ = "Africa/Addis_Ababa";

/** How many days ahead the directory publishes. */
export const WEEK_LENGTH = 7;

export type Segment = "any" | "morning" | "afternoon" | "evening";

export type DayCell = {
  /** 0-based offset from today. */
  index: number;
  /** yyyy-mm-dd, the shape `field_slots.date` uses. */
  iso: string;
  /** 0 = Sunday … 6 = Saturday. */
  weekday: number;
  /** Day of month. */
  dayOfMonth: number;
  /** "Tue" */
  short: string;
  /** "Aug 18" */
  label: string;
};

/** Today's date in Addis, as yyyy-mm-dd. */
export function todayInAddis(now: Date = new Date()): string {
  // en-CA formats as yyyy-mm-dd, which is exactly the SQL date shape.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: ADDIS_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** Shift a yyyy-mm-dd string by whole days, staying calendar-correct. */
export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  // Noon UTC keeps the arithmetic clear of any DST/offset edge.
  const base = new Date(Date.UTC(y, m - 1, d, 12));
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().slice(0, 10);
}

const SHORT_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const SHORT_MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

/** Describe a yyyy-mm-dd without going through the local timezone. */
export function describeDay(iso: string, index = 0): DayCell {
  const [y, m, d] = iso.split("-").map(Number);
  const at = new Date(Date.UTC(y, m - 1, d, 12));
  return {
    index,
    iso,
    weekday: at.getUTCDay(),
    dayOfMonth: d,
    short: SHORT_DAYS[at.getUTCDay()],
    label: `${SHORT_MONTHS[m - 1]} ${d}`,
  };
}

/** The bookable window: today plus the next six days. */
export function bookableWeek(from: string = todayInAddis()): DayCell[] {
  return Array.from({ length: WEEK_LENGTH }, (_, i) =>
    describeDay(addDays(from, i), i),
  );
}

/** Hour-of-day from a "HH:mm" or "HH:mm:ss" time. */
export function hourOf(time: string): number {
  return Number(time.slice(0, 2));
}

/** Which part of the day a slot falls in. */
export function segmentOf(time: string): Exclude<Segment, "any"> {
  const h = hourOf(time);
  if (h < 12) return "morning";
  if (h < 17) return "afternoon";
  return "evening";
}

/** Does this slot match the selected time-of-day filter? */
export function inSegment(time: string, segment: Segment): boolean {
  return segment === "any" || segmentOf(time) === segment;
}

/** "17:00:00" -> "17:00" */
export function shortTime(time: string): string {
  return time.slice(0, 5);
}

/** A slot a player can actually request. */
export function isOpen(slot: FieldSlot): boolean {
  return slot.status === "available";
}

/**
 * Group a field's slots by date for quick lookup.
 *
 * Note: row-level security only ever hands a player `status = 'available'`
 * slots, so a day with no entry here means "nothing open", not "no slots
 * exist". The UI says "No open slots" rather than claiming the day is unpublished.
 */
export function byDate(slots: FieldSlot[]): Map<string, FieldSlot[]> {
  const map = new Map<string, FieldSlot[]>();
  for (const slot of slots) {
    const list = map.get(slot.date);
    if (list) list.push(slot);
    else map.set(slot.date, [slot]);
  }
  for (const list of map.values()) {
    list.sort((a, b) => a.start_time.localeCompare(b.start_time));
  }
  return map;
}
