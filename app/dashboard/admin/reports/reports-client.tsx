"use client";

import { useActionState, useState, useTransition } from "react";
import {
  ShieldAlert,
  Gavel,
  Loader2,
  AlertCircle,
  CheckCircle2,
  User,
  Building2,
  MessageSquare,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard-shell";
import { StatCard } from "@/components/stat-card";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { SelectMenu } from "@/components/ui/select-menu";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { ReportStatusBadge } from "@/components/status-badges";
import { adminNav } from "@/lib/nav";
import { useT } from "@/lib/i18n";
import { formatDateTime } from "@/lib/utils";
import type { ReportWithRelations } from "@/types/database";
import { deleteGroupAsAdmin, removeGroupMemberAsAdmin, resolveReport, type ActionState } from "../actions";

const INITIAL: ActionState = { ok: false };

export default function AdminReportsClient({
  reports,
}: {
  reports: ReportWithRelations[];
}) {
  const t = useT();
  const [tab, setTab] = useState<"open" | "closed">("open");

  const open = reports.filter((r) => r.status === "pending");
  const closed = reports.filter((r) => r.status !== "pending");
  const shown = tab === "open" ? open : closed;

  return (
    <DashboardShell
      title={t("Disputes")}
      editorial
      description={t(
        "Conflicts escalated to you: between players, or between a group and a field operator.",
      )}
      nav={adminNav}
      allow={["admin"]}
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label={t("Open")} value={open.length} icon={ShieldAlert} />
        <StatCard label={t("Closed")} value={closed.length} icon={Gavel} />
        <StatCard label={t("Total")} value={reports.length} icon={ShieldAlert} />
      </div>

      <div className="mt-8 flex gap-1 rounded-lg bg-muted p-1 sm:w-fit">
        <button
          type="button"
          onClick={() => setTab("open")}
          className={`flex-1 rounded-md px-4 py-1.5 text-sm font-medium transition-colors sm:flex-none ${
            tab === "open" ? "bg-background shadow-sm" : "text-muted-foreground"
          }`}
        >
          {t("Open")} ({open.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("closed")}
          className={`flex-1 rounded-md px-4 py-1.5 text-sm font-medium transition-colors sm:flex-none ${
            tab === "closed" ? "bg-background shadow-sm" : "text-muted-foreground"
          }`}
        >
          {t("Closed")} ({closed.length})
        </button>
      </div>

      <section className="mt-6 space-y-4">
        {shown.length > 0 ? (
          shown.map((r) => <ReportCard key={r.id} report={r} />)
        ) : (
          <div className="rounded-2xl border border-dashed border-border p-10 text-center">
            <p className="font-semibold">
              {tab === "open"
                ? t("Nothing to review")
                : t("No closed disputes yet")}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {tab === "open"
                ? t(
                    "Reports from players and escalations from field operators land here.",
                  )
                : t(
                    "Once you decide on a dispute it moves here with your note.",
                  )}
            </p>
          </div>
        )}
      </section>
    </DashboardShell>
  );
}

function ReportCard({ report: r }: { report: ReportWithRelations }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(resolveReport, INITIAL);

  // A field operator can also write to the admin directly (Reach the admin)
  // with nobody in particular attached; those rows carry no target at all.
  const direct = !r.reported_player_id && !r.reported_operator_id;
  const targetName = direct
    ? t("no one in particular")
    : r.target_type === "operator"
      ? (r.reported_operator?.full_name ?? t("Unknown operator"))
      : (r.reported_player?.full_name ?? t("Unknown player"));

  const actionLabel = (a: string) =>
    a === "warning"
      ? t("Warning issued")
      : a === "suspended_operator"
        ? t("Operator suspended")
        : a === "banned_user"
          ? t("User banned")
          : a === "dismissed"
            ? t("Dismissed")
            : t("No action");

  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={r.target_type === "operator" ? "outline" : "muted"}>
                {direct ? (
                  <>
                    <MessageSquare className="h-3 w-3" />{" "}
                    {t("Operator message")}
                  </>
                ) : r.target_type === "operator" ? (
                  <>
                    <Building2 className="h-3 w-3" /> {t("Operator")}
                  </>
                ) : (
                  <>
                    <User className="h-3 w-3" /> {t("Player")}
                  </>
                )}
              </Badge>
              <ReportStatusBadge status={r.status} />
            </div>
            <h3 className="mt-2 font-bold">{r.reason}</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {t("About")} <span className="font-medium">{targetName}</span> ·{" "}
              {t("filed by")}{" "}
              <span className="font-medium">{r.reporter?.full_name ?? t("Unknown")}</span> ·{" "}
              {formatDateTime(r.created_at)}
            </p>
            {r.description && (
              <p className="mt-3 rounded-lg bg-muted/60 p-3 text-sm">{r.description}</p>
            )}
            <p className="mt-2 flex flex-wrap gap-3 text-xs text-muted-foreground">
              {r.field && (
                <span>
                  {t("Field")}: {r.field.name} · {r.field.sub_city}
                </span>
              )}
              {/* Plain text, not a link: /groups/[id] is a player surface and
                  middleware bounces an admin straight back out of it. The
                  group's controls sit under the decision instead. */}
              {r.group && (
                <span>
                  {t("Group")}: {r.group.title}
                </span>
              )}
            </p>
          </div>

          {r.status === "pending" && (
            <Button size="sm" onClick={() => setOpen((v) => !v)}>
              <Gavel className="h-4 w-4" /> {t("Decide")}
            </Button>
          )}
        </div>

        {r.status !== "pending" && (
          <div className="mt-4 rounded-lg border border-border bg-muted/40 p-3 text-sm">
            <p className="font-semibold">
              {t("Decision")}: {actionLabel(r.action_taken)}
            </p>
            {r.resolution_note && <p className="mt-1">{r.resolution_note}</p>}
            {r.resolved_at && (
              <p className="mt-1 text-xs text-muted-foreground">
                {t("Closed")} {formatDateTime(r.resolved_at)}
              </p>
            )}
          </div>
        )}

        {open && r.status === "pending" && r.group && r.group.status !== "deleted" && (
          <GroupControls report={r} />
        )}

        {open && r.status === "pending" && (
          <form
            action={formAction}
            className="mt-4 grid gap-4 rounded-xl border border-border bg-muted/40 p-4"
          >
            <input type="hidden" name="report_id" value={r.id} />

            {state.error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{state.error}</span>
              </div>
            )}
            {state.ok && state.message && (
              <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{state.message}</span>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor={`act-${r.id}`}>{t("Action")}</Label>
                <SelectMenu
                  id={`act-${r.id}`}
                  name="action_taken"
                  defaultValue="none"
                  options={[
                    { value: "none", label: t("No action") },
                    { value: "warning", label: t("Issue a warning") },
                    ...(r.target_type === "operator"
                      ? [
                          {
                            value: "suspended_operator",
                            label: t("Suspend this operator"),
                          },
                        ]
                      : []),
                    {
                      value: "banned_user",
                      label: t("Ban the reported account"),
                    },
                    {
                      value: "dismissed",
                      label: t("Dismiss, no case to answer"),
                    },
                  ]}
                />
                <p className="mt-1.5 text-xs text-muted-foreground">
                  {t(
                    "The action is carried out immediately when you close the dispute.",
                  )}
                </p>
              </div>
              <div>
                <Label htmlFor={`st-${r.id}`}>{t("Close as")}</Label>
                <SelectMenu
                  id={`st-${r.id}`}
                  name="status"
                  defaultValue="resolved"
                  options={[
                    { value: "resolved", label: t("Resolved") },
                    { value: "reviewed", label: t("Reviewed") },
                    { value: "dismissed", label: t("Dismissed") },
                  ]}
                />
              </div>
            </div>

            <div>
              <Label htmlFor={`note-${r.id}`}>
                {t("Decision note")}
              </Label>
              <Textarea
                id={`note-${r.id}`}
                name="resolution_note"
                placeholder={t(
                  "What you found and what you decided. If you ban someone, this becomes the reason they see.",
                )}
              />
            </div>

            <div className="flex gap-2">
              <Button type="submit" size="sm" disabled={pending}>
                {pending && <Loader2 className="h-4 w-4 animate-spin" />}
                {t("Close dispute")}
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>
                {t("Cancel")}
              </Button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}

/** What an admin can do to the group a dispute names, before or with the ruling. */
function GroupControls({ report: r }: { report: ReportWithRelations }) {
  const t = useT();
  const [typed, setTyped] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const group = r.group!;
  const run = (fn: () => Promise<ActionState>, done: string) =>
    start(async () => {
      const res = await fn();
      setMsg(res.ok ? { ok: true, text: done } : { ok: false, text: res.error ?? t("That didn't go through.") });
    });

  return (
    <div className="mt-4 grid gap-3 rounded-xl border border-border p-4">
      <p className="text-sm font-semibold">{t(`The group: ${group.title}`)}</p>
      {r.reported_player_id && (
        <div>
          <Button
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={() => run(() => removeGroupMemberAsAdmin(group.id, r.reported_player_id!, `Admin ruling: ${r.reason}`), t("Removed from the group."))}
          >
            {t(`Remove ${r.reported_player?.full_name ?? "the player"} from the group`)}
          </Button>
        </div>
      )}
      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <div>
          <Label htmlFor={`close-${r.id}`}>{t(`Type ${group.title} to close the group down`)}</Label>
          <input id={`close-${r.id}`} value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" className="mt-1 h-10 w-full rounded-lg border border-border bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pitch" />
        </div>
        <Button size="sm" variant="destructive" disabled={pending || typed.trim() !== group.title.trim()} onClick={() => run(() => deleteGroupAsAdmin(group.id, typed), t("The group is closed."))}>
          {t("Close the group")}
        </Button>
      </div>
      {msg && <p role="status" className={msg.ok ? "text-sm text-emerald-700 dark:text-emerald-300" : "text-sm text-red-700 dark:text-red-300"}>{msg.text}</p>}
    </div>
  );
}
