import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { BookingWithRelations, Field } from "@/types/database";

/**
 * Bookings connected to an operator's own fields, with field/slot/group
 * embedded. RLS also limits bookings to the operator's fields, but we scope by
 * the operator's field ids so the operator's own bookings as a player (made on
 * other people's fields) don't leak into this list.
 */
export async function getBookingsForOperator(
  operatorId: string,
): Promise<BookingWithRelations[]> {
  const supabase = await createClient();
  if (!supabase) return [];

  const { data: fieldRows } = await supabase
    .from("fields")
    .select("id")
    .eq("operator_id", operatorId);

  const ids = ((fieldRows as Pick<Field, "id">[] | null) ?? []).map((f) => f.id);
  if (ids.length === 0) return [];

  const { data } = await supabase
    .from("bookings")
    .select("*, field:fields(*), slot:field_slots(*), group:groups(*)")
    .in("field_id", ids)
    .order("created_at", { ascending: false });

  return (data as BookingWithRelations[] | null) ?? [];
}

/** Bookings the player made themselves (the slots they booked as captain). */
export async function getBookingsForPlayer(
  playerId: string,
): Promise<BookingWithRelations[]> {
  const supabase = await createClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from("bookings")
    .select("*, field:fields(*), slot:field_slots(*), group:groups(*)")
    .eq("booked_by", playerId)
    .order("created_at", { ascending: false });

  return (data as BookingWithRelations[] | null) ?? [];
}
