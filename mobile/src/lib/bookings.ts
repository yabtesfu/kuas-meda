import { useCallback } from "react";

import { addDays, nowInAddis, todayInAddis } from "@/lib/format";
import { supabase } from "@/lib/supabase";
import { useLoad } from "@/lib/use-load";

type Slot = { date: string; start_time: string; end_time: string; price: number };

export type PlayerBooking = {
  id: string;
  status: string;
  payment_status: string;
  field: { id: string; name: string; sub_city: string | null } | null;
  slot: Slot | null;
};

export type DeskBooking = {
  id: string;
  status: string;
  payment_status: string;
  field_id: string;
  slot: Slot | null;
  group: { title: string } | null;
  booker: { full_name: string } | null;
};

export type DeskField = { id: string; name: string; status: string };

const bySlot = (a: { slot: Slot | null }, b: { slot: Slot | null }) =>
  `${a.slot?.date}${a.slot?.start_time}`.localeCompare(`${b.slot?.date}${b.slot?.start_time}`);

/** The player's own bookings, split into upcoming and past by Addis Ababa date. */
export function usePlayerBookings(playerId: string) {
  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from("bookings")
      .select(
        "id, status, payment_status, field:fields(id, name, sub_city), slot:field_slots(date, start_time, end_time, price)",
      )
      .eq("booked_by", playerId);
    if (error) throw error;
    const rows = ((data ?? []) as unknown as PlayerBooking[]).sort(bySlot);
    const today = todayInAddis();
    const live = (b: PlayerBooking) => b.status === "pending" || b.status === "approved";
    return {
      upcoming: rows.filter((b) => live(b) && (b.slot?.date ?? "") >= today),
      past: rows.filter((b) => !live(b) || (b.slot?.date ?? "") < today).reverse(),
    };
  }, [playerId]);
  return useLoad(load);
}

/** An operator's fields with the bookings waiting for approval, today's games, confirmed games ahead and games to mark. */
export function useOperatorDesk(operatorId: string) {
  const load = useCallback(async () => {
    const fieldsRes = await supabase.from("fields").select("id, name, status").eq("operator_id", operatorId).order("name");
    if (fieldsRes.error) throw fieldsRes.error;
    const fields = (fieldsRes.data ?? []) as DeskField[];
    if (fields.length === 0) return { fields, today: [], waiting: [], coming: [], toMark: [] };

    const { data, error } = await supabase
      .from("bookings")
      .select(
        "id, status, payment_status, field_id, slot:field_slots(date, start_time, end_time, price), group:groups(title), booker:profiles!bookings_booked_by_fkey(full_name)",
      )
      .in(
        "field_id",
        fields.map((f) => f.id),
      )
      .in("status", ["pending", "approved"])
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw error;
    const rows = ((data ?? []) as unknown as DeskBooking[]).sort(bySlot);
    const day = todayInAddis();
    const now = nowInAddis();
    const started = (b: DeskBooking) => !!b.slot && `${b.slot.date} ${b.slot.start_time.slice(0, 5)}` <= now;
    const weekAgo = addDays(day, -7);
    return {
      fields,
      waiting: rows.filter((b) => b.status === "pending" && !started(b)),
      today: rows.filter((b) => b.slot?.date === day && !(b.status === "approved" && started(b))),
      coming: rows.filter((b) => b.status === "approved" && (b.slot?.date ?? "") > day),
      // Approved games whose hour has started in the last week, waiting to be marked played or no show.
      toMark: rows.filter((b) => b.status === "approved" && started(b) && b.slot!.date >= weekAgo).reverse(),
    };
  }, [operatorId]);
  return useLoad(load);
}
