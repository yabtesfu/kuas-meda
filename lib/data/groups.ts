import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { GroupWithRelations } from "@/types/database";

/**
 * Open groups playing on a given field, with field + slot embedded (enough for
 * GroupCard). Extended with member/organizer/application reads in Phase 9.
 */
export async function getOpenGroupsForField(
  fieldId: string,
): Promise<GroupWithRelations[]> {
  const supabase = await createClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from("groups")
    .select("*, field:fields(*), slot:field_slots(*)")
    .eq("field_id", fieldId)
    .eq("status", "open")
    .order("created_at", { ascending: false });

  return (data as GroupWithRelations[] | null) ?? [];
}
