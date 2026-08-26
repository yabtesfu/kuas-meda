import "server-only";

import { createClient } from "@/lib/supabase/server";
import { monthKey } from "@/lib/utils";
import type {
  Field,
  FieldSlot,
  Group,
  GroupDue,
  GroupMember,
  Profile,
  ReportWithRelations,
} from "@/types/database";

/**
 * Data for the field operator's workspace.
 *
 * Everything here is scoped to the fields the operator has been ASSIGNED. An
 * operator has no browse surface at all: if a field isn't theirs, no query in
 * this file can reach it (and RLS refuses it too).
 */

export type OperatorField = Field & { slots: FieldSlot[] };

/** The fields assigned to this operator, with their slots. */
export async function getOperatorFields(
  operatorId: string,
): Promise<OperatorField[]> {
  const supabase = await createClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from("fields")
    .select("*, slots:field_slots(*)")
    .eq("operator_id", operatorId)
    .order("name", { ascending: true });

  return ((data as (Field & { slots: FieldSlot[] | null })[] | null) ?? []).map(
    (f) => ({
      ...f,
      slots: (f.slots ?? []).sort(
        (a, b) =>
          a.date.localeCompare(b.date) || a.start_time.localeCompare(b.start_time),
      ),
    }),
  );
}

export interface RosterEntry {
  member: GroupMember;
  player: Profile | null;
  /** This player's dues row for the selected month, if one exists yet. */
  due: GroupDue | null;
}

export interface OperatorGroup {
  group: Group;
  field: Field;
  roster: RosterEntry[];
  /** How many active members have not paid for the selected month. */
  unpaidCount: number;
  paidCount: number;
}

/**
 * Groups playing on this operator's fields, each with its squad and this
 * month's dues ledger.
 *
 * This is the screen that answers "the group paid as a whole, but did THIS
 * player pay?": the operator marks each member individually.
 */
export async function getOperatorGroups(
  operatorId: string,
  period: string = monthKey(),
): Promise<{ groups: OperatorGroup[]; fields: Field[] }> {
  const supabase = await createClient();
  if (!supabase) return { groups: [], fields: [] };

  const { data: fieldRows } = await supabase
    .from("fields")
    .select("*")
    .eq("operator_id", operatorId);

  const fields = (fieldRows as Field[] | null) ?? [];
  if (fields.length === 0) return { groups: [], fields: [] };

  const fieldIds = fields.map((f) => f.id);

  const { data: groupRows } = await supabase
    .from("groups")
    // group_members has TWO foreign keys to profiles (player_id and
    // removed_by), so the embed must name the one we mean.
    .select("*, members:group_members(*, player:profiles!group_members_player_id_fkey(*))")
    .in("field_id", fieldIds)
    .order("created_at", { ascending: false });

  const groups =
    (groupRows as
      | (Group & { members: (GroupMember & { player: Profile | null })[] | null })[]
      | null) ?? [];

  if (groups.length === 0) return { groups: [], fields };

  const { data: dueRows } = await supabase
    .from("group_dues")
    .select("*")
    .in(
      "group_id",
      groups.map((g) => g.id),
    )
    .eq("period_month", period);

  const dues = (dueRows as GroupDue[] | null) ?? [];
  const dueFor = new Map(dues.map((d) => [`${d.group_id}:${d.player_id}`, d]));

  const byId = new Map(fields.map((f) => [f.id, f]));

  return {
    fields,
    groups: groups.map((g) => {
      const roster: RosterEntry[] = (g.members ?? [])
        .map((m) => ({
          member: m,
          player: m.player ?? null,
          due: dueFor.get(`${g.id}:${m.player_id}`) ?? null,
        }))
        // Captain first, then removed players last.
        .sort((a, b) => {
          if (a.member.status !== b.member.status) {
            return a.member.status === "active" ? -1 : 1;
          }
          if (a.member.role_in_group !== b.member.role_in_group) {
            return a.member.role_in_group === "captain" ? -1 : 1;
          }
          return (a.player?.full_name ?? "").localeCompare(b.player?.full_name ?? "");
        });

      const active = roster.filter((r) => r.member.status === "active");

      return {
        group: g,
        field: byId.get(g.field_id)!,
        roster,
        paidCount: active.filter((r) => r.due?.status === "paid").length,
        unpaidCount: active.filter((r) => r.due?.status !== "paid" && r.due?.status !== "waived")
          .length,
      };
    }),
  };
}

/** Disputes this operator has escalated to an admin. */
export async function getOperatorReports(
  operatorId: string,
): Promise<ReportWithRelations[]> {
  const supabase = await createClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from("reports")
    .select(
      `*,
       reported_player:profiles!reports_reported_player_id_fkey(*),
       group:groups(*),
       field:fields(*)`,
    )
    .eq("reported_by", operatorId)
    .order("created_at", { ascending: false });

  return (data as ReportWithRelations[] | null) ?? [];
}

/** Players on this operator's fields: the pool they can report to an admin. */
export async function getPlayersOnOperatorFields(
  operatorId: string,
): Promise<{ player: Profile; groupId: string; groupTitle: string }[]> {
  const { groups } = await getOperatorGroups(operatorId);

  const seen = new Set<string>();
  const out: { player: Profile; groupId: string; groupTitle: string }[] = [];

  for (const g of groups) {
    for (const entry of g.roster) {
      if (!entry.player) continue;
      const key = `${g.group.id}:${entry.player.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({
        player: entry.player,
        groupId: g.group.id,
        groupTitle: g.group.title,
      });
    }
  }

  return out.sort((a, b) => a.player.full_name.localeCompare(b.player.full_name));
}

/**
 * The two counts the console shell shows as amber pills on its nav icons:
 * booking requests waiting for the operator, and escalations still waiting
 * on an admin. Two cheap head only queries, run on every operator screen.
 */
export async function getOperatorBadges(
  operatorId: string,
): Promise<{ pendingBookings: number; openEscalations: number }> {
  const supabase = await createClient();
  if (!supabase) return { pendingBookings: 0, openEscalations: 0 };

  const { data: fieldRows } = await supabase
    .from("fields")
    .select("id")
    .eq("operator_id", operatorId);
  const ids = ((fieldRows as Pick<Field, "id">[] | null) ?? []).map((f) => f.id);

  const [bookingsRes, reportsRes] = await Promise.all([
    ids.length > 0
      ? supabase
          .from("bookings")
          .select("id", { count: "exact", head: true })
          .in("field_id", ids)
          .eq("status", "pending")
      : Promise.resolve({ count: 0 }),
    supabase
      .from("reports")
      .select("id", { count: "exact", head: true })
      .eq("reported_by", operatorId)
      .eq("status", "pending"),
  ]);

  return {
    pendingBookings: bookingsRes.count ?? 0,
    openEscalations: reportsRes.count ?? 0,
  };
}
