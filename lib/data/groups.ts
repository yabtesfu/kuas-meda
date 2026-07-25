import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { GroupWithRelations } from "@/types/database";

/**
 * Open groups playing on a given field, with field + slot embedded (enough for
 * GroupCard).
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

/** All open groups for the browse page, field + slot embedded for the cards. */
export async function getOpenGroups(): Promise<GroupWithRelations[]> {
  const supabase = await createClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from("groups")
    .select("*, field:fields(*), slot:field_slots(*)")
    .eq("status", "open")
    .order("created_at", { ascending: false });

  return (data as GroupWithRelations[] | null) ?? [];
}

/**
 * Full group detail: field, slot, organizer, members (+player), and
 * applications (+player). Applications only come back for the organizer/admin
 * per RLS; other viewers just see their own application, if any.
 */
export async function getGroupDetail(
  id: string,
): Promise<GroupWithRelations | null> {
  const supabase = await createClient();
  if (!supabase) return null;

  const { data } = await supabase
    .from("groups")
    .select(
      `*,
       field:fields(*),
       slot:field_slots(*),
       organizer:profiles!groups_created_by_fkey(*),
       members:group_members(*, player:profiles(*)),
       applications:group_applications(*, player:profiles(*))`,
    )
    .eq("id", id)
    .maybeSingle();

  return (data as GroupWithRelations | null) ?? null;
}
