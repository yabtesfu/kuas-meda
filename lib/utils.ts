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

/** Format an ISO date (yyyy-mm-dd) into a friendly label. */
export function formatDate(iso: string) {
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

/** Format a HH:mm - HH:mm time range. */
export function formatTimeRange(start: string, end: string) {
  return `${start} - ${end}`;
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
