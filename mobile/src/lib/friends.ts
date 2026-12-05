import { useCallback } from "react";

import { supabase } from "@/lib/supabase";
import { useLoad } from "@/lib/use-load";

export type Friend = { id: string; full_name: string; avatar_url: string | null };

type Row = { requester: Friend | null; addressee: Friend | null };

/** The player's accepted friends, whichever side asked. */
export function useFriends(playerId: string) {
  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from("friendships")
      .select(
        "requester:profiles!friendships_requester_id_fkey(id, full_name, avatar_url), addressee:profiles!friendships_addressee_id_fkey(id, full_name, avatar_url)",
      )
      .eq("status", "accepted")
      .or(`requester_id.eq.${playerId},addressee_id.eq.${playerId}`);
    if (error) throw error;
    return ((data ?? []) as unknown as Row[])
      .map((r) => (r.requester?.id === playerId ? r.addressee : r.requester))
      .filter((f): f is Friend => !!f);
  }, [playerId]);
  return useLoad(load);
}
