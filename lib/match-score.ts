// ---------------------------------------------------------------------------
// Kuas Meda match score: how well an open group fits a player, 0 to 100.
//
// Only real signals count, each 0 to 100, and the score is the weighted mean
// of the ones that are known; an unknown one is null and left out, never
// guessed.
//   skill        the player's level against the group's
//   reliability  the player's own reliability score
//   distance     km to the field when the browser knows where the player is
//                (marked down past their maximum travel distance), else
//                whether the field is in one of their preferred sub cities
//   availability whether the next match falls in a part of the day they play
//   position     whether the group needs their preferred or second position
//   format       whether the field is the size they prefer
// ---------------------------------------------------------------------------

import type { Group, PlayerPreferences, PlayTime, Profile, SkillLevel } from "@/types/database";

export interface MatchBreakdown {
  skill: number;
  reliability: number;
  distance: number | null;
  availability: number | null;
  position: number | null;
  format: number | null;
}

export interface MatchContext {
  /** Distance to the group's field, when the browser knows where the player is. */
  km?: number | null;
  /** The player's saved preferences. */
  prefs?: PlayerPreferences | null;
  /** HH:MM:SS start of the group's next match, when one is booked. */
  startTime?: string | null;
  /** The group's field, for its sub city and size. */
  field?: { sub_city?: string | null; field_type?: string | null } | null;
}

const WEIGHTS: Record<keyof MatchBreakdown, number> = {
  skill: 0.25,
  distance: 0.2,
  reliability: 0.15,
  availability: 0.15,
  position: 0.15,
  format: 0.1,
};

function skillCompatibility(player: SkillLevel, group: SkillLevel): number {
  if (group === "mixed") return 90;
  if (player === group) return 100;
  const order: SkillLevel[] = ["beginner", "intermediate", "advanced"];
  const pi = order.indexOf(player);
  const gi = order.indexOf(group);
  if (pi < 0 || gi < 0) return 70;
  return Math.abs(pi - gi) === 1 ? 65 : 40;
}

/** Full marks within a kilometre, nothing past fifteen. */
function distanceScore(km: number): number {
  return Math.round(Math.max(0, Math.min(100, 100 - ((km - 1) / 14) * 100)));
}

/** The part of the day a start time falls in, split as the fields page splits it. */
export function partOfDay(startTime: string): PlayTime {
  const hour = Number(startTime.slice(0, 2));
  return hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";
}

export function computeMatchBreakdown(player: Profile, group: Group, ctx: MatchContext = {}): MatchBreakdown {
  const { km = null, prefs = null, startTime = null, field = null } = ctx;

  let distance: number | null = null;
  if (km != null) {
    distance = distanceScore(km);
    if (prefs && km > prefs.max_distance_km) distance = Math.min(distance, 20);
  } else if (prefs?.sub_cities.length && field?.sub_city) {
    distance = prefs.sub_cities.includes(field.sub_city) ? 85 : 35;
  }

  const availability =
    prefs?.play_times.length && startTime ? (prefs.play_times.includes(partOfDay(startTime)) ? 100 : 25) : null;

  const needs = group.positions_needed ?? {};
  const needed = Object.entries(needs).filter(([, n]) => (n ?? 0) > 0).map(([p]) => p);
  let position: number | null = null;
  if (needed.length > 0 && player.preferred_position) {
    position = needed.includes(player.preferred_position)
      ? 100
      : player.secondary_position && needed.includes(player.secondary_position)
        ? 75
        : 30;
  }

  const format = prefs?.field_size && field?.field_type ? (prefs.field_size === field.field_type ? 100 : 50) : null;

  return {
    skill: skillCompatibility(player.skill_level, group.skill_level),
    reliability: Math.round(Number(player.reliability_score) || 0),
    distance,
    availability,
    position,
    format,
  };
}

export function computeMatchScore(player: Profile, group: Group, ctx: MatchContext = {}): number {
  const b = computeMatchBreakdown(player, group, ctx);
  let sum = 0;
  let weight = 0;
  for (const key of Object.keys(WEIGHTS) as (keyof MatchBreakdown)[]) {
    const value = b[key];
    if (value == null) continue;
    sum += value * WEIGHTS[key];
    weight += WEIGHTS[key];
  }
  return weight > 0 ? Math.round(sum / weight) : 0;
}

export function matchScoreLabel(score: number): {
  label: string;
  tone: "high" | "mid" | "low";
} {
  if (score >= 80) return { label: "Great match", tone: "high" };
  if (score >= 60) return { label: "Good match", tone: "mid" };
  return { label: "Possible match", tone: "low" };
}
