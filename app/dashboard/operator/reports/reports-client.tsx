"use client";

import { useActionState, useState } from "react";
import {
  ShieldAlert,
  Send,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Gavel,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard-shell";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ReportStatusBadge } from "@/components/status-badges";
import { operatorNav } from "@/lib/nav";
import { useT } from "@/lib/i18n";
import { formatDateTime } from "@/lib/utils";
import type { Profile, ReportWithRelations } from "@/types/database";
import { escalateToAdmin, type ActionState } from "../actions";

const INITIAL: ActionState = { ok: false };

export default function OperatorReportsClient({
  reports,
  players,
}: {
  reports: ReportWithRelations[];
  players: { player: Profile; groupId: string; groupTitle: string }[];
}) {
  const t = useT();
  const [showForm, setShowForm] = useState(reports.length === 0);
  const [state, formAction, pending] = useActionState(escalateToAdmin, INITIAL);

  const actionLabel = (a: string) =>
    a === "warning"
      ? t("Warning issued", "ማስጠንቀቂያ ተሰጥቷል")
      : a === "banned_user"
        ? t("Player banned", "ተጫዋች ታግዷል")
        : a === "dismissed"
          ? t("Dismissed", "ውድቅ ተደርጓል")
          : t("No action", "እርምጃ የለም");

  return (
    <DashboardShell
      title={t("Escalations", "ወደ አስተዳዳሪ የቀረቡ")}
      description={t(
        "Report a conflict on your pitch to an admin. You don't decide the outcome: they do.",
        "በሜዳዎ ላይ የተፈጠረን አለመግባባት ለአስተዳዳሪ ያሳውቁ። ውጤቱን የሚወስኑት እርስዎ ሳይሆኑ እነሱ ናቸው።",
      )}
      nav={operatorNav}
      allow={["field_operator"]}
      actions={
        <Button onClick={() => setShowForm((v) => !v)}>
          <ShieldAlert className="h-4 w-4" /> {t("Report an incident", "ክስተት ያሳውቁ")}
        </Button>
      }
    >
      {showForm && (
        <Card className="border-pitch">
          <CardContent className="p-5">
            <h2 className="text-lg font-bold">
              {t("Report to an admin", "ለአስተዳዳሪ ያሳውቁ")}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {t(
                "Use this for fights, insults, or repeated bad behaviour on your field. An admin reviews it and decides whether to warn or ban the player.",
                "ይህን ለጠብ፣ ለስድብ ወይም በሜዳዎ ላይ ለሚደጋገም መጥፎ ባህሪ ይጠቀሙ። አስተዳዳሪ ገምግሞ ተጫዋቹን ማስጠንቀቅ ወይም ማገድ እንዳለበት ይወስናል።",
              )}
            </p>

            <form action={formAction} className="mt-4 grid gap-4">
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
                  <Label htmlFor="rep-player">{t("Player involved", "የተሳተፈ ተጫዋች")}</Label>
                  <Select
                    id="rep-player"
                    name="player_id"
                    required
                    onChange={(e) => {
                      // Carry the group the player was picked from.
                      const option = e.target.selectedOptions[0];
                      const groupInput =
                        e.target.form?.elements.namedItem("group_id");
                      if (groupInput instanceof HTMLInputElement) {
                        groupInput.value = option?.dataset.group ?? "";
                      }
                    }}
                  >
                    <option value="">{t("Choose a player…", "ተጫዋች ይምረጡ…")}</option>
                    {players.map((p) => (
                      <option
                        key={`${p.groupId}:${p.player.id}`}
                        value={p.player.id}
                        data-group={p.groupId}
                      >
                        {p.player.full_name} · {p.groupTitle}
                      </option>
                    ))}
                  </Select>
                  <input type="hidden" name="group_id" defaultValue="" />
                  {players.length === 0 && (
                    <p className="mt-1.5 text-xs text-muted-foreground">
                      {t(
                        "No players on your fields yet.",
                        "እስካሁን በሜዳዎችዎ ላይ ተጫዋች የለም።",
                      )}
                    </p>
                  )}
                </div>
                <div>
                  <Label htmlFor="rep-reason">{t("What happened?", "ምን ተፈጠረ?")}</Label>
                  <Input
                    id="rep-reason"
                    name="reason"
                    required
                    placeholder={t(
                      "e.g. Fight during the match",
                      "ለምሳሌ በጨዋታ ወቅት ጠብ",
                    )}
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="rep-desc">{t("Details", "ዝርዝር")}</Label>
                <Textarea
                  id="rep-desc"
                  name="description"
                  placeholder={t(
                    "Describe what you saw, when, and who else was involved.",
                    "ያዩትን፣ መቼ እንደሆነ እና ሌላ ማን እንደተሳተፈ ይግለጹ።",
                  )}
                />
              </div>

              <div className="flex gap-2">
                <Button type="submit" disabled={pending || players.length === 0}>
                  {pending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  {t("Send to admin", "ለአስተዳዳሪ ላክ")}
                </Button>
                <Button type="button" variant="ghost" onClick={() => setShowForm(false)}>
                  {t("Close", "ዝጋ")}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <section className="mt-8">
        <h2 className="mb-4 text-xl font-bold">
          {t("What you've reported", "ያሳወቁት")} ({reports.length})
        </h2>
        {reports.length > 0 ? (
          <div className="space-y-3">
            {reports.map((r) => (
              <Card key={r.id}>
                <CardContent className="p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold">{r.reason}</p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {r.reported_player_id
                          ? `${t("About", "ስለ")} ${r.reported_player?.full_name ?? t("a player", "አንድ ተጫዋች")}`
                          : t("Sent to the admin directly", "በቀጥታ ወደ አስተዳዳሪ ተልኳል")}
                        {r.group && ` · ${r.group.title}`}
                        {r.field && !r.group && ` · ${r.field.name}`} ·{" "}
                        {formatDateTime(r.created_at)}
                      </p>
                      {r.description && (
                        <p className="mt-2 rounded-lg bg-muted/60 p-3 text-sm">
                          {r.description}
                        </p>
                      )}
                    </div>
                    <ReportStatusBadge status={r.status} />
                  </div>

                  {r.status !== "pending" && (
                    <div className="mt-3 flex items-start gap-2 rounded-lg border border-border bg-muted/40 p-3 text-sm">
                      <Gavel className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                      <div>
                        <p className="font-semibold">
                          {t("Admin decision", "የአስተዳዳሪ ውሳኔ")}:{" "}
                          {actionLabel(r.action_taken)}
                        </p>
                        {r.resolution_note && <p className="mt-1">{r.resolution_note}</p>}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-border p-10 text-center">
            <p className="font-semibold">{t("Nothing reported", "ምንም አልተዘገበም")}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {t(
                "Good news. If something does happen on your pitch, report it here rather than settling it yourself.",
                "መልካም ዜና። በሜዳዎ ላይ የሆነ ነገር ከተከሰተ ግን ራስዎ ከመፍታት ይልቅ እዚህ ያሳውቁ።",
              )}
            </p>
          </div>
        )}
      </section>
    </DashboardShell>
  );
}
