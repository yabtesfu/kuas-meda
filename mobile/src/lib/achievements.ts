import { photoUrl } from "@/lib/supabase";
import type { PlayerRecord } from "@/lib/record";

// A copy of the website's badges (components/player/achievements.ts); change both together.
export type Achievement = { key: string; image: string; title: string; desc: string; current: number; target: number; count?: string };

export const isDone = (a: Achievement) => a.current >= a.target;
export const progress = (a: Achievement) => Math.min(1, a.target > 0 ? a.current / a.target : 0);

const DAY_MS = 86400000;
// Through the website's resizer: 40 KB at 256px instead of 160 KB.
const badge = (name: string) => photoUrl(`/badges/${name}.png`, 256)!;

export function achievementsFor(record: PlayerRecord, rating: number): Achievement[] {
  const played = record.matches.filter((m) => m.status === "attended");
  const history = [...record.matches].sort((a, b) => b.date.localeCompare(a.date));
  const capped = (n: number, max: number) => Math.min(n, max);

  // Longest run of attended matches, oldest first.
  let run = 0;
  let bestRun = 0;
  for (const h of [...history].reverse()) if (h.status === "attended") bestRun = Math.max(bestRun, ++run);

  const lastUnpaid = record.unpaidDues.map((d) => d.createdAt).sort().pop() ?? null;
  const streakFrom = [record.memberSince, lastUnpaid, record.lastRemoval]
    .filter((x): x is string => !!x)
    .map((x) => new Date(x).getTime())
    .reduce((a, b) => Math.max(a, b), 0);
  const perfectStreakDays = Math.min(30, Math.max(0, Math.floor((Date.now() - streakFrom) / DAY_MS)));

  return [
    { key: "first-match", image: badge("first-match"), title: "First match", desc: "Play your first game", current: capped(played.length, 1), target: 1 },
    { key: "regular", image: badge("five-matches"), title: "Regular player", desc: "Play five games", current: capped(played.length, 5), target: 5 },
    { key: "group-starter", image: badge("group-starter"), title: "Group starter", desc: "Start your own group", current: capped(record.groupsCreated, 1), target: 1 },
    { key: "perfect-month", image: badge("perfect-month"), title: "Perfect month", desc: "Show up on time for 30 days", current: perfectStreakDays, target: 30 },
    {
      key: "team-player",
      image: badge("team-player"),
      title: "Team player",
      desc: "Join 3 different groups",
      current: capped(new Set(history.map((h) => h.groupId)).size, 3),
      target: 3,
    },
    { key: "reliable-baller", image: badge("reliable-baller"), title: "Reliable baller", desc: "Attend 10 booked matches without missing", current: capped(bestRun, 10), target: 10 },
    { key: "early-bird", image: badge("early-bird"), title: "Early bird", desc: "Book or join a morning match", current: history.some((h) => h.start < "12:00") ? 1 : 0, target: 1 },
    { key: "fair-play", image: badge("fair-play"), title: "Fair play", desc: "Receive 5 positive behaviour ratings", current: capped(record.positiveRatings, 5), target: 5 },
    { key: "top-rated", image: badge("top-rated"), title: "Top rated", desc: "Reach a 4.5+ player rating", current: capped(rating, 4.5), target: 4.5, count: rating.toFixed(1) },
    { key: "field-explorer", image: badge("field-explorer"), title: "Field explorer", desc: "Play at 3 different fields", current: capped(new Set(played.map((h) => h.fieldId)).size, 3), target: 3 },
    { key: "trusted-member", image: badge("trusted-member"), title: "Trusted member", desc: "Get accepted into 5 groups", current: capped(record.acceptedApplications, 5), target: 5 },
  ];
}
