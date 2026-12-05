import { createClient } from "@/lib/supabase/server";

export interface PlayerEvent {
  id: string;
  player_id: string;
  title: string;
  /** yyyy-mm-dd, Addis time. */
  date: string;
  start_time: string;
  end_time: string;
  note: string;
  created_at: string;
}

/** The player's own events between two dates; `needsMigration` until migration-player-events.sql runs. */
export async function getPlayerEvents(from: string, to: string): Promise<{ events: PlayerEvent[]; needsMigration: boolean }> {
  const supabase = await createClient();
  if (!supabase) return { events: [], needsMigration: false };
  const { data, error } = await supabase
    .from("player_events")
    .select("*")
    .gte("date", from)
    .lte("date", to)
    .order("date")
    .order("start_time");
  return {
    events: (data as PlayerEvent[] | null) ?? [],
    needsMigration: error?.code === "PGRST205" || error?.code === "42P01",
  };
}
