// ---------------------------------------------------------------------------
// Kuas Meda - match score (placeholder)
//
// Produces a 0-100 "match score" for how well a group fits a given player.
// The weights & signals here are intentionally simple/mock so the UI can show
// meaningful numbers today, but the shape is designed to be replaced by real
// logic (geo distance, historical reliability, live availability) later.
// ---------------------------------------------------------------------------

import type { Group, Profile, SkillLevel } from "@/types/database";

export interface MatchBreakdown {
  distance: number; // 0-100 - closeness of the field (mocked)
  skill: number; // 0-100 - skill level compatibility
  position: number; // 0-100 - does the group need the player's position
  reliability: number; // 0-100 - player's reliability score
  availability: number; // 0-100 - time-slot fit (mocked)
}

const WEIGHTS: Record<keyof MatchBreakdown, number> = {
  distance: 0.2,
  skill: 0.25,
  position: 0.2,
  reliability: 0.2,
  availability: 0.15,
};

function skillCompatibility(player: SkillLevel, group: SkillLevel): number {
  if (group === "mixed") return 90;
  if (player === group) return 100;
  const order: SkillLevel[] = ["beginner", "intermediate", "advanced"];
  const pi = order.indexOf(player);
  const gi = order.indexOf(group);
  if (pi < 0 || gi < 0) return 70;
  const diff = Math.abs(pi - gi);
  return diff === 1 ? 65 : 40;
}

/**
 * Deterministic pseudo-distance so demo numbers are stable per (player, group)
 * without needing real coordinates yet.
 */
function mockDistanceScore(playerId: string, group: Group): number {
  const seed = (playerId + group.field_id)
    .split("")
    .reduce((acc, c) => acc + c.charCodeAt(0), 0);
  return 55 + (seed % 45); // 55-99
}

function mockAvailabilityScore(playerId: string, group: Group): number {
  const seed = (playerId + group.slot_id)
    .split("")
    .reduce((acc, c) => acc + c.charCodeAt(0), 0);
  return 60 + (seed % 40); // 60-99
}

export function computeMatchBreakdown(
  player: Profile,
  group: Group,
): MatchBreakdown {
  const positionNeeded =
    group.positions_needed.length === 0 ||
    group.positions_needed.includes(player.preferred_position) ||
    group.positions_needed.includes("any");

  return {
    distance: mockDistanceScore(player.id, group),
    skill: skillCompatibility(player.skill_level, group.skill_level),
    position: positionNeeded ? 100 : 50,
    reliability: player.reliability_score,
    availability: mockAvailabilityScore(player.id, group),
  };
}

export function computeMatchScore(player: Profile, group: Group): number {
  const b = computeMatchBreakdown(player, group);
  const score =
    b.distance * WEIGHTS.distance +
    b.skill * WEIGHTS.skill +
    b.position * WEIGHTS.position +
    b.reliability * WEIGHTS.reliability +
    b.availability * WEIGHTS.availability;
  return Math.round(score);
}

export function matchScoreLabel(score: number): {
  label: string;
  tone: "high" | "mid" | "low";
} {
  if (score >= 80) return { label: "Great match", tone: "high" };
  if (score >= 60) return { label: "Good match", tone: "mid" };
  return { label: "Possible match", tone: "low" };
}
