// Folds of the match history that the Matches sheets and the profile's record,
// stats and clubs tabs all read.

import type { MatchRow } from "@/lib/data/player";

export interface FieldPlayed {
  fieldId: string;
  name: string;
  subCity: string;
  visits: number;
  /** yyyy-mm-dd of the latest visit. */
  last: string;
  groups: string[];
}

/** Monday = 0 ... Sunday = 6, from a yyyy-mm-dd key. */
export function weekdayOf(iso: string): number {
  return (new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7;
}

/** Attended matches folded by field, most visited first. */
export function fieldsPlayed(history: MatchRow[]): FieldPlayed[] {
  const byField = new Map<string, FieldPlayed>();
  for (const m of history) {
    if (m.status !== "attended") continue;
    const f = byField.get(m.fieldId) ?? {
      fieldId: m.fieldId,
      name: m.fieldName,
      subCity: m.subCity,
      visits: 0,
      last: m.date,
      groups: [],
    };
    f.visits += 1;
    if (m.date > f.last) f.last = m.date;
    if (!f.groups.includes(m.title)) f.groups.push(m.title);
    byField.set(m.fieldId, f);
  }
  return [...byField.values()].sort((a, b) => b.visits - a.visits);
}

/** Attended matches per group, most played first. */
export function matchesByGroup(history: MatchRow[]): { id: string; title: string; count: number }[] {
  const byGroup = new Map<string, { id: string; title: string; count: number }>();
  for (const m of history) {
    if (m.status !== "attended") continue;
    const g = byGroup.get(m.id) ?? { id: m.id, title: m.title, count: 0 };
    g.count += 1;
    byGroup.set(m.id, g);
  }
  return [...byGroup.values()].sort((a, b) => b.count - a.count);
}

/** Attended matches per weekday, Monday first. */
export function matchesByWeekday(history: MatchRow[]): number[] {
  const days = [0, 0, 0, 0, 0, 0, 0];
  for (const m of history) if (m.status === "attended") days[weekdayOf(m.date)] += 1;
  return days;
}

/** Consecutive weeks, counting back from this one, with an attended match. */
export function weeklyStreak(history: MatchRow[], todayIso: string): number {
  const today = new Date(`${todayIso}T12:00:00Z`).getTime();
  const weeks = new Set<number>();
  for (const m of history) {
    if (m.status !== "attended") continue;
    const daysAgo = Math.floor((today - new Date(`${m.date}T12:00:00Z`).getTime()) / 86_400_000);
    if (daysAgo >= 0) weeks.add(Math.floor(daysAgo / 7));
  }
  let streak = 0;
  while (weeks.has(streak)) streak += 1;
  return streak;
}

/** The three group gradients the artboards cycle through, by title. */
export function groupTone(title: string): { chip: string; shadow: string } {
  const tones = [
    { chip: "linear-gradient(140deg, #0d9488, #16a34a)", shadow: "rgba(13, 148, 136, 0.6)" },
    { chip: "linear-gradient(140deg, #d97706, #fbbf24)", shadow: "rgba(217, 119, 6, 0.6)" },
    { chip: "linear-gradient(140deg, #2563eb, #60a5fa)", shadow: "rgba(37, 99, 235, 0.6)" },
  ];
  let hash = 0;
  for (const ch of title) hash = (hash * 31 + ch.charCodeAt(0)) % 1_000_003;
  return tones[hash % tones.length];
}
