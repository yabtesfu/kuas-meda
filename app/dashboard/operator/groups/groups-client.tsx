"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Users,
  Wallet,
  AlertCircle,
  Loader2,
  Crown,
  UserMinus,
  Undo2,
  Check,
  CircleSlash,
  MapPin,
  CheckCircle2,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard-shell";
import { StatCard } from "@/components/stat-card";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { DuesStatusBadge } from "@/components/status-badges";
import { operatorNav } from "@/lib/nav";
import { useT } from "@/lib/i18n";
import { formatBirr, formatMonth, initials } from "@/lib/utils";
import type { OperatorGroup, RosterEntry } from "@/lib/data/operator";
import {
  setPlayerDues,
  removePlayerFromGroup,
  reinstatePlayer,
  type ActionState,
} from "../actions";

const INITIAL: ActionState = { ok: false };

export default function OperatorGroupsClient({
  groups,
  period,
  months,
}: {
  groups: OperatorGroup[];
  period: string;
  months: string[];
}) {
  const t = useT();
  const router = useRouter();

  const totalPlayers = groups.reduce(
    (n, g) => n + g.roster.filter((r) => r.member.status === "active").length,
    0,
  );
  const totalUnpaid = groups.reduce((n, g) => n + g.unpaidCount, 0);
  const totalPaid = groups.reduce((n, g) => n + g.paidCount, 0);

  return (
    <DashboardShell
      title={t("Groups & dues", "ቡድኖች እና ክፍያ")}
      description={t(
        "Every squad playing on your fields, and who has paid their share this month.",
        "በሜዳዎችዎ ላይ የሚጫወት እያንዳንዱ ቡድን፣ እና በዚህ ወር ድርሻውን የከፈለ ማን እንደሆነ።",
      )}
      nav={operatorNav}
      allow={["field_operator"]}
      actions={
        <div>
          <Label htmlFor="month" className="text-xs">
            {t("Billing month", "የክፍያ ወር")}
          </Label>
          <Select
            id="month"
            value={period}
            onChange={(e) =>
              router.push(`/dashboard/operator/groups?month=${e.target.value}`)
            }
          >
            {months.map((m) => (
              <option key={m} value={m}>
                {formatMonth(m)}
              </option>
            ))}
          </Select>
        </div>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={t("Groups", "ቡድኖች")} value={groups.length} icon={Users} />
        <StatCard label={t("Active players", "ንቁ ተጫዋቾች")} value={totalPlayers} icon={Users} />
        <StatCard label={t("Paid this month", "በዚህ ወር የከፈሉ")} value={totalPaid} icon={Wallet} />
        <StatCard label={t("Still unpaid", "ያልከፈሉ")} value={totalUnpaid} icon={AlertCircle} />
      </div>

      {totalUnpaid > 0 && (
        <div className="mt-6 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <span>
            {t(
              `${totalUnpaid} player${totalUnpaid > 1 ? "s have" : " has"} not paid for ${formatMonth(period)}. A group can be settled as a whole while one member still owes — that member is the one you can remove.`,
              `${totalUnpaid} ተጫዋች ለ${formatMonth(period)} አልከፈለም። ቡድኑ በአጠቃላይ ተከፍሎ አንድ አባል ሊቀረው ይችላል — ማስወገድ የሚችሉት እሱን ነው።`,
            )}
          </span>
        </div>
      )}

      <section className="mt-8 space-y-5">
        {groups.length > 0 ? (
          groups.map((g) => <GroupCardRow key={g.group.id} data={g} period={period} />)
        ) : (
          <div className="rounded-2xl border border-dashed border-border p-10 text-center">
            <p className="font-semibold">{t("No groups yet", "እስካሁን ቡድን የለም")}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {t(
                "When players create a group on one of your fields, their squad and dues appear here.",
                "ተጫዋቾች በሜዳዎችዎ ላይ ቡድን ሲፈጥሩ፣ ቡድናቸው እና ክፍያቸው እዚህ ይታያል።",
              )}
            </p>
          </div>
        )}
      </section>
    </DashboardShell>
  );
}

function GroupCardRow({ data, period }: { data: OperatorGroup; period: string }) {
  const t = useT();
  const { group, field, roster, paidCount, unpaidCount } = data;

  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-bold">{group.title}</h3>
            <p className="mt-1 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
              <span className="flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" /> {field.name} · {field.sub_city}
              </span>
              <span className="flex items-center gap-1">
                <Wallet className="h-3.5 w-3.5" />
                {t("Monthly per player", "ወርሃዊ በተጫዋች")}:{" "}
                {formatBirr(field.monthly_fee_per_player)}
              </span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="success">
              {t(`${paidCount} paid`, `${paidCount} ከፍለዋል`)}
            </Badge>
            <Badge variant={unpaidCount > 0 ? "danger" : "muted"}>
              {t(`${unpaidCount} unpaid`, `${unpaidCount} አልከፈሉም`)}
            </Badge>
          </div>
        </div>

        <div className="mt-4 space-y-2 border-t border-border pt-4">
          {roster.length > 0 ? (
            roster.map((entry) => (
              <PlayerRow
                key={entry.member.id}
                entry={entry}
                groupId={group.id}
                period={period}
                defaultAmount={field.monthly_fee_per_player}
              />
            ))
          ) : (
            <p className="text-sm text-muted-foreground">
              {t("No players in this squad yet.", "በዚህ ቡድን ውስጥ እስካሁን ተጫዋች የለም።")}
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function PlayerRow({
  entry,
  groupId,
  period,
  defaultAmount,
}: {
  entry: RosterEntry;
  groupId: string;
  period: string;
  defaultAmount: number;
}) {
  const t = useT();
  const { member, player, due } = entry;
  const [showRemove, setShowRemove] = useState(false);
  const [busy, startTransition] = useTransition();
  const [duesState, duesAction, duesPending] = useActionState(setPlayerDues, INITIAL);
  const [removeState, removeAction, removePending] = useActionState(
    removePlayerFromGroup,
    INITIAL,
  );

  const removed = member.status === "removed";
  const status = due?.status ?? "unpaid";

  return (
    <div
      className={`rounded-xl border p-3 ${
        removed
          ? "border-dashed border-border bg-muted/40 opacity-80"
          : status === "unpaid"
            ? "border-red-200 dark:border-red-500/30"
            : "border-border"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-pitch-100 text-sm font-bold text-pitch-dark dark:bg-pitch/15 dark:text-pitch-light">
            {player ? initials(player.full_name) : "?"}
          </span>
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 font-semibold">
              {player?.full_name ?? t("Unknown player", "ያልታወቀ ተጫዋች")}
              {member.role_in_group === "captain" && (
                <Crown className="h-3.5 w-3.5 text-amber-500" />
              )}
              {removed && (
                <Badge variant="muted">{t("Removed", "ተወግዷል")}</Badge>
              )}
            </p>
            <p className="text-xs text-muted-foreground">
              {player?.phone_number ?? t("No phone on file", "ስልክ አልተመዘገበም")}
              {due?.status === "paid" && ` · ${formatBirr(due.amount)}`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <DuesStatusBadge status={status} />

          {!removed && (
            <>
              {/* Mark paid / unpaid / waived for this month */}
              <form action={duesAction} className="flex items-center gap-1">
                <input type="hidden" name="group_id" value={groupId} />
                <input type="hidden" name="player_id" value={member.player_id} />
                <input type="hidden" name="period_month" value={period} />
                <input type="hidden" name="amount" value={defaultAmount} />
                <input
                  type="hidden"
                  name="status"
                  value={status === "paid" ? "unpaid" : "paid"}
                />
                <Button
                  type="submit"
                  size="sm"
                  variant={status === "paid" ? "outline" : "default"}
                  disabled={duesPending}
                >
                  {duesPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : status === "paid" ? (
                    <Undo2 className="h-4 w-4" />
                  ) : (
                    <Check className="h-4 w-4" />
                  )}
                  {status === "paid"
                    ? t("Mark unpaid", "አልከፈለም ይበሉ")
                    : t("Mark paid", "ከፍሏል ይበሉ")}
                </Button>
              </form>

              {status !== "waived" && (
                <form action={duesAction}>
                  <input type="hidden" name="group_id" value={groupId} />
                  <input type="hidden" name="player_id" value={member.player_id} />
                  <input type="hidden" name="period_month" value={period} />
                  <input type="hidden" name="amount" value={0} />
                  <input type="hidden" name="status" value="waived" />
                  <Button
                    type="submit"
                    size="sm"
                    variant="ghost"
                    disabled={duesPending}
                    title={t("Waive this month for this player", "ለዚህ ተጫዋች ይህን ወር ይተዉ")}
                  >
                    <CircleSlash className="h-4 w-4" /> {t("Waive", "ተው")}
                  </Button>
                </form>
              )}

              <Button
                size="sm"
                variant="outline"
                onClick={() => setShowRemove((v) => !v)}
              >
                <UserMinus className="h-4 w-4" /> {t("Remove", "አስወግድ")}
              </Button>
            </>
          )}

          {removed && (
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() =>
                startTransition(() => reinstatePlayer(groupId, member.player_id))
              }
            >
              <Undo2 className="h-4 w-4" /> {t("Reinstate", "መልስ")}
            </Button>
          )}
        </div>
      </div>

      {(duesState.error || removeState.error) && (
        <p className="mt-2 flex items-center gap-1.5 text-sm text-red-600 dark:text-red-400">
          <AlertCircle className="h-4 w-4" /> {duesState.error || removeState.error}
        </p>
      )}
      {removeState.ok && removeState.message && (
        <p className="mt-2 flex items-center gap-1.5 text-sm text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 className="h-4 w-4" /> {removeState.message}
        </p>
      )}

      {removed && member.removal_reason && (
        <p className="mt-2 text-xs text-muted-foreground">
          <span className="font-semibold">{t("Reason", "ምክንያት")}:</span>{" "}
          {member.removal_reason}
        </p>
      )}

      {showRemove && !removed && (
        <form action={removeAction} className="mt-3 rounded-lg bg-muted/60 p-3">
          <input type="hidden" name="group_id" value={groupId} />
          <input type="hidden" name="player_id" value={member.player_id} />
          <Label htmlFor={`rm-${member.id}`} className="text-xs">
            {t("Why are they being removed?", "ለምን እየተወገዱ ነው?")}
          </Label>
          <Textarea
            id={`rm-${member.id}`}
            name="reason"
            required
            placeholder={t(
              "e.g. Has not paid this month's fee after two reminders.",
              "ለምሳሌ ከሁለት ማስታወሻዎች በኋላ የዚህን ወር ክፍያ አልከፈሉም።",
            )}
          />
          <p className="mt-1.5 text-xs text-muted-foreground">
            {t(
              "The squad and the admins can both see this reason.",
              "ቡድኑም አስተዳዳሪዎችም ይህን ምክንያት ማየት ይችላሉ።",
            )}
          </p>
          <div className="mt-2 flex gap-2">
            <Button type="submit" size="sm" disabled={removePending}>
              {removePending && <Loader2 className="h-4 w-4 animate-spin" />}
              {t("Confirm removal", "ማስወገዱን አረጋግጥ")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setShowRemove(false)}
            >
              {t("Cancel", "ይቅር")}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
