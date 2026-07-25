import "server-only";

import { createClient } from "@/lib/supabase/server";
import type {
  BookingWithRelations,
  Field,
  GroupWithRelations,
  Profile,
} from "@/types/database";

export interface AdminData {
  profiles: Profile[];
  fields: Field[];
  groups: GroupWithRelations[];
  bookings: BookingWithRelations[];
  stats: {
    users: number;
    players: number;
    operators: number;
    fields: number;
    groups: number;
    openGroups: number;
    bookings: number;
    pendingReports: number;
  };
}

/**
 * Platform-wide data for the admin dashboard. Every table's admin policy grants
 * full read access via is_admin(), so these queries return everything.
 */
export async function getAdminData(): Promise<AdminData> {
  const empty: AdminData = {
    profiles: [],
    fields: [],
    groups: [],
    bookings: [],
    stats: {
      users: 0,
      players: 0,
      operators: 0,
      fields: 0,
      groups: 0,
      openGroups: 0,
      bookings: 0,
      pendingReports: 0,
    },
  };

  const supabase = await createClient();
  if (!supabase) return empty;

  const [profilesRes, fieldsRes, groupsRes, bookingsRes, reportsRes] =
    await Promise.all([
      supabase.from("profiles").select("*").order("created_at", { ascending: false }),
      supabase.from("fields").select("*").order("created_at", { ascending: false }),
      supabase
        .from("groups")
        .select("*, field:fields(*)")
        .order("created_at", { ascending: false }),
      supabase
        .from("bookings")
        .select("*, field:fields(*), slot:field_slots(*), group:groups(*)")
        .order("created_at", { ascending: false }),
      supabase.from("reports").select("status"),
    ]);

  const profiles = (profilesRes.data as Profile[] | null) ?? [];
  const fields = (fieldsRes.data as Field[] | null) ?? [];
  const groups = (groupsRes.data as GroupWithRelations[] | null) ?? [];
  const bookings = (bookingsRes.data as BookingWithRelations[] | null) ?? [];
  const reports = (reportsRes.data as { status: string }[] | null) ?? [];

  return {
    profiles,
    fields,
    groups,
    bookings,
    stats: {
      users: profiles.length,
      players: profiles.filter((p) => p.role === "player").length,
      operators: profiles.filter((p) => p.role === "field_operator").length,
      fields: fields.length,
      groups: groups.length,
      openGroups: groups.filter((g) => g.status === "open").length,
      bookings: bookings.length,
      pendingReports: reports.filter((r) => r.status === "pending").length,
    },
  };
}
