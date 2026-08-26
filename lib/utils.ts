import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** Merge Tailwind classes with proper conflict resolution. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Format a number as Ethiopian Birr. */
export function formatBirr(amount: number) {
  return `${amount.toLocaleString("en-US")} Br`;
}

/**
 * Every date/time label in the product is Addis Ababa wall-clock time. Pinning
 * the zone matters beyond correctness: these run during SSR (usually a UTC
 * server) AND in the browser (usually UTC+3) — without an explicit timeZone
 * the two produce different strings and React logs a hydration mismatch, with
 * every timestamp visibly jumping right after load.
 */
const ADDIS_TZ = "Africa/Addis_Ababa";

/** Format an ISO date (yyyy-mm-dd) into a friendly label. */
export function formatDate(iso: string) {
  // Parse AND format as UTC so the calendar date survives every runtime TZ.
  const d = new Date(iso + "T00:00:00Z");
  return d.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

/** Format a timestamp (ISO 8601) into a friendly date + time label. */
export function formatDateTime(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: ADDIS_TZ,
  });
}

/** Format a HH:mm–HH:mm time range. */
export function formatTimeRange(start: string, end: string) {
  return `${start} – ${end}`;
}

/**
 * The first day of a month, as `yyyy-mm-01` — the key the dues ledger uses for
 * a billing period. Defaults to the current month.
 */
export function monthKey(date: Date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}-01`;
}

/** Turn a `yyyy-mm-01` period key into "August 2026". */
export function formatMonth(period: string) {
  const d = new Date(`${period.slice(0, 7)}-01T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return period;
  return d.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** The last `count` month keys, most recent first. */
export function recentMonthKeys(count = 6, from: Date = new Date()) {
  return Array.from({ length: count }, (_, i) =>
    monthKey(new Date(from.getFullYear(), from.getMonth() - i, 1)),
  );
}

/** Turn a string into initials for avatar fallbacks. */
export function initials(name: string) {
  return name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}
