"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { History, Minus, Pencil, Plus, X } from "lucide-react";
import { DashboardShell } from "@/components/dashboard-shell";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { SelectMenu } from "@/components/ui/select-menu";
import { adminNav } from "@/lib/nav";
import { useT } from "@/lib/i18n";
import { formatDateTime } from "@/lib/utils";
import type { AuditEntry, AuditPage } from "@/lib/data/admin";

type T = ReturnType<typeof useT>;

function tableLabel(t: T, table: string) {
  switch (table) {
    case "profiles": return t("Account", "መለያ");
    case "fields": return t("Field", "ሜዳ");
    case "field_images": return t("Field photo", "የሜዳ ፎቶ");
    case "field_slots": return t("Time slot", "የሰዓት ክፍተት");
    case "groups": return t("Group", "ቡድን");
    case "group_members": return t("Group member", "የቡድን አባል");
    case "group_applications": return t("Application", "ማመልከቻ");
    case "bookings": return t("Booking", "ማስያዣ");
    case "group_dues": return t("Dues", "ክፍያ");
    case "ratings": return t("Player rating", "የተጫዋች ደረጃ");
    case "field_ratings": return t("Field rating", "የሜዳ ደረጃ");
    case "operator_ratings": return t("Operator rating", "የአንቀሳቃሽ ደረጃ");
    case "reports": return t("Dispute", "አለመግባባት");
    case "stories": return t("Story", "ታሪክ");
    case "support_requests": return t("Support request", "የድጋፍ ጥያቄ");
    case "friendships": return t("Friendship", "ጓደኝነት");
    default: return table;
  }
}

const TABLES = [
  "profiles", "fields", "field_images", "field_slots", "groups", "group_members",
  "group_applications", "bookings", "group_dues", "ratings", "field_ratings",
  "operator_ratings", "reports", "stories", "support_requests", "friendships",
];

function roleLabel(t: T, role: string | null) {
  if (role === "admin") return t("Admin", "አስተዳዳሪ");
  if (role === "field_operator") return t("Field operator", "የሜዳ አንቀሳቃሽ");
  if (role === "player") return t("Player", "ተጫዋች");
  return null;
}

function formatValue(t: T, value: unknown) {
  if (value === null || value === undefined || value === "") return t("empty", "ባዶ");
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
}: {
  page: AuditPage;
  table: string;
  actor: string;
}) {
  const t = useT();
  const router = useRouter();
  const actorName = actor
    ? (page.entries.find((e) => e.actor_id === actor)?.actor_name ?? t("this person", "ይህ ሰው"))
    : null;

  return (
    <DashboardShell
      title={t("Activity log", "የእንቅስቃሴ መዝገብ")}
      editorial
      description={t(
        "Every change to the platform's records: who made it, when, and what changed.",
        "በመድረኩ መዝገቦች ላይ የተደረገ እያንዳንዱ ለውጥ፣ ማን እንዳደረገው፣ መቼ እና ምን እንደተቀየረ።",
      )}
      nav={adminNav}
      allow={["admin"]}
    >
      {page.needsMigration ? (
        <div className="rounded-2xl border border-dashed border-border p-10 text-center">
          <p className="font-semibold">{t("The activity log isn't set up yet", "የእንቅስቃሴ መዝገቡ ገና አልተዘጋጀም")}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {t(
              "Run supabase/migration-audit-log.sql in the Supabase SQL editor, and changes start landing here.",
              "supabase/migration-audit-log.sql ን በ Supabase SQL editor ውስጥ ያስኪዱ፣ ከዚያ ለውጦች እዚህ መመዝገብ ይጀምራሉ።",
            )}
          </p>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <SelectMenu
              aria-label={t("Record type", "የመዝገብ አይነት")}
              value={table}
              onChange={(v) => router.push(href({ table: v, actor }))}
              menuMinWidth={220}
              options={[
                { value: "", label: t("All records", "ሁሉም መዝገቦች") },
                ...TABLES.map((name) => ({ value: name, label: tableLabel(t, name) })),
              ]}
            />
            {actorName && (
              <Link
                href={href({ table })}
                className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pitch"
              >
                {t(`Changes by ${actorName}`, `በ${actorName} የተደረጉ ለውጦች`)}
                <X className="h-3.5 w-3.5" aria-hidden />
                <span className="sr-only">{t("Clear", "ያጽዱ")}</span>
              </Link>
            )}
          </div>

          {page.entries.length > 0 ? (
            <Card className="mt-6">
              <CardContent className="divide-y divide-border p-0">
                {page.entries.map((entry) => (
                  <EntryRow key={entry.id} entry={entry} table={table} />
                ))}
              </CardContent>
            </Card>
          ) : (
            <div className="mt-6 rounded-2xl border border-dashed border-border p-10 text-center">
              <p className="font-semibold">{t("Nothing recorded here yet", "እዚህ እስካሁን የተመዘገበ ነገር የለም")}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {t(
                  "Changes are recorded from the moment the log was set up.",
                  "ለውጦች የሚመዘገቡት መዝገቡ ከተዘጋጀበት ጊዜ ጀምሮ ነው።",
                )}
              </p>
            </div>
          )}

          {page.next && (
            <Link
              href={href({ table, actor, before: page.next })}
              className="mt-5 inline-flex rounded-full border border-border px-4 py-2 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pitch"
            >
              {t("Older changes", "የቀደሙ ለውጦች")}&nbsp;<span aria-hidden>→</span>
            </Link>
          )}
        </>
      )}
    </DashboardShell>
  );
}

function EntryRow({ entry: e, table }: { entry: AuditEntry; table: string }) {
  const t = useT();

  const who =
    e.actor_name ??
    (e.source === "system"
      ? t("System", "ሲስተም")
      : e.source === "server"
        ? t("Server", "ሰርቨር")
        : t("A guest", "እንግዳ"));
  const role = roleLabel(t, e.actor_role);

  const action =
    e.action === "insert"
      ? { label: t("Created", "ተፈጥሯል"), icon: Plus, variant: "success" as const }
      : e.action === "delete"
        ? { label: t("Deleted", "ተሰርዟል"), icon: Minus, variant: "danger" as const }
        : { label: t("Changed", "ተቀይሯል"), icon: Pencil, variant: "outline" as const };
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
    <div className="px-5 py-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={action.variant}>
          <Icon className="h-3 w-3" aria-hidden />
          {action.label}
        </Badge>
        <span className="font-semibold">{tableLabel(t, e.table_name)}</span>
        {e.target && <span className="min-w-0 truncate text-muted-foreground">{e.target}</span>}
      </div>

      <p className="mt-1.5 text-sm text-muted-foreground">
        {e.actor_id ? (
          <Link
            href={href({ table, actor: e.actor_id })}
            className="rounded-full font-medium text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pitch"
          >
            {who}
          </Link>
        ) : (
          <span className="font-medium text-foreground">{who}</span>
        )}
        {role && <> · {role}</>} · <time dateTime={e.at}>{formatDateTime(e.at)}</time>
      </p>

      {changes.length > 0 && (
        <ul className="mt-2.5 space-y-1 text-sm">
          {changes.map((c) => (
            <li key={c.key} className="break-words">
              <span className="text-muted-foreground">{columnLabel(c.key)}: </span>
              <span className="line-through decoration-muted-foreground/60">{formatValue(t, c.from)}</span>
              <span aria-hidden> → </span>
              <span className="sr-only"> {t("to", "ወደ")} </span>
              <span className="font-medium">{formatValue(t, c.to)}</span>
            </li>
          ))}
        </ul>
      )}

      {record && (
        <details className="group mt-2.5 text-sm">
          <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-full text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pitch">
            <History className="h-3.5 w-3.5" aria-hidden />
            {e.action === "delete"
              ? t("Show what was deleted", "የተሰረዘውን ያሳዩ")
              : t("Show the new record", "አዲሱን መዝገብ ያሳዩ")}
          </summary>
          <dl className="mt-2 grid grid-cols-[minmax(0,1fr)] gap-x-4 gap-y-1 rounded-xl bg-muted/60 p-3 sm:grid-cols-[auto_minmax(0,1fr)]">
            {Object.entries(record).map(([key, value]) => (
              <div key={key} className="contents">
                <dt className="text-muted-foreground">{columnLabel(key)}</dt>
                <dd className="break-words">{formatValue(t, value)}</dd>
              </div>
            ))}
          </dl>
        </details>
      )}
    </div>
  );
}
