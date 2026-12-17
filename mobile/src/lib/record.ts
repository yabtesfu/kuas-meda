import { useCallback } from "react";

import { supabase } from "@/lib/supabase";
import { useLoad } from "@/lib/use-load";

export type MatchLine = {
  id: string;
  groupId: string;
  title: string;
  fieldId: string;
  fieldName: string;
  date: string;
  start: string;
  end: string;
  status: "attended" | "upcoming";
};

export type BookingLine = {
  id: string;
  status: string;
  paymentStatus: string;
  fieldId: string;
  fieldName: string;
  date: string;
  start: string;
  end: string;
  price: number;
};

export type DueLine = { id: string; groupId: string; groupTitle: string; period: string; amount: number; createdAt: string };

export type EventLine = { id: string; title: string; date: string; start: string; end: string };

export type PlayerRecord = {
  memberSince: string;
  matches: MatchLine[];
  bookings: BookingLine[];
  unpaidDues: DueLine[];
  events: EventLine[];
  activeGroups: number;
  groupsCreated: number;
  acceptedApplications: number;
  positiveRatings: number;
  lastRemoval: string | null;
};

type MatchRow = {
  id: string;
  status: string;
  group_id: string;
  slot: { date: string; start_time: string; end_time: string } | null;
  group: { title: string; status: string; field: { id: string; name: string } | null } | null;
  responses: { player_id: string; response: string }[] | null;
};

// The same reads as getPlayerStats on the website (lib/data/player.ts), through
// the player's own session, so RLS keeps them to what the website shows them.
export function usePlayerRecord(playerId: string) {
  const load = useCallback(async (): Promise<PlayerRecord> => {
    const [profileRes, membersRes, matchesRes, bookingsRes, duesRes, ratingsRes, createdRes, acceptedRes, eventsRes] = await Promise.all([
      supabase.from("profiles").select("created_at").eq("id", playerId).maybeSingle(),
      supabase.from("group_members").select("status, removed_at, group_id").eq("player_id", playerId),
      supabase
        .from("group_matches")
        .select(
          "id, status, group_id, slot:field_slots(date, start_time, end_time), group:groups(title, status, field:fields(id, name)), responses:match_responses(player_id, response)",
        )
        .in("status", ["scheduled", "played"]),
      supabase
        .from("bookings")
        .select("id, status, payment_status, field:fields(id, name), slot:field_slots(date, start_time, end_time, price)")
        .eq("booked_by", playerId),
      supabase.from("group_dues").select("id, group_id, amount, status, period_month, created_at, group:groups(title)").eq("player_id", playerId),
      supabase.from("ratings").select("behavior_score").eq("rated_player_id", playerId),
      supabase.from("groups").select("id", { count: "exact", head: true }).eq("created_by", playerId),
      supabase.from("group_applications").select("id", { count: "exact", head: true }).eq("player_id", playerId).eq("status", "accepted"),
      supabase.from("player_events").select("id, title, date, start_time, end_time").eq("player_id", playerId),
    ]);
    if (bookingsRes.error) throw bookingsRes.error;

    const members = (membersRes.data ?? []) as { status: string; removed_at: string | null; group_id: string }[];
    const active = new Set(members.filter((m) => m.status === "active").map((m) => m.group_id));

    // A played match counts when the player answered In; a scheduled one while they are in its group.
    const matches: MatchLine[] = [];
    for (const m of (matchesRes.data ?? []) as unknown as MatchRow[]) {
      if (!m.slot || !m.group?.field) continue;
      const answeredIn = m.responses?.some((r) => r.player_id === playerId && r.response === "in");
      const status =
        m.status === "played" && answeredIn
          ? "attended"
          : m.status === "scheduled" && active.has(m.group_id) && m.group.status !== "deleted"
            ? "upcoming"
            : null;
      if (!status) continue;
      matches.push({
        id: m.id,
        groupId: m.group_id,
        title: m.group.title,
        fieldId: m.group.field.id,
        fieldName: m.group.field.name,
        date: m.slot.date,
        start: m.slot.start_time.slice(0, 5),
        end: m.slot.end_time.slice(0, 5),
        status,
      });
    }

    type BookingRow = {
      id: string;
      status: string;
      payment_status: string;
      field: { id: string; name: string } | null;
      slot: { date: string; start_time: string; end_time: string; price: number } | null;
    };
    const bookings = ((bookingsRes.data ?? []) as unknown as BookingRow[])
      .filter((b) => b.slot && b.field)
      .map((b) => ({
        id: b.id,
        status: b.status,
        paymentStatus: b.payment_status,
        fieldId: b.field!.id,
        fieldName: b.field!.name,
        date: b.slot!.date,
        start: b.slot!.start_time.slice(0, 5),
        end: b.slot!.end_time.slice(0, 5),
        price: Number(b.slot!.price),
      }));

    type DueRow = { id: string; group_id: string; amount: number; status: string; period_month: string; created_at: string; group: { title: string } | null };
    const unpaidDues = ((duesRes.data ?? []) as unknown as DueRow[])
      .filter((d) => d.status === "unpaid")
      .map((d) => ({ id: d.id, groupId: d.group_id, groupTitle: d.group?.title ?? "Your group", period: d.period_month.slice(0, 10), amount: Number(d.amount), createdAt: d.created_at }))
      .sort((a, b) => a.period.localeCompare(b.period));

    type EventRow = { id: string; title: string; date: string; start_time: string; end_time: string };
    const events = ((eventsRes.data ?? []) as EventRow[]).map((e) => ({
      id: e.id,
      title: e.title,
      date: e.date,
      start: e.start_time.slice(0, 5),
      end: e.end_time.slice(0, 5),
    }));

    return {
      memberSince: (profileRes.data as { created_at: string } | null)?.created_at ?? new Date().toISOString(),
      matches,
      bookings,
      unpaidDues,
      events,
      activeGroups: active.size,
      groupsCreated: createdRes.count ?? 0,
      acceptedApplications: acceptedRes.count ?? 0,
      positiveRatings: ((ratingsRes.data ?? []) as { behavior_score: number | null }[]).filter((r) => (r.behavior_score ?? 0) >= 4).length,
      lastRemoval:
        members
          .filter((m) => m.status === "removed" && m.removed_at)
          .map((m) => m.removed_at as string)
          .sort()
          .pop() ?? null,
    };
  }, [playerId]);
  return useLoad(load);
}

/** Hours between "hh:mm" times; an end of 00:00 is midnight. */
export function hoursBetween(start: string, end: string) {
  const mins = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3, 5);
  const span = (end === "00:00" ? 24 * 60 : mins(end)) - mins(start);
  return Math.max(0, span) / 60;
}
