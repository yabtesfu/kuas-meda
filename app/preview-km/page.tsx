// Temporary: renders the player console with sample rows so the chrome can be
// screenshotted without a Supabase session. Deleted before hand off.

import PlayerDashboard from "@/app/dashboard/player/player-client";
import MatchesClient from "@/app/dashboard/player/matches/matches-client";
import PaymentsClient from "@/app/dashboard/player/payments/payments-client";
import { ApplicationsList } from "@/app/applications/applications-client";
import { PlayerProfile } from "@/app/profile/player-profile";
import { EMPTY_PLAYER_STATS, type MatchRow, type PlayerStats } from "@/lib/data/player";
import type { Profile } from "@/types/database";

const profile: Profile = {
  id: "p1",
  full_name: "Genbaramua Miste",
  phone_number: "+251911000000",
  username: "genba",
  role: "player",
  skill_level: "intermediate",
  rating: 4.6,
  rating_count: 12,
  reliability_score: 92,
  avatar_url: null,
  cover_url: null,
  bio: "Wing back, plays Tuesdays and Saturdays.",
  account_status: "active",
  ban_reason: null,
  banned_at: null,
  banned_by: null,
  operator_status: "none",
  operator_sub_city: null,
  created_at: "2025-11-02T10:00:00Z",
} as Profile;

const match = (i: number, status: MatchRow["status"]): MatchRow => ({
  id: `g${i}`,
  title: ["Tuesday Night 5s", "Bole Saturday", "Kazanchis Kickabout", "CMC Evening"][i % 4],
  fieldId: `f${i}`,
  fieldName: ["Bole Arena", "Kazanchis Turf", "CMC Park", "Sarbet Pitch"][i % 4],
  subCity: ["Bole", "Kirkos", "Yeka", "Nifas Silk"][i % 4],
  date: `2026-09-${String(2 + i).padStart(2, "0")}`,
  start: "18:00",
  end: "19:30",
  price: 250 + i * 25,
  status,
});

const stats: PlayerStats = {
  ...EMPTY_PLAYER_STATS,
  matchesPlayed: 14,
  upcoming: [match(1, "upcoming"), match(2, "upcoming")],
  history: [match(1, "upcoming"), match(3, "attended"), match(4, "attended"), match(5, "removed")],
  groupsJoined: 3,
  fieldsVisited: 5,
  attendancePct: 88,
  totalSpent: 4200,
  duesOwed: 600,
  unpaidCount: 1,
  seasonMatches: [1, 2, 1, 0, 2, 1, 1, 2, 1, 0, 1, 1],
  seasonSpend: [250, 500, 250, 0, 500, 250, 250, 500, 250, 0, 250, 300],
  paymentsPct: 75,
  groupsCreated: 1,
  perfectStreakDays: 12,
  location: "Bole",
  notifCount: 2,
};

export default async function PreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ p?: string; theme?: string }>;
}) {
  const { p = "home", theme = "light" } = await searchParams;
  const themeScript = `document.documentElement.classList.toggle('dark', ${theme === "dark"});`;
  const Theme = <script dangerouslySetInnerHTML={{ __html: themeScript }} />;
  if (p === "matches") return <>{Theme}<MatchesClient profile={profile} stats={stats} /></>;
  if (p === "payments")
    return (
      <>{Theme}<PaymentsClient
        profile={profile}
        stats={stats}
        dues={[
          { id: "d1", group_id: "g1", player_id: "p1", period_month: "2026-08-01", amount: 600, status: "unpaid", note: null, created_at: "", updated_at: "", group: { title: "Tuesday Night 5s" }, field: { name: "Bole Arena" } } as never,
          { id: "d2", group_id: "g1", player_id: "p1", period_month: "2026-07-01", amount: 600, status: "paid", note: null, created_at: "", updated_at: "", group: { title: "Tuesday Night 5s" }, field: { name: "Bole Arena" } } as never,
        ]}
      /></>
    );
  if (p === "applications")
    return (
      <>{Theme}<ApplicationsList
        profile={profile}
        stats={stats}
        applications={[
          { id: "a1", group_id: "g2", player_id: "p1", status: "pending", message: "Can play any position.", created_at: "2026-08-20T10:00:00Z", group: { title: "Bole Saturday", field: { name: "Bole Arena", sub_city: "Bole" }, slot: { date: "2026-09-05", start_time: "18:00", end_time: "19:30" } } } as never,
          { id: "a2", group_id: "g3", player_id: "p1", status: "accepted", message: null, created_at: "2026-08-10T10:00:00Z", group: { title: "Kazanchis Kickabout", field: { name: "Kazanchis Turf", sub_city: "Kirkos" }, slot: { date: "2026-09-03", start_time: "19:00", end_time: "20:30" } } } as never,
        ]}
      /></>
    );
  if (p === "profile") return <>{Theme}<PlayerProfile profile={profile} stories={[]} archive={[]} stats={stats} /></>;
  return (
    <>{Theme}<PlayerDashboard
      profile={profile}
      stats={stats}
      featured={{ id: "g9", title: "CMC Evening", fieldName: "CMC Park", subCity: "Yeka", players: 8, maxPlayers: 10, date: "2026-09-04", start: "18:00", end: "19:30", price: 300 }}
      stories={[]}
    /></>
  );
}
