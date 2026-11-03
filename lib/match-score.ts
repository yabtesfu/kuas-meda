// ---------------------------------------------------------------------------
// Kuas Meda - match score (placeholder)
//
// Produces a 0-100 "match score" for how well a group fits a given player.
// The weights & signals here are intentionally simple/mock so the UI can show
// meaningful numbers today, but the shape is designed to be replaced by real
// logic (geo distance, historical reliability, live availability) later.
//
// Note: players don't pick positions in Kuas Meda - teams are balanced at game
// time - so the score is based on distance, skill fit, reliability and timing.
// ---------------------------------------------------------------------------

import type { Group, Profile, SkillLevel } from "@/types/database";

export interface MatchBreakdown {
  distance: number; // 0-100 - closeness of the field (mocked)
  skill: number; // 0-100 - skill level compatibility
  reliability: number; // 0-100 - player's reliability score
  availability: number; // 0-100 - time-slot fit (mocked)
}

const WEIGHTS: Record<keyof MatchBreakdown, number> = {
  distance: 0.25,
  skill: 0.3,
  reliability: 0.25,
  availability: 0.2,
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

function mockAvailabilityScore(playerId: string, group: Group, slotId: string | null): number {
  const seed = (playerId + (slotId ?? group.id))
    .split("")
    .reduce((acc, c) => acc + c.charCodeAt(0), 0);
  return 60 + (seed % 40); // 60-99
}

/** `slotId` is the group's next match's slot, when it has one booked. */
export function computeMatchBreakdown(
  player: Profile,
  group: Group,
  slotId: string | null = null,
): MatchBreakdown {
  return {
    distance: mockDistanceScore(player.id, group),
    skill: skillCompatibility(player.skill_level, group.skill_level),
    reliability: player.reliability_score,
    availability: mockAvailabilityScore(player.id, group, slotId),
  };
}

export function computeMatchScore(player: Profile, group: Group, slotId: string | null = null): number {
  const b = computeMatchBreakdown(player, group, slotId);
  const score =
    b.distance * WEIGHTS.distance +
    b.skill * WEIGHTS.skill +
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
