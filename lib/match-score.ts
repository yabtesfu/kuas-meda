// ---------------------------------------------------------------------------
// Kuas Meda match score: how well an open group fits a player, 0 to 100.
//
// Only real signals count. Skill fit and the player's reliability are always
// known; distance counts only where the browser has told us where the player
// is. Time fit waits for the play times players will save in Settings, so it
// is left out (null) rather than guessed, and the score is the weighted mean
// of whatever is known.
// ---------------------------------------------------------------------------

import type { Group, Profile, SkillLevel } from "@/types/database";

export interface MatchBreakdown {
  /** Skill level compatibility, 0 to 100. */
  skill: number;
  /** The player's own reliability score. */
  reliability: number;
  /** Closeness of the field, or null when the player's position is unknown. */
  distance: number | null;
  /** Time fit, null until play time preferences exist. */
  availability: number | null;
}

const WEIGHTS: Record<keyof MatchBreakdown, number> = {
  skill: 0.4,
  distance: 0.35,
  reliability: 0.25,
  availability: 0.25,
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

/** `km` is the distance from the player to the group's field, when known. */
export function computeMatchBreakdown(player: Profile, group: Group, km: number | null = null): MatchBreakdown {
  return {
    skill: skillCompatibility(player.skill_level, group.skill_level),
    reliability: Math.round(Number(player.reliability_score) || 0),
    distance: km == null ? null : distanceScore(km),
    availability: null,
  };
}

export function computeMatchScore(player: Profile, group: Group, km: number | null = null): number {
  const b = computeMatchBreakdown(player, group, km);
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
