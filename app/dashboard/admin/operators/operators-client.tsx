"use client";

import { useActionState, useState, useTransition } from "react";
import {
  UserPlus,
  Check,
  X,
  Pause,
  Play,
  Star,
  ShieldAlert,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Building2,
  ArrowUpRight,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard-shell";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { OperatorStatusBadge, AccountStatusBadge } from "@/components/status-badges";
import { adminNav } from "@/lib/nav";
import { useT } from "@/lib/i18n";
import { SUB_CITIES, type Profile } from "@/types/database";
import type { OperatorRow } from "@/lib/data/admin";
import {
  createOperator,
  promoteToOperator,
  setOperatorStatus,
  demoteOperator,
  type ActionState,
} from "../actions";

const INITIAL: ActionState = { ok: false };

export default function OperatorsClient({
  operators,
  promotable,
  adminApiReady,
}: {
  operators: OperatorRow[];
  promotable: Profile[];
  adminApiReady: boolean;
}) {
  const t = useT();
  const [showCreate, setShowCreate] = useState(false);

  const pending = operators.filter((o) => o.profile.operator_status === "pending");
  const rest = operators.filter((o) => o.profile.operator_status !== "pending");

  return (
    <DashboardShell
      title={t("Field operators", "የሜዳ አንቀሳቃሾች")}
      description={t(
        "Operators never sign up — you create their login here, approve them, then assign their fields.",
        "አንቀሳቃሾች ራሳቸው አይመዘገቡም — መለያቸውን እዚህ ይፈጥራሉ፣ ያጸድቃሉ፣ ከዚያም ሜዳዎቻቸውን ይመድባሉ።",
      )}
      nav={adminNav}
      allow={["admin"]}
      actions={
        <Button onClick={() => setShowCreate((v) => !v)}>
          <UserPlus className="h-4 w-4" />
          {t("Create operator", "አንቀሳቃሽ ይፍጠሩ")}
        </Button>
      }
    >
      {showCreate && (
        <CreateOperatorForm
          adminApiReady={adminApiReady}
          promotable={promotable}
          onDone={() => setShowCreate(false)}
        />
      )}

      {pending.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-4 flex items-center gap-2 text-xl font-bold">
            <ShieldAlert className="h-5 w-5 text-amber-500" />
            {t("Waiting for approval", "ማጽደቅ በመጠበቅ ላይ")} ({pending.length})
          </h2>
          <div className="space-y-3">
            {pending.map((row) => (
              <OperatorCard key={row.profile.id} row={row} />
            ))}
          </div>
        </section>
      )}

      <section className="mt-8">
        <h2 className="mb-4 text-xl font-bold">
          {t("All operators", "ሁሉም አንቀሳቃሾች")} ({operators.length})
        </h2>
        {rest.length > 0 ? (
          <div className="space-y-3">
            {rest.map((row) => (
              <OperatorCard key={row.profile.id} row={row} />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-border p-10 text-center">
            <p className="font-semibold">
              {t("No field operators yet", "እስካሁን የሜዳ አንቀሳቃሽ የለም")}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {t(
                "Create the first operator login, then assign a field to them.",
                "የመጀመሪያውን የአንቀሳቃሽ መለያ ይፍጠሩ፣ ከዚያም ሜዳ ይመድቡላቸው።",
              )}
            </p>
          </div>
        )}
      </section>
    </DashboardShell>
  );
}

// --- One operator ----------------------------------------------------------

function OperatorCard({ row }: { row: OperatorRow }) {
  const t = useT();
  const [busy, startTransition] = useTransition();
  const { profile, fields, avgScore, reviewCount, openReports } = row;

  // "if the field operator gets a bad review every single time, the admin will
  // take charge and investigate" — surface that instead of burying it.
  const needsReview = reviewCount >= 3 && avgScore > 0 && avgScore < 3;

  return (
    <Card className={needsReview ? "border-red-300 dark:border-red-500/40" : undefined}>
      <CardContent className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-bold">{profile.full_name}</h3>
              <OperatorStatusBadge status={profile.operator_status} />
              <AccountStatusBadge status={profile.account_status} />
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              {profile.operator_sub_city ?? t("No sub-city set", "ክፍለ ከተማ አልተዘጋጀም")}
              {profile.phone_number && ` · ${profile.phone_number}`}
            </p>
            <p className="mt-2 flex flex-wrap items-center gap-3 text-sm">
              <span className="flex items-center gap-1">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                {reviewCount > 0
                  ? t(
                      `${avgScore.toFixed(1)} from ${reviewCount} review${reviewCount > 1 ? "s" : ""}`,
                      `${avgScore.toFixed(1)} ከ${reviewCount} ግምገማ`,
                    )
                  : t("No reviews yet", "እስካሁን ግምገማ የለም")}
              </span>
              {openReports > 0 && (
                <Badge variant="danger">
                  <ShieldAlert className="h-3 w-3" />
                  {t(
                    `${openReports} open complaint${openReports > 1 ? "s" : ""}`,
                    `${openReports} ክፍት ቅሬታ`,
                  )}
                </Badge>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {profile.operator_status !== "approved" && (
              <Button
                size="sm"
                disabled={busy}
                onClick={() =>
                  startTransition(() => setOperatorStatus(profile.id, "approved"))
                }
              >
                <Check className="h-4 w-4" /> {t("Approve", "አጽድቅ")}
              </Button>
            )}
            {profile.operator_status === "pending" && (
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() =>
                  startTransition(() => setOperatorStatus(profile.id, "rejected"))
                }
              >
                <X className="h-4 w-4" /> {t("Reject", "አትቀበል")}
              </Button>
            )}
            {profile.operator_status === "approved" && (
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() =>
                  startTransition(() => setOperatorStatus(profile.id, "suspended"))
                }
              >
                <Pause className="h-4 w-4" /> {t("Suspend", "አግድ")}
              </Button>
            )}
            {profile.operator_status === "suspended" && (
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() =>
                  startTransition(() => setOperatorStatus(profile.id, "approved"))
                }
              >
                <Play className="h-4 w-4" /> {t("Reinstate", "መልስ")}
              </Button>
            )}
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => {
                if (
                  confirm(
                    t(
                      `Demote ${profile.full_name} to a player? Their fields will be left unassigned.`,
                      `${profile.full_name} ወደ ተጫዋችነት ይመለስ? ሜዳዎቻቸው ያለተመዳቢ ይቀራሉ።`,
                    ),
                  )
                ) {
                  startTransition(() => demoteOperator(profile.id));
                }
              }}
            >
              {t("Demote", "አውርድ")}
            </Button>
          </div>
        </div>

        {/* Fields under this operator */}
        <div className="mt-4 border-t border-border pt-4">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <Building2 className="h-3.5 w-3.5" />
            {t("Fields under this operator", "በዚህ አንቀሳቃሽ ስር ያሉ ሜዳዎች")} ({fields.length})
          </p>
          {fields.length > 0 ? (
            <ul className="mt-2 flex flex-wrap gap-2">
              {fields.map((f) => (
                <li key={f.id}>
                  <Badge variant="outline">
                    {f.name} · {f.sub_city}
                  </Badge>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">
              {t(
                "No fields assigned yet — assign one from the Fields screen.",
                "እስካሁን የተመደበ ሜዳ የለም — ከሜዳዎች ገጽ ይመድቡ።",
              )}
            </p>
          )}
        </div>

        {needsReview && (
          <p className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            {t(
              "This operator is consistently rated below 3. Worth investigating before it becomes a pattern of complaints.",
              "ይህ አንቀሳቃሽ ያለማቋረጥ ከ3 በታች ደረጃ እያገኘ ነው። የቅሬታ ስርዓት ከመሆኑ በፊት መመርመር ተገቢ ነው።",
            )}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

// --- Create / promote ------------------------------------------------------

function CreateOperatorForm({
  adminApiReady,
  promotable,
  onDone,
}: {
  adminApiReady: boolean;
  promotable: Profile[];
  onDone: () => void;
}) {
  const t = useT();
  const [mode, setMode] = useState<"create" | "promote">(
    adminApiReady ? "create" : "promote",
  );
  const [createState, createAction, creating] = useActionState(createOperator, INITIAL);
  const [promoteState, promoteAction, promoting] = useActionState(
    promoteToOperator,
    INITIAL,
  );

  const state = mode === "create" ? createState : promoteState;

  return (
    <Card className="mt-6 border-pitch">
      <CardContent className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold">
            {t("Add a field operator", "የሜዳ አንቀሳቃሽ ያክሉ")}
          </h2>
          <div className="flex gap-1 rounded-lg bg-muted p-1">
            <button
              type="button"
              onClick={() => setMode("create")}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                mode === "create" ? "bg-background shadow-sm" : "text-muted-foreground"
              }`}
            >
              {t("New login", "አዲስ መለያ")}
            </button>
            <button
              type="button"
              onClick={() => setMode("promote")}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                mode === "promote" ? "bg-background shadow-sm" : "text-muted-foreground"
              }`}
            >
              {t("Promote a user", "ተጠቃሚ ያሳድጉ")}
            </button>
          </div>
        </div>

        {state.error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{state.error}</span>
          </div>
        )}
        {state.ok && state.message && (
          <div className="mt-4 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{state.message}</span>
          </div>
        )}

        {mode === "create" ? (
          <>
            {!adminApiReady && (
              <div className="mt-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  {t(
                    "Creating a login needs SUPABASE_SERVICE_ROLE_KEY in .env.local. Until that's set, use “Promote a user” instead.",
                    "መለያ ለመፍጠር በ .env.local ውስጥ SUPABASE_SERVICE_ROLE_KEY ያስፈልጋል። እስከዚያ ድረስ “ተጠቃሚ ያሳድጉ” ይጠቀሙ።",
                  )}
                </span>
              </div>
            )}
            <form action={createAction} className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="op-name">{t("Full name", "ሙሉ ስም")}</Label>
                <Input id="op-name" name="full_name" required />
              </div>
              <div>
                <Label htmlFor="op-phone">{t("Phone number", "ስልክ ቁጥር")}</Label>
                <Input id="op-phone" name="phone_number" type="tel" placeholder="+251 9.. .. .. .." />
              </div>
              <div>
                <Label htmlFor="op-email">{t("Email (their login)", "ኢሜይል (መግቢያቸው)")}</Label>
                <Input id="op-email" name="email" type="email" required />
              </div>
              <div>
                <Label htmlFor="op-pass">{t("Temporary password", "ጊዜያዊ የይለፍ ቃል")}</Label>
                <Input
                  id="op-pass"
                  name="password"
                  type="text"
                  minLength={8}
                  required
                  placeholder={t("At least 8 characters", "ቢያንስ 8 ቁምፊዎች")}
                />
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="op-sub">{t("Sub-city they cover", "የሚሸፍኑት ክፍለ ከተማ")}</Label>
                <Select id="op-sub" name="operator_sub_city" defaultValue="Bole">
                  {SUB_CITIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="flex gap-2 sm:col-span-2">
                <Button type="submit" disabled={creating || !adminApiReady}>
                  {creating && <Loader2 className="h-4 w-4 animate-spin" />}
                  {t("Create operator", "አንቀሳቃሽ ይፍጠሩ")}
                </Button>
                <Button type="button" variant="ghost" onClick={onDone}>
                  {t("Close", "ዝጋ")}
                </Button>
              </div>
            </form>
          </>
        ) : (
          <form action={promoteAction} className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label htmlFor="promote-user">
                {t("Existing user", "ነባር ተጠቃሚ")}
              </Label>
              <Select id="promote-user" name="user_id" required>
                <option value="">{t("Choose a player…", "ተጫዋች ይምረጡ…")}</option>
                {promotable.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.full_name}
                    {p.phone_number ? ` · ${p.phone_number}` : ""}
                  </option>
                ))}
              </Select>
              <p className="mt-1.5 text-xs text-muted-foreground">
                {t(
                  "They keep the same login. Their role changes to field operator, pending your approval.",
                  "ተመሳሳይ መለያ ይይዛሉ። ሚናቸው ወደ ሜዳ አንቀሳቃሽ ይቀየራል፣ ማጽደቅዎን በመጠበቅ ላይ።",
                )}
              </p>
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="promote-sub">
                {t("Sub-city they cover", "የሚሸፍኑት ክፍለ ከተማ")}
              </Label>
              <Select id="promote-sub" name="operator_sub_city" defaultValue="Bole">
                {SUB_CITIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </div>
            <div className="flex gap-2 sm:col-span-2">
              <Button type="submit" disabled={promoting || promotable.length === 0}>
                {promoting && <Loader2 className="h-4 w-4 animate-spin" />}
                <ArrowUpRight className="h-4 w-4" />
                {t("Promote to operator", "ወደ አንቀሳቃሽ ያሳድጉ")}
              </Button>
              <Button type="button" variant="ghost" onClick={onDone}>
                {t("Close", "ዝጋ")}
              </Button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
