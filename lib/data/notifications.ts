import { createClient } from "@/lib/supabase/server";
import type { Notification, Profile, SupportRequest } from "@/types/database";

/**
 * What lands in a console bell.
 *
 * Admin: the three places work arrives from, the public support form, the
 * operator roster, and disputes filed by players or operators.
 *
 * Field operator: booking requests on their pitches, new groups forming on
 * them, and the admin's rulings on what they escalated.
 */
export type AdminNotificationKind =
  | "support"
  | "operator"
  | "dispute"
  | "booking"
  | "group"
  | "ruling";

export interface AdminNotification {
  id: string;
  kind: AdminNotificationKind;
  /** Short headline, translated in the bell. */
  title: string;
  titleAm: string;
  /** User-supplied detail (names, reasons). Never translated: it is data. */
  body: string;
  /** Where to go. `mailto:` for support, so the admin can just reply. */
  href: string;
  createdAt: string;
}

/** The same shape, named for the surface it is read on. */
export type ConsoleNotification = AdminNotification;

/**
 * Everything currently waiting on an admin, newest first.
 *
 * Deliberately reads only OPEN work: resolved disputes, approved operators
 * and closed support threads drop out of the feed on their own, so the bell
 * empties as the queue is worked rather than growing forever.
 */
export async function getAdminNotifications(
  limit = 20,
): Promise<AdminNotification[]> {
  const supabase = await createClient();
  if (!supabase) return [];

  const [supportRes, operatorsRes, reportsRes] = await Promise.all([
    supabase
      .from("support_requests")
      .select("*")
      .eq("status", "new")
      .order("created_at", { ascending: false })
      .limit(limit),
    supabase
      .from("profiles")
      .select("id, full_name, operator_sub_city, created_at")
      .eq("role", "field_operator")
      .eq("operator_status", "pending")
      .order("created_at", { ascending: false })
      .limit(limit),
    supabase
      .from("reports")
      .select(
        "id, reason, created_at, target_type, reporter:profiles!reports_reported_by_fkey(full_name, role)",
      )
      .eq("status", "pending")
      .order("created_at", { ascending: false })
      .limit(limit),
  ]);

  const items: AdminNotification[] = [];

  for (const r of (supportRes.data as SupportRequest[] | null) ?? []) {
    items.push({
      id: `support-${r.id}`,
      kind: "support",
      title: "New support request",
      titleAm: "አዲስ የድጋፍ ጥያቄ",
      body: `${r.full_name} · ${r.message}`,
      // No triage screen yet, so the useful action is replying directly.
      href: `mailto:${r.email}?subject=${encodeURIComponent(`Kuas Meda support ${r.reference}`)}`,
      createdAt: r.created_at,
    });
  }

  type PendingOperator = Pick<
    Profile,
    "id" | "full_name" | "operator_sub_city" | "created_at"
  >;
  for (const o of (operatorsRes.data as PendingOperator[] | null) ?? []) {
    items.push({
      id: `operator-${o.id}`,
      kind: "operator",
      title: "Field operator waiting for approval",
      titleAm: "የሜዳ አንቀሳቃሽ ማጽደቅ በመጠበቅ ላይ",
      body: o.operator_sub_city
        ? `${o.full_name} · ${o.operator_sub_city}`
        : o.full_name,
      href: `/dashboard/admin/operators/${o.id}`,
      createdAt: o.created_at,
    });
  }

  // PostgREST types an embedded one-to-one as an array; it is a single row.
  type Reporter = { full_name: string; role: string };
  type ReportRow = {
    id: string;
    reason: string;
    created_at: string;
    target_type: string;
    reporter: Reporter | Reporter[] | null;
  };
  for (const r of (reportsRes.data as ReportRow[] | null) ?? []) {
    const reporter = Array.isArray(r.reporter) ? r.reporter[0] : r.reporter;
    // "Reach the admin" files an operator's escalation into this same table.
    // It is still a message FROM an operator, so it reads as one rather than
    // as a dispute about somebody.
    const fromOperator = reporter?.role === "field_operator";
    items.push({
      id: `dispute-${r.id}`,
      kind: fromOperator ? "operator" : "dispute",
      title: fromOperator
        ? "Field operator escalated an issue"
        : r.target_type === "operator"
          ? "Dispute about a field operator"
          : "Dispute about a player",
      titleAm: fromOperator
        ? "የሜዳ አንቀሳቃሽ ጉዳይ አቅርቧል"
        : r.target_type === "operator"
          ? "ስለ ሜዳ አንቀሳቃሽ አለመግባባት"
          : "ስለ ተጫዋች አለመግባባት",
      body: reporter ? `${reporter.full_name} · ${r.reason}` : r.reason,
      href: "/dashboard/admin/reports",
      createdAt: r.created_at,
    });
  }

  return items
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit);
}

/**
 * A player's bell: the newest rows the database wrote for them, with who did
 * it. `needsMigration` says the table is not on this server yet.
 */
export async function getPlayerNotifications(limit = 30): Promise<{ rows: Notification[]; needsMigration: boolean }> {
  const supabase = await createClient();
  if (!supabase) return { rows: [], needsMigration: false };
  const { data, error } = await supabase
    .from("notifications")
    .select("*, actor:profiles!notifications_actor_id_fkey(id, full_name, username, avatar_url)")
    .order("created_at", { ascending: false })
    .limit(limit);
  const rows = (data as Notification[] | null) ?? [];

  // ref_id is a group for application and removal rows, an invite for
  // group_invite, a match for match rows; each resolves to its group.
  const ids = (kinds: Notification["kind"][]) =>
    [...new Set(rows.filter((r) => kinds.includes(r.kind) && r.ref_id).map((r) => r.ref_id as string))];
  const groupIds = ids(["application_accepted", "application_declined", "application_withdrawn", "member_removed"]);
  const inviteIds = ids(["group_invite"]);
  const matchIds = ids(["match_booked", "callup_reminder"]);
  type Ref = { id: string; group: { id: string; title: string } | null };
  const [groupsRes, invitesRes, matchesRes] = await Promise.all([
    groupIds.length ? supabase.from("groups").select("id, title").in("id", groupIds) : Promise.resolve({ data: [] }),
    inviteIds.length ? supabase.from("group_invites").select("id, group:groups(id, title)").in("id", inviteIds) : Promise.resolve({ data: [] }),
    matchIds.length ? supabase.from("group_matches").select("id, group:groups(id, title)").in("id", matchIds) : Promise.resolve({ data: [] }),
  ]);
  const byRef = new Map<string, { id: string; title: string }>();
  for (const g of (groupsRes.data as { id: string; title: string }[] | null) ?? []) byRef.set(g.id, g);
  for (const r of [...((invitesRes.data as Ref[] | null) ?? []), ...((matchesRes.data as Ref[] | null) ?? [])]) {
    if (r.group) byRef.set(r.id, r.group);
  }

  return {
    rows: rows.map((r) => (r.ref_id && byRef.has(r.ref_id) ? { ...r, group: byRef.get(r.ref_id) } : r)),
    needsMigration: error?.code === "PGRST205" || error?.code === "42P01",
  };
}
