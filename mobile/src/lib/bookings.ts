import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

import { todayInAddis } from "@/lib/format";
import { supabase } from "@/lib/supabase";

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

/** Loads each time the screen comes into view, and again on pull to refresh. */
function useLoad<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const run = useCallback(async () => {
    try {
      setData(await load());
      setError(null);
    } catch {
      setError("Could not load. Pull down to try again.");
    }
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      run();
    }, [run]),
  );

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await run();
    setRefreshing(false);
  }, [run]);

  return { data, error, refreshing, refresh };
}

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

/** An operator's fields, today's bookings on them and the bookings waiting for approval. */
export function useOperatorDesk(operatorId: string) {
  const load = useCallback(async () => {
    const fieldsRes = await supabase.from("fields").select("id, name, status").eq("operator_id", operatorId).order("name");
    if (fieldsRes.error) throw fieldsRes.error;
    const fields = (fieldsRes.data ?? []) as DeskField[];
    if (fields.length === 0) return { fields, today: [], waiting: [] };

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
    return {
      fields,
      today: rows.filter((b) => b.slot?.date === day),
      waiting: rows.filter((b) => b.status === "pending" && (b.slot?.date ?? "") >= day),
    };
  }, [operatorId]);
  return useLoad(load);
}
