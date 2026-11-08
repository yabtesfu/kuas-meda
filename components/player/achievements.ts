// The eleven badges from the Player Profile artboard, scored from the record.

import type { PlayerStats } from "@/lib/data/player";
import type { Profile } from "@/types/database";

export interface Achievement {
  key: string;
  image: string;
  title: [string];
  desc: [string];
  current: number;
  target: number;
  /** Shown instead of "current/target" when the tally is not a plain count. */
  count?: string;
}

export const TROPHY_IMAGE = "/badges/trophy.png";

export const isDone = (a: Achievement) => a.current >= a.target;
export const progress = (a: Achievement) => Math.min(1, a.target > 0 ? a.current / a.target : 0);

export function achievementsFor(profile: Profile, stats: PlayerStats): Achievement[] {
  const distinctGroups = new Set(stats.history.map((h) => h.id)).size;

  // Longest run of attended matches with no removal in between, oldest first.
  let run = 0;
  let bestRun = 0;
  for (const h of [...stats.history].reverse()) {
    if (h.status === "removed") run = 0;
    else if (h.status === "attended") bestRun = Math.max(bestRun, ++run);
  }

  const morning = stats.history.some((h) => h.status !== "removed" && h.start < "12:00");
  const rating = profile.rating;
  const capped = (n: number, max: number) => Math.min(n, max);

  return [
    {
      key: "first-match",
      image: "/badges/first-match.png",
      title: ["First match"],
      desc: ["Play your first game"],
      current: capped(stats.matchesPlayed, 1),
      target: 1,
    },
    {
      key: "regular",
      image: "/badges/five-matches.png",
      title: ["Regular player"],
      desc: ["Play five games"],
      current: capped(stats.matchesPlayed, 5),
      target: 5,
    },
    {
      key: "group-starter",
      image: "/badges/group-starter.png",
      title: ["Group starter"],
      desc: ["Start your own group"],
      current: capped(stats.groupsCreated, 1),
      target: 1,
    },
    {
      key: "perfect-month",
      image: "/badges/perfect-month.png",
      title: ["Perfect month"],
      desc: ["Show up on time for 30 days"],
      current: stats.perfectStreakDays,
      target: 30,
    },
    {
      key: "team-player",
      image: "/badges/team-player.png",
      title: ["Team player"],
      desc: ["Join 3 different groups"],
      current: capped(distinctGroups, 3),
      target: 3,
    },
    {
      key: "reliable-baller",
      image: "/badges/reliable-baller.png",
      title: ["Reliable baller"],
      desc: ["Attend 10 booked matches without missing"],
      current: capped(bestRun, 10),
      target: 10,
    },
    {
      key: "early-bird",
      image: "/badges/early-bird.png",
      title: ["Early bird"],
      desc: ["Book or join a morning match"],
      current: morning ? 1 : 0,
      target: 1,
    },
    {
      key: "fair-play",
      image: "/badges/fair-play.png",
      title: ["Fair play"],
      desc: ["Receive 5 positive behavior ratings"],
      current: capped(stats.positiveRatings, 5),
      target: 5,
    },
    {
      key: "top-rated",
      image: "/badges/top-rated.png",
      title: ["Top rated"],
      desc: ["Reach a 4.5+ player rating"],
      current: capped(rating, 4.5),
      target: 4.5,
      count: rating.toFixed(1),
    },
    {
      key: "field-explorer",
      image: "/badges/field-explorer.png",
      title: ["Field explorer"],
      desc: ["Play at 3 different fields"],
      current: capped(stats.fieldsVisited, 3),
      target: 3,
    },
    {
      key: "trusted-member",
      image: "/badges/trusted-member.png",
      title: ["Trusted member"],
      desc: ["Get accepted into 5 groups"],
      current: capped(stats.acceptedApplications, 5),
      target: 5,
    },
  ];
}
