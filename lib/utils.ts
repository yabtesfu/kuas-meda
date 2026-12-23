import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { FIELD_TYPES, type FieldType } from "@/types/database";

/** Merge Tailwind classes with proper conflict resolution. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Format a number as Ethiopian Birr. */
export function formatBirr(amount: number) {
  return `${amount.toLocaleString("en-US")} Br`;
}

/** A field listed before its operator set a price carries 0, which is never shown as a price. */
export function hasPrice(price: number | string | null | undefined) {
  return Number(price) > 0;
}

/** Price order, cheapest first (or dearest with -1), with unpriced fields last either way. */
export function comparePrice(a: number | string, b: number | string, direction: 1 | -1 = 1) {
  if (hasPrice(a) !== hasPrice(b)) return hasPrice(a) ? -1 : 1;
  return (Number(a) - Number(b)) * direction;
}

/**
 * Every date/time label in the product is Addis Ababa wall clock time. Pinning
 * the zone matters beyond correctness: these run during SSR (usually a UTC
 * server) AND in the browser (usually UTC+3). Without an explicit timeZone
 * the two produce different strings and React logs a hydration mismatch, with
 * every timestamp visibly jumping right after load.
 */
const ADDIS_TZ = "Africa/Addis_Ababa";

/**
 * Today's calendar date in Addis Ababa, as a `yyyy-mm-dd` key. Computed on the
 * server and handed to client components as a prop, so a page rendered just
 * before midnight in one zone and hydrated just after it in another still
 * agrees on which day "today" is.
 */
export function todayKey(date: Date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: ADDIS_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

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

/** A timestamp's time of day: "9:11 PM". */
export function formatClock(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: ADDIS_TZ });
}

/** The heading for a day of entries: "Today", "Yesterday" or "Fri, Dec 4". */
export function formatDayHeading(key: string, today: string) {
  if (key === today) return "Today";
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  if (key === d.toISOString().slice(0, 10)) return "Yesterday";
  return formatDate(key);
}

/**
 * A timestamp as a plain calendar date: "Aug 12, 2026". For "joined" and
 * "started" labels, where the time of day is noise.
 */
export function formatShortDate(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: ADDIS_TZ,
  });
}

/** Format a time range as "18:00 to 19:00". */
export function formatTimeRange(start: string, end: string) {
  return `${hhmm(start)} to ${hhmm(end)}`;
}

/**
 * The first day of a month, as `yyyy-mm-01`: the key the dues ledger uses for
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

/**
 * A Postgres `time` comes back as "18:00:00"; every label in the product
 * wants "18:00". Anything already in that shape passes through untouched.
 */
export function hhmm(time: string) {
  return /^\d{2}:\d{2}:\d{2}/.test(time) ? time.slice(0, 5) : time;
}

/**
 * A field photo through the site's own image resizer, so a card loads a small
 * copy instead of the uploaded original (often a few megabytes).
 */
/** Every size a field can be booked as, smallest first; the main size alone before the sizes list existed. */
export function fieldSizes(field: { field_type: FieldType; field_sizes?: FieldType[] | null }): FieldType[] {
  const list = field.field_sizes?.length ? field.field_sizes : [field.field_type];
  return FIELD_TYPES.filter((ty) => list.includes(ty));
}

/** Whether the pitch can be set up for this size, such as a filter's "6v6". */
export function takesSize(field: { field_type: FieldType; field_sizes?: FieldType[] | null }, size: string): boolean {
  return fieldSizes(field).some((ty) => ty === size);
}

/** "7v7", or "5v5 to 7v7" for a pitch that takes several sizes. */
export function sizeRange(field: { field_type: FieldType; field_sizes?: FieldType[] | null }): string {
  const list = fieldSizes(field);
  return list.length > 1 ? `${list[0]} to ${list[list.length - 1]}` : list[0] ?? field.field_type;
}

/**
 * The zoom the page is drawn at (the guest pages run at 0.85 from 1024px).
 * getBoundingClientRect and innerHeight are screen px, while offsetTop,
 * offsetHeight and the px written to styles are the page's own, so code that
 * mixes them multiplies or divides by this.
 */
export function pageZoom(): number {
  return (typeof document !== "undefined" && document.documentElement.currentCSSZoom) || 1;
}

export const DEFAULT_FIELD_PHOTO = "/field-photos/default/pitch.webp";

/** The field's cover, or the plain pitch while it has no photo of its own. */
export function fieldPhoto(field: { image_url?: string | null }): string {
  return field.image_url || DEFAULT_FIELD_PHOTO;
}

export function resizedPhoto(url: string, width: 256 | 640 | 1080 = 640): string {
  return `/_next/image?url=${encodeURIComponent(url)}&w=${width}&q=75`;
}
