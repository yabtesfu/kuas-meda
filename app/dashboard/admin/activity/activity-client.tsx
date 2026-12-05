"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ChevronDown, History, Minus, Pencil, Plus, X } from "lucide-react";
import { DashboardShell } from "@/components/dashboard-shell";
import { SelectMenu } from "@/components/ui/select-menu";
import { adminNav } from "@/lib/nav";
import { useT } from "@/lib/i18n";
import { cn, formatClock, formatDateTime, formatDayHeading, todayKey } from "@/lib/utils";
import type { AuditEntry, AuditPage } from "@/lib/data/admin";

type T = ReturnType<typeof useT>;

function tableLabel(t: T, table: string) {
  switch (table) {
    case "profiles": return t("Account");
    case "fields": return t("Field");
    case "field_images": return t("Field photo");
    case "field_slots": return t("Time slot");
    case "groups": return t("Group");
    case "group_members": return t("Group member");
    case "group_applications": return t("Application");
    case "bookings": return t("Booking");
    case "group_dues": return t("Dues");
    case "ratings": return t("Player rating");
    case "field_ratings": return t("Field rating");
    case "operator_ratings": return t("Operator rating");
    case "reports": return t("Dispute");
    case "stories": return t("Story");
    case "support_requests": return t("Support request");
    case "friendships": return t("Friendship");
    case "payments": return t("Payment");
    case "payment_attempts": return t("Payment attempt");
    case "payment_receipts": return t("Receipt");
    default: return table;
  }
}

const TABLES = [
  "profiles", "fields", "field_images", "field_slots", "groups", "group_members",
  "group_applications", "bookings", "group_dues", "ratings", "field_ratings",
  "operator_ratings", "reports", "stories", "support_requests", "friendships",
];

function roleLabel(t: T, role: string | null) {
  if (role === "admin") return t("Admin");
  if (role === "field_operator") return t("Field operator");
  if (role === "player") return t("Player");
  return null;
}

function formatValue(t: T, value: unknown) {
  if (value === null || value === undefined || value === "") return t("empty");
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value)) {
    return formatDateTime(value);
  }
  const text = typeof value === "object" ? JSON.stringify(value) : String(value);
  return text.length > 90 ? `${text.slice(0, 90)}…` : text;
}

function columnLabel(key: string) {
  return key.replace(/_/g, " ");
}

function href(params: { table?: string; actor?: string; before?: number | null }) {
  const q = new URLSearchParams();
  if (params.table) q.set("table", params.table);
  if (params.actor) q.set("actor", params.actor);
  if (params.before) q.set("before", String(params.before));
  const s = q.toString();
  return `/dashboard/admin/activity${s ? `?${s}` : ""}`;
}

export default function AdminActivityClient({
  page,
  table,
  actor,
  today,
}: {
  page: AuditPage;
  table: string;
  actor: string;
  today: string;
}) {
  const t = useT();
  const router = useRouter();
  const actorName = actor
    ? (page.entries.find((e) => e.actor_id === actor)?.actor_name ?? t("this person"))
    : null;

  const days: { key: string; entries: AuditEntry[] }[] = [];
  for (const entry of page.entries) {
    const key = todayKey(new Date(entry.at));
    const day = days[days.length - 1];
    if (day?.key === key) day.entries.push(entry);
    else days.push({ key, entries: [entry] });
  }

  return (
    <DashboardShell
      title={t("Activity log")}
      editorial
      description={t(
        "Every change to the platform's records: who made it, when, and what changed.",
      )}
      nav={adminNav}
      allow={["admin"]}
    >
      {page.needsMigration ? (
        <div className="pay-empty">
          <History aria-hidden />
          <p>{t("The activity log isn't set up yet")}</p>
          <span>
            {t(
              "Run supabase/migration-audit-log.sql in the Supabase SQL editor, and changes start landing here.",
            )}
          </span>
        </div>
      ) : (
        <div className="al">
          <div className="al-bar">
            <div className="al-bar__type">
              <SelectMenu
                aria-label={t("Record type")}
                value={table}
                onChange={(v) => router.push(href({ table: v, actor }))}
                menuMinWidth={220}
                options={[
                  { value: "", label: t("All records") },
                  ...TABLES.map((name) => ({ value: name, label: tableLabel(t, name) })),
                ]}
              />
            </div>
            {actorName && (
              <Link href={href({ table })} className="al-pill">
                {t(`Changes by ${actorName}`)}
                <X aria-hidden />
                <span className="sr-only">{t("Clear")}</span>
              </Link>
            )}
            <span className="al-bar__legend" aria-hidden>
              <i className="is-insert" />{t("Created")}
              <i className="is-update" />{t("Changed")}
              <i className="is-delete" />{t("Deleted")}
            </span>
          </div>

          {days.length > 0 ? (
            days.map((day) => (
              <section key={day.key} className="al-day" aria-label={formatDayHeading(day.key, today)}>
                <div className="al-day__head">
                  <h2>{t(formatDayHeading(day.key, today))}</h2>
                  <span>{t(day.entries.length === 1 ? "1 change" : `${day.entries.length} changes`)}</span>
                </div>
                <ol className="al-feed">
                  {day.entries.map((entry) => (
                    <EntryRow key={entry.id} entry={entry} table={table} />
                  ))}
                </ol>
              </section>
            ))
          ) : (
            <div className="pay-empty">
              <History aria-hidden />
              <p>{t("Nothing recorded here yet")}</p>
              <span>{t("Changes are recorded from the moment the log was set up.")}</span>
            </div>
          )}

          {page.next && (
            <Link href={href({ table, actor, before: page.next })} className="al-pill al-more">
              {t("Older changes")}
              <ChevronDown aria-hidden />
            </Link>
          )}
        </div>
      )}
    </DashboardShell>
  );
}

function EntryRow({ entry: e, table }: { entry: AuditEntry; table: string }) {
  const t = useT();

  const who =
    e.actor_name ??
    (e.source === "system"
      ? t("System")
      : e.source === "server"
        ? t("Server")
        : t("A guest"));
  const role = roleLabel(t, e.actor_role);

  const action =
    e.action === "insert"
      ? { verb: t("created"), icon: Plus }
      : e.action === "delete"
        ? { verb: t("deleted"), icon: Minus }
        : { verb: t("changed"), icon: Pencil };
  const Icon = action.icon;

  const changes =
    e.action === "update"
      ? Object.keys(e.new_data ?? {}).map((key) => ({
          key,
          from: e.old_data?.[key],
          to: e.new_data?.[key],
        }))
      : [];
  const record = e.action === "insert" ? e.new_data : e.action === "delete" ? e.old_data : null;

  return (
    <li className={cn("al-item", `is-${e.action}`)}>
      <span className="al-node" aria-hidden>
        <Icon />
      </span>
      <div className="al-body">
        <div className="al-top">
          <p className="al-what">
            {e.actor_id ? (
              <Link href={href({ table, actor: e.actor_id })} className="al-who" title={t(`Only changes by ${who}`)}>
                {who}
              </Link>
            ) : (
              <span className="al-who">{who}</span>
            )}{" "}
            <span className="al-verb">{action.verb}</span>{" "}
            <span className="al-kind">{tableLabel(t, e.table_name)}</span>
            {e.target && <span className="al-target">{e.target}</span>}
          </p>
          <time className="al-time" dateTime={e.at} title={formatDateTime(e.at)}>
            {formatClock(e.at)}
          </time>
        </div>
        {role && <p className="al-role">{role}</p>}

        {changes.length > 0 && (
          <dl className="al-diff">
            {changes.map((c) => (
              <div key={c.key}>
                <dt>{columnLabel(c.key)}</dt>
                <dd>
                  <del>{formatValue(t, c.from)}</del>
                  <ArrowRight className="al-diff__arrow" aria-hidden />
                  <span className="sr-only"> {t("to")} </span>
                  <ins>{formatValue(t, c.to)}</ins>
                </dd>
              </div>
            ))}
          </dl>
        )}

        {record && (
          <details className="al-record">
            <summary>
              <ChevronDown aria-hidden />
              {e.action === "delete" ? t("Show what was deleted") : t("Show the new record")}
            </summary>
            <dl>
              {Object.entries(record).map(([key, value]) => (
                <div key={key}>
                  <dt>{columnLabel(key)}</dt>
                  <dd>{formatValue(t, value)}</dd>
                </div>
              ))}
            </dl>
          </details>
        )}
      </div>
    </li>
  );
}
