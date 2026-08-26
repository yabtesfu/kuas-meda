"use client";

import Link from "next/link";
import { useActionState, useMemo, useState, useTransition } from "react";
import {
  UserPlus,
  Check,
  X,
  Pause,
  Play,
  ShieldAlert,
  Loader2,
  AlertCircle,
  CheckCircle2,
  ArrowUpRight,
  ChevronRight,
  MoreHorizontal,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard-shell";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Reveal } from "@/components/reveal";
import { Stars } from "@/components/admin/profile-media";
import { OperatorStatusBadge } from "@/components/status-badges";
import { adminNav } from "@/lib/nav";
import { useT } from "@/lib/i18n";
import { cn, formatShortDate, initials } from "@/lib/utils";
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

/** "Waiting for approval" is a status, not a place, but it filters like one. */
const PENDING_KEY = "__pending__";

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
  const [filter, setFilter] = useState<string>("all");

  const pendingCount = operators.filter(
    (o) => o.profile.operator_status === "pending",
  ).length;

  // Only sub cities that actually have an operator get a chip: filtering by
  // an empty one teaches the admin nothing.
  const subCities = useMemo(() => {
    const seen = new Map<string, number>();
    for (const o of operators) {
      const key = o.profile.operator_sub_city;
      if (!key) continue;
      seen.set(key, (seen.get(key) ?? 0) + 1);
    }
    return [...seen.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [operators]);

  const shown = useMemo(() => {
    if (filter === "all") return operators;
    if (filter === PENDING_KEY) {
      return operators.filter((o) => o.profile.operator_status === "pending");
    }
    return operators.filter((o) => o.profile.operator_sub_city === filter);
  }, [operators, filter]);

  return (
    <DashboardShell
      title={t("Field operators", "የሜዳ አንቀሳቃሾች")}
      description={t(
        "Operators never sign up: you create their login here, approve them, then assign their fields.",
        "አንቀሳቃሾች ራሳቸው አይመዘገቡም፣ መለያቸውን እዚህ ይፈጥራሉ፣ ያጸድቃሉ፣ ከዚያም ሜዳዎቻቸውን ይመድባሉ።",
      )}
      nav={adminNav}
      allow={["admin"]}
      actions={
        <Button
          onClick={() => setShowCreate((v) => !v)}
          className="shadow-[0_10px_22px_-12px_rgba(22,163,74,0.7)]"
        >
          <UserPlus />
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

      {/* Filter chips */}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <FilterChip
          active={filter === "all"}
          count={operators.length}
          onClick={() => setFilter("all")}
        >
          {t("All operators", "ሁሉም")}
        </FilterChip>
        {pendingCount > 0 && (
          <FilterChip
            active={filter === PENDING_KEY}
            count={pendingCount}
            tone="warning"
            onClick={() => setFilter(PENDING_KEY)}
          >
            {t("Waiting for approval", "ማጽደቅ በመጠበቅ ላይ")}
          </FilterChip>
        )}
        {subCities.map(([city, count]) => (
          <FilterChip
            key={city}
            active={filter === city}
            count={count}
            onClick={() => setFilter(city)}
          >
            {city}
          </FilterChip>
        ))}
      </div>

      {shown.length > 0 ? (
        <div className="mt-5 grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(288px,1fr))]">
          {shown.map((row, i) => (
            <Reveal
              key={row.profile.id}
              className="reveal-pop"
              delay={Math.min(i * 45, 270)}
            >
              <OperatorCard row={row} />
            </Reveal>
          ))}
        </div>
      ) : (
        <div className="mt-5 rounded-2xl border border-dashed border-border p-10 text-center">
          <p className="font-semibold">
            {filter === "all"
              ? t("No field operators yet", "እስካሁን የሜዳ አንቀሳቃሽ የለም")
              : t("No operators here", "እዚህ አንቀሳቃሽ የለም")}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {filter === "all"
              ? t(
                  "Create the first operator login, then assign a field to them.",
                  "የመጀመሪያውን የአንቀሳቃሽ መለያ ይፍጠሩ፣ ከዚያም ሜዳ ይመድቡላቸው።",
                )
              : t(
                  "Try another filter, or create an operator for this area.",
                  "ሌላ ማጣሪያ ይሞክሩ፣ ወይም ለዚህ አካባቢ አንቀሳቃሽ ይፍጠሩ።",
                )}
          </p>
        </div>
      )}
    </DashboardShell>
  );
}

function FilterChip({
  active,
  count,
  tone,
  onClick,
  children,
}: {
  active: boolean;
  count: number;
  tone?: "warning";
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "rounded-full border border-border bg-card px-3.5 py-1.5 text-[0.8rem] font-semibold text-muted-foreground transition-colors hover:text-foreground",
        tone === "warning" && !active && "text-amber-700 dark:text-amber-300",
        active &&
          "border-transparent bg-[rgba(34,197,94,0.12)] text-pitch-dark shadow-[inset_0_0_0_1px_rgba(34,197,94,0.25)] dark:bg-[rgba(34,197,94,0.16)] dark:text-[#4ade80]",
      )}
    >
      {children} ({count})
    </button>
  );
}

// --- One operator ----------------------------------------------------------

function OperatorCard({ row }: { row: OperatorRow }) {
  const t = useT();
  const [busy, startTransition] = useTransition();
  const [showActions, setShowActions] = useState(false);
  const {
    profile,
    fields,
    avgScore,
    reviewCount,
    openReports,
    openSlots,
    totalSlots,
  } = row;

  // "if the field operator gets a bad review every single time, the admin will
  // take charge and investigate" — surface that instead of burying it.
  const needsReview = reviewCount >= 3 && avgScore > 0 && avgScore < 3;

  return (
    <Card
      className={cn(
        "admin-card flex h-full flex-col overflow-hidden p-4 sm:p-[1.15rem]",
        needsReview && "border-red-300 dark:border-red-500/40",
      )}
    >
      {/* Identity: the whole block opens their public profile. */}
      <div className="flex items-center gap-2.5">
        <Link
          href={`/dashboard/admin/operators/${profile.id}`}
          className="group flex min-w-0 flex-1 items-center gap-2.5"
        >
          {profile.avatar_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={profile.avatar_url}
              alt=""
              className="h-[42px] w-[42px] shrink-0 rounded-full object-cover"
            />
          ) : (
            <span className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#3BBE74] to-[#149049] text-[0.9rem] font-bold text-white">
              {initials(profile.full_name)}
            </span>
          )}
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[0.95rem] font-bold tracking-tight group-hover:text-pitch">
              {profile.full_name}
            </span>
            <span className="mt-0.5 flex items-center gap-1.5">
              <OperatorStatusBadge status={profile.operator_status} />
              {openReports > 0 && (
                <Badge variant="danger" className="gap-1">
                  <ShieldAlert className="h-3 w-3" />
                  {openReports}
                </Badge>
              )}
            </span>
          </span>
          <ChevronRight className="admin-card__icon h-4 w-4 shrink-0 text-muted-foreground" />
        </Link>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => setShowActions((v) => !v)}
          aria-expanded={showActions}
          aria-label={t("Operator actions", "የአንቀሳቃሽ እርምጃዎች")}
          className="h-8 w-8 shrink-0 text-muted-foreground"
        >
          <MoreHorizontal />
        </Button>
      </div>

      {/* Facts */}
      <dl className="mt-3.5 grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-[0.8rem]">
        <dt className="text-muted-foreground">{t("Sub city", "ክፍለ ከተማ")}</dt>
        <dd className="truncate font-semibold">
          {profile.operator_sub_city ?? t("Not set", "አልተዘጋጀም")}
        </dd>
        <dt className="text-muted-foreground">{t("Phone", "ስልክ")}</dt>
        <dd className="truncate font-semibold">
          {profile.phone_number ?? t("Not set", "አልተዘጋጀም")}
        </dd>
        <dt className="text-muted-foreground">{t("Started", "የጀመሩት")}</dt>
        <dd className="truncate font-semibold">
          {formatShortDate(profile.created_at)}
        </dd>
        <dt className="text-muted-foreground">{t("Fields", "ሜዳዎች")}</dt>
        <dd className="flex min-w-0 items-center gap-2">
          <span className="font-semibold">{fields.length}</span>
          {fields.length > 0 && totalSlots > 0 && (
            <Badge variant={openSlots === 0 ? "navy" : "default"}>
              {openSlots === 0
                ? t("All booked", "ሁሉም ተይዘዋል")
                : t(`${openSlots} open`, `${openSlots} ክፍት`)}
            </Badge>
          )}
        </dd>
      </dl>

      {/* Reputation */}
      <div className="mt-3.5 flex items-center gap-2 border-t border-border pt-3">
        <Stars score={avgScore} />
        {reviewCount > 0 ? (
          <>
            <span className="text-[0.8rem] font-bold">{avgScore.toFixed(1)}</span>
            <span className="text-[0.72rem] text-muted-foreground">
              {t(
                `${reviewCount} review${reviewCount > 1 ? "s" : ""}`,
                `${reviewCount} ግምገማዎች`,
              )}
            </span>
          </>
        ) : (
          <span className="text-[0.72rem] text-muted-foreground">
            {t("No reviews yet", "እስካሁን ግምገማ የለም")}
          </span>
        )}
      </div>

      {needsReview && (
        <p className="mt-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {t(
            "Consistently rated below 3. Worth investigating.",
            "ያለማቋረጥ ከ3 በታች ደረጃ አለው። መመርመር ተገቢ ነው።",
          )}
        </p>
      )}

      {showActions && (
        <div className="mt-3 flex flex-wrap gap-1.5 border-t border-border pt-3">
          {profile.operator_status !== "approved" && (
            <Button
              size="sm"
              disabled={busy}
              onClick={() =>
                startTransition(() => setOperatorStatus(profile.id, "approved"))
              }
            >
              <Check /> {t("Approve", "አጽድቅ")}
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
              <X /> {t("Reject", "አትቀበል")}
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
              <Pause /> {t("Suspend", "አግድ")}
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
              <Play /> {t("Reinstate", "መልስ")}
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
          {busy && <Loader2 className="h-4 w-4 animate-spin self-center" />}
        </div>
      )}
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
                <Label htmlFor="op-sub">{t("Sub city they cover", "የሚሸፍኑት ክፍለ ከተማ")}</Label>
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
                {t("Sub city they cover", "የሚሸፍኑት ክፍለ ከተማ")}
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
