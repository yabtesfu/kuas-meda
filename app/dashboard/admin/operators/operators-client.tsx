"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState, useTransition } from "react";
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Mail,
  MapPin,
  MoreHorizontal,
  Pause,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { DisplayTitle } from "@/components/display-title";
import { PhoneInput } from "@/components/phone-input";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectMenu } from "@/components/ui/select-menu";
import { Badge } from "@/components/ui/badge";
import { Reveal } from "@/components/reveal";
import { Stars } from "@/components/admin/profile-media";
import { OperatorStatusBadge } from "@/components/status-badges";
import { useT } from "@/lib/i18n";
import { cn, formatShortDate, initials } from "@/lib/utils";
import { SUB_CITIES } from "@/types/database";
import type { FieldCoverage, OperatorRow } from "@/lib/data/admin";
import {
  createOperator,
  promoteToOperator,
  setOperatorStatus,
  demoteOperator,
  type OperatorAddedState,
} from "../actions";

const INITIAL: OperatorAddedState = { ok: false };

/** "Waiting for approval" is a status, not a place, but it filters like one. */
const PENDING_KEY = "__pending__";

/** A player who could be promoted, with where the note about it would go. */
type Promotable = { id: string; name: string; email: string | null };

export default function OperatorsClient({
  operators,
  promotable,
  coverage,
  adminApiReady,
}: {
  operators: OperatorRow[];
  promotable: Promotable[];
  coverage: FieldCoverage;
  adminApiReady: boolean;
}) {
  const t = useT();
  const [showCreate, setShowCreate] = useState(false);
  const [filter, setFilter] = useState<string>("all");

  const pendingCount = operators.filter(
    (o) => o.profile.operator_status === "pending",
  ).length;

  // Only sub cities that actually have an operator get a chip and a bar:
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

  const slots = operators.reduce((sum, o) => sum + o.totalSlots, 0);

  return (
    <div className="grid items-start gap-8 py-6 xl:grid-cols-[minmax(0,1fr)_330px]">
      <div className="min-w-0">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <DisplayTitle
              as="h1"
              text={t("Field operators", "የሜዳ አንቀሳቃሾች")}
              className="text-[length:clamp(2.1rem,3.2vw,2.8rem)] leading-[1.1]"
            />
            <p className="mt-2 max-w-[46ch] text-sm text-muted-foreground">
              {t(
                "Operators never sign up: you create their login here, approve them, then assign their fields.",
                "አንቀሳቃሾች ራሳቸው አይመዘገቡም፣ መለያቸውን እዚህ ይፈጥራሉ፣ ያጸድቃሉ፣ ከዚያም ሜዳዎቻቸውን ይመድባሉ።",
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="km-btn km-btn-split"
          >
            {t("Create operator", "አንቀሳቃሽ ይፍጠሩ")}
            <span className="km-chip">
              <ArrowRight className="h-4 w-4" />
            </span>
          </button>
        </div>

        <div className="mt-7 grid gap-5 [grid-template-columns:repeat(auto-fit,minmax(270px,1fr))]">
          <Reveal className="reveal-rise">
            <SubCityChart subCities={subCities} />
          </Reveal>
          <Reveal delay={120} className="reveal-rise">
            <CoverageCard coverage={coverage} />
          </Reveal>
        </div>

        {/* Filter chips */}
        <div className="mt-7 flex flex-wrap items-center gap-2">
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
          <div className="mt-5 grid gap-5 [grid-template-columns:repeat(auto-fill,minmax(280px,1fr))]">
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
      </div>

      <Reveal as="aside" delay={150} className="reveal-rise xl:sticky xl:top-6">
        <WhatOperatorsDo
          subCities={subCities.map(([city]) => city)}
          slots={slots}
        />
      </Reveal>

      {showCreate && (
        <AddOperatorDialog
          adminApiReady={adminApiReady}
          promotable={promotable}
          onClose={() => setShowCreate(false)}
        />
      )}
    </div>
  );
}

// --- Charts ----------------------------------------------------------------

function ChartHead({
  icon: Icon,
  tone,
  title,
  micro,
}: {
  icon: typeof MapPin;
  tone: string;
  title: string;
  micro: string;
}) {
  return (
    <div className="flex items-center gap-2.5">
      <span
        className={cn(
          "admin-card__icon grid h-[2.7rem] w-[2.7rem] shrink-0 place-items-center rounded-[0.8rem]",
          tone,
        )}
      >
        <Icon className="h-[21px] w-[21px]" />
      </span>
      <div>
        <p className="text-[1.05rem] font-extrabold tracking-tight">{title}</p>
        <p className="mt-0.5 text-[0.72rem] font-bold uppercase tracking-[0.12em] text-muted-foreground">
          {micro}
        </p>
      </div>
    </div>
  );
}

function SubCityChart({ subCities }: { subCities: [string, number][] }) {
  const t = useT();
  const peak = Math.max(0, ...subCities.map(([, n]) => n));
  // At most five grid lines; a taller axis rounds up to a multiple of four.
  const top = peak <= 3 ? 3 : peak <= 5 ? peak : Math.ceil(peak / 4) * 4;
  const lines = top <= 5 ? top : 4;
  const tallest = subCities.findIndex(([, n]) => n === peak && n > 0);

  return (
    <Card className="admin-card h-full p-5">
      <ChartHead
        icon={MapPin}
        tone="bg-[rgba(249,141,7,0.16)] text-[#F98D07]"
        title={t("Operators by sub city", "አንቀሳቃሾች በክፍለ ከተማ")}
        micro={t("Coverage", "ሽፋን")}
      />
      <p className="mt-3.5 flex items-center gap-1.5 text-[0.7rem] font-semibold text-muted-foreground">
        <span className="h-2 w-2 rounded-full bg-[#FA9F1B]" />
        {t("Operators", "አንቀሳቃሾች")}
      </p>

      {subCities.length === 0 ? (
        <p className="mt-6 text-sm text-muted-foreground">
          {t("No operators to chart yet.", "እስካሁን የሚታይ አንቀሳቃሽ የለም።")}
        </p>
      ) : (
        <>
          <div className="relative ml-5 mt-4 h-[150px]">
            {Array.from({ length: lines + 1 }, (_, i) => (
              <span
                key={i}
                style={{ top: `${(i / lines) * 100}%` }}
                className="absolute inset-x-0 border-t border-dashed border-border"
              >
                <span className="absolute -left-5 -translate-y-1/2 text-[0.62rem] text-muted-foreground">
                  {Math.round(top * (1 - i / lines))}
                </span>
              </span>
            ))}
            <div className="absolute inset-0 flex items-end gap-4 px-2">
              {subCities.map(([city, n], i) => (
                <div
                  key={city}
                  className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5"
                >
                  <span
                    className={cn(
                      "whitespace-nowrap rounded-lg border border-border bg-card px-2 py-0.5 text-[0.65rem] font-bold shadow-[0_6px_16px_-8px_rgba(8,13,24,0.35)] transition-opacity",
                      i !== tallest && "opacity-0 group-hover:opacity-100",
                    )}
                  >
                    {city} · {n}
                  </span>
                  <span
                    style={{ height: `${(n / top) * 100}%` }}
                    className="admin-bar-fill admin-bar-fill--up block w-full max-w-[34px] rounded-lg bg-gradient-to-b from-[#FFB63E] to-[#F98D07] transition-[filter] group-hover:brightness-110"
                  />
                </div>
              ))}
            </div>
          </div>
          <div className="ml-5 mt-1.5 flex gap-4 px-2">
            {subCities.map(([city]) => (
              <span
                key={city}
                className="min-w-0 flex-1 truncate text-center text-[0.68rem] font-semibold text-muted-foreground"
              >
                {city}
              </span>
            ))}
          </div>
        </>
      )}
    </Card>
  );
}

/** Twelve ticks fanned over a half circle, lit up to the covered share. */
function CoverageCard({ coverage }: { coverage: FieldCoverage }) {
  const t = useT();
  const total = coverage.operated + coverage.unassigned;
  const pct = total ? Math.round((coverage.operated / total) * 100) : 0;
  const lit = Math.round((pct / 100) * 12);

  return (
    <Card className="admin-card h-full p-5">
      <ChartHead
        icon={ShieldCheck}
        tone="bg-[rgba(139,92,246,0.16)] text-[#8b5cf6]"
        title={t("Field coverage", "የሜዳ ሽፋን")}
        micro={t("Operators vs fields", "አንቀሳቃሾች እና ሜዳዎች")}
      />
      <div
        role="img"
        aria-label={t(
          `${pct}% of fields have an operator`,
          `${pct}% ሜዳዎች አንቀሳቃሽ አላቸው`,
        )}
        className="relative mt-4 h-[125px]"
      >
        {Array.from({ length: 12 }, (_, i) => (
          <span
            key={i}
            style={{
              transform: `rotate(${-88 + i * (176 / 11)}deg) translateY(-68px)`,
            }}
            className={cn(
              "absolute bottom-3 left-[calc(50%-6px)] h-[30px] w-3 rounded-[7px]",
              i < lit ? "bg-[#FA9F1B]" : "bg-muted",
            )}
          />
        ))}
        <div className="absolute inset-x-0 bottom-0 text-center">
          <p className="text-[1.55rem] font-extrabold tracking-tight">{pct}%</p>
          <p className="mt-0.5 text-[0.68rem] text-muted-foreground">
            {t("Fields with an operator", "አንቀሳቃሽ ያላቸው ሜዳዎች")}
          </p>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <div className="rounded-[0.6rem] bg-muted px-3 py-2.5">
          <p className="text-[0.68rem] text-muted-foreground">
            {t("Fields operated", "የሚንቀሳቀሱ ሜዳዎች")}
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[0.95rem] font-extrabold">
            {coverage.operated}
            {coverage.operatedThisMonth > 0 && (
              <span className="inline-flex items-center text-[0.68rem] font-bold text-emerald-600 dark:text-emerald-400">
                <ArrowUpRight className="h-3 w-3" />
                {t(
                  `+${coverage.operatedThisMonth} this month`,
                  `+${coverage.operatedThisMonth} በዚህ ወር`,
                )}
              </span>
            )}
          </p>
        </div>
        <Link
          href="/dashboard/admin/fields"
          className="rounded-[0.6rem] bg-muted px-3 py-2.5 transition-colors hover:bg-[var(--pk-hover)]"
        >
          <p className="text-[0.68rem] text-muted-foreground">
            {t("Unassigned fields", "ያልተመደቡ ሜዳዎች")}
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[0.95rem] font-extrabold">
            {coverage.unassigned}
            {coverage.unassigned > 0 && (
              <span className="text-[0.68rem] font-bold text-amber-600 dark:text-amber-400">
                {coverage.unassigned === 1
                  ? t("needs an operator", "አንቀሳቃሽ ያስፈልገዋል")
                  : t("need an operator", "አንቀሳቃሽ ያስፈልጋቸዋል")}
              </span>
            )}
          </p>
        </Link>
      </div>
    </Card>
  );
}

// --- The side card ---------------------------------------------------------

function WhatOperatorsDo({
  subCities,
  slots,
}: {
  subCities: string[];
  slots: number;
}) {
  const t = useT();
  const features: { icon: typeof MapPin; title: string; body: string }[] = [
    {
      icon: MapPin,
      title:
        subCities.length === 1
          ? t("1 sub city covered", "1 ክፍለ ከተማ ተሸፍኗል")
          : t(
              `${subCities.length} sub cities covered`,
              `${subCities.length} ክፍለ ከተሞች ተሸፍነዋል`,
            ),
      body:
        subCities.length > 0
          ? t(
              `${subCities.slice(0, 4).join(", ")}${subCities.length > 4 ? " and more" : ""}: each with an operator of its own.`,
              `${subCities.slice(0, 4).join("፣ ")}${subCities.length > 4 ? " እና ሌሎች" : ""}፣ እያንዳንዳቸው የራሳቸው አንቀሳቃሽ አላቸው።`,
            )
          : t(
              "Every sub city gets an operator of its own.",
              "እያንዳንዱ ክፍለ ከተማ የራሱን አንቀሳቃሽ ያገኛል።",
            ),
    },
    {
      icon: CalendarDays,
      title: t(`${slots} slots published`, `${slots} የሰዓት ክፍተቶች ወጥተዋል`),
      body: t(
        "Operators post availability before every week begins.",
        "አንቀሳቃሾች ከሳምንቱ መጀመሪያ በፊት ክፍት ሰዓቶችን ያወጣሉ።",
      ),
    },
    {
      icon: ShieldCheck,
      title: t("100% admin approved", "100% በአስተዳዳሪ የጸደቀ"),
      body: t(
        "Operators never sign up: every login is created here.",
        "አንቀሳቃሾች ራሳቸው አይመዘገቡም፣ እያንዳንዱ መለያ እዚህ ይፈጠራል።",
      ),
    },
    {
      icon: Users,
      title: t("Dues tracked per player", "ክፍያ በተጫዋች ይከታተላል"),
      body: t(
        "Even when a group pays whole, each player is tracked separately.",
        "ቡድን በሙሉ ቢከፍልም እያንዳንዱ ተጫዋች ለብቻ ይከታተላል።",
      ),
    },
  ];

  return (
    <div className="relative overflow-hidden rounded-[1.25rem] border border-white/10 text-white shadow-[0_24px_60px_-24px_rgba(8,13,24,0.6)] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1 motion-reduce:transform-none">
      {/* The house photo wash: muted picture, green tint, dark scrim. */}
      <Image
        src="/landing-page-assets/cta-huddle-1280.webp"
        alt=""
        fill
        sizes="(min-width: 1280px) 330px, 100vw"
        className="object-cover [filter:saturate(0.72)_brightness(0.8)_contrast(1.08)]"
      />
      <span aria-hidden className="absolute inset-0 bg-[#1c7a44] opacity-50 mix-blend-soft-light" />
      <span
        aria-hidden
        className="absolute inset-0 bg-gradient-to-b from-[rgba(8,13,24,0.62)] from-30% to-[rgba(8,13,24,0.5)]"
      />
      <div className="relative flex flex-col px-6 pb-8 pt-10">
        <DisplayTitle
          as="h2"
          text={t("What operators do", "አንቀሳቃሾች ምን ይሰራሉ")}
          className="text-center text-[1.5rem] leading-[1.15] text-white"
        />
        <p className="mt-3.5 text-center text-[0.88rem] leading-relaxed text-white/85">
          {t(
            "Admins appoint every operator, so no slot is settled by shouting. Operators publish availability, approve requests, and track each player's dues separately.",
            "አስተዳዳሪዎች እያንዳንዱን አንቀሳቃሽ ይሾማሉ፣ ስለዚህ ማንም ቦታ በጩኸት አይወሰንም። አንቀሳቃሾች ክፍት ሰዓቶችን ያወጣሉ፣ ጥያቄዎችን ያጸድቃሉ፣ የእያንዳንዱን ተጫዋች ክፍያ ለብቻ ይከታተላሉ።",
          )}
        </p>
        <div className="mt-8 grid grid-cols-2 gap-x-5 gap-y-6 sm:grid-cols-4 xl:grid-cols-2">
          {features.map((f) => (
            <div key={f.title} className="group">
              <span className="grid h-12 w-12 place-items-center rounded-full bg-white/15 transition-[transform,background-color] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-rotate-6 group-hover:scale-110 group-hover:bg-[rgba(74,222,128,0.3)] motion-reduce:transform-none">
                <f.icon className="h-[19px] w-[19px]" />
              </span>
              <p className="mt-3 text-base font-extrabold leading-tight">{f.title}</p>
              <p className="mt-1.5 text-[0.78rem] leading-normal text-white/80">
                {f.body}
              </p>
            </div>
          ))}
        </div>
        <Link
          href="/dashboard/admin/fields"
          className="km-btn km-btn-split mt-9 self-center"
        >
          {t("View fields", "ሜዳዎችን ይመልከቱ")}
          <span className="km-chip">
            <ArrowUpRight className="h-4 w-4" />
          </span>
        </Link>
      </div>
    </div>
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
  // take charge and investigate", surface that instead of burying it.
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

// --- Add a field operator ---------------------------------------------------

/** Ten characters, leaving out the ones that read alike (0 O, 1 l I). */
function temporaryPassword() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  const picks = crypto.getRandomValues(new Uint32Array(10));
  return Array.from(picks, (n) => chars[n % chars.length]).join("");
}

function AddOperatorDialog({
  adminApiReady,
  promotable,
  onClose,
}: {
  adminApiReady: boolean;
  promotable: Promotable[];
  onClose: () => void;
}) {
  const t = useT();
  const [mode, setMode] = useState<"create" | "promote">(
    adminApiReady ? "create" : "promote",
  );
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState(temporaryPassword);
  const [userId, setUserId] = useState("");
  const [subCity, setSubCity] = useState<string>("Bole");
  const [result, setResult] = useState<OperatorAddedState>(INITIAL);
  const [pending, startTransition] = useTransition();

  const creating = mode === "create";
  const player = promotable.find((p) => p.id === userId);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !pending) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, pending]);

  const steps = [
    t("Operator", "አንቀሳቃሽ"),
    creating ? t("Login", "መግቢያ") : t("Account", "መለያ"),
    t("Coverage", "ሽፋን"),
    t("Complete", "ተጠናቋል"),
  ];

  const canNext =
    step === 0
      ? creating
        ? adminApiReady && name.trim() !== ""
        : userId !== ""
      : step === 1 && creating
        ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) && password.length >= 8
        : true;

  function submit() {
    const data = new FormData();
    data.set("operator_sub_city", subCity);
    if (creating) {
      data.set("full_name", name);
      data.set("phone_number", phone);
      data.set("email", email);
      data.set("password", password);
    } else {
      data.set("user_id", userId);
    }
    setResult(INITIAL);
    startTransition(async () => {
      const next = await (creating ? createOperator : promoteToOperator)(INITIAL, data);
      setResult(next);
      if (next.ok) setStep(3);
    });
  }

  const label = "text-[0.8rem] text-pitch-dark dark:text-[#4ade80]";
  const hint = "mt-2.5 text-[0.78rem] leading-normal text-muted-foreground";

  return (
    <div
      className="admin-overlay fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-[rgba(11,18,32,0.55)] p-4 backdrop-blur-[6px]"
      onClick={() => !pending && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("Add a field operator", "የሜዳ አንቀሳቃሽ ያክሉ")}
        onClick={(e) => e.stopPropagation()}
        className="admin-overlay__panel my-auto w-full max-w-[620px] rounded-[1.25rem] border border-border bg-card p-5 shadow-[0_24px_60px_-20px_rgba(8,13,24,0.5)] sm:px-8 sm:py-7"
      >
        <div className="flex items-start justify-between gap-4">
          <h2 className="text-[1.15rem] font-extrabold tracking-tight">
            {t("Add a field operator", "የሜዳ አንቀሳቃሽ ያክሉ")}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={pending}
            aria-label={t("Close", "ዝጋ")}
            className="rounded-full p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="h-[18px] w-[18px]" />
          </button>
        </div>

        <ol className="mt-5 flex items-start">
          {steps.map((text, i) => {
            const done = i < step;
            const active = i === step;
            return (
              <li
                key={text}
                aria-current={active ? "step" : undefined}
                className={cn("flex items-start", i > 0 && "flex-1")}
              >
                {i > 0 && (
                  <span
                    className={cn(
                      "mt-[15px] h-0.5 flex-1 transition-colors",
                      i <= step ? "bg-pitch" : "bg-border",
                    )}
                  />
                )}
                <span className="flex w-[4.4rem] shrink-0 flex-col items-center gap-1.5 sm:w-[5.25rem]">
                  <span
                    className={cn(
                      "grid h-8 w-8 place-items-center rounded-full border-2 text-[0.8rem] font-extrabold transition-colors",
                      done && "border-pitch bg-pitch text-white",
                      active && "border-pitch text-pitch-dark dark:text-[#4ade80]",
                      !done && !active && "border-border text-muted-foreground",
                    )}
                  >
                    {done ? <Check className="h-[15px] w-[15px]" /> : i + 1}
                  </span>
                  <span
                    className={cn(
                      "text-center text-[0.62rem] font-bold uppercase tracking-[0.1em]",
                      active
                        ? "text-pitch-dark dark:text-[#4ade80]"
                        : "text-muted-foreground",
                    )}
                  >
                    {text}
                  </span>
                </span>
              </li>
            );
          })}
        </ol>

        <div className="mt-6 min-h-[250px]">
          {result.error && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{result.error}</span>
            </div>
          )}

          {step === 0 && (
            <>
              <div className="inline-flex gap-1 rounded-full border border-border bg-muted p-1">
                {(
                  [
                    ["create", t("New login", "አዲስ መለያ")],
                    ["promote", t("Promote a user", "ተጠቃሚ ያሳድጉ")],
                  ] as const
                ).map(([key, text]) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={mode === key}
                    onClick={() => setMode(key)}
                    className={cn(
                      "rounded-full px-4 py-2 font-heavy text-[0.72rem] font-black uppercase tracking-[0.06em] transition-colors",
                      mode === key
                        ? "bg-[#16290f] text-[#4ade80] shadow-[0_2px_8px_rgba(22,41,15,0.35)]"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {text}
                  </button>
                ))}
              </div>

              {creating ? (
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
                  <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    <div>
                      <Label htmlFor="op-name" className={label}>
                        {t("Full name", "ሙሉ ስም")}
                      </Label>
                      <Input
                        id="op-name"
                        autoFocus
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                      />
                    </div>
                    <div>
                      <Label htmlFor="op-phone" className={label}>
                        {t("Phone number", "ስልክ ቁጥር")}
                      </Label>
                      <PhoneInput id="op-phone" defaultValue={phone} onChange={setPhone} />
                    </div>
                  </div>
                  <p className={hint}>
                    {t(
                      "They get their own login. You will set the email and a temporary password next.",
                      "የራሳቸው መለያ ያገኛሉ። ኢሜይሉንና ጊዜያዊ የይለፍ ቃሉን ቀጥሎ ያዘጋጃሉ።",
                    )}
                  </p>
                </>
              ) : (
                <div className="mt-5">
                  <Label htmlFor="promote-user" className={label}>
                    {t("Existing user", "ነባር ተጠቃሚ")}
                  </Label>
                  <SelectMenu
                    id="promote-user"
                    value={userId}
                    onChange={setUserId}
                    options={[
                      { value: "", label: t("Choose a player…", "ተጫዋች ይምረጡ…") },
                      ...promotable.map((p) => ({
                        value: p.id,
                        label: p.name,
                        hint: p.email ?? undefined,
                      })),
                    ]}
                  />
                  <p className={hint}>
                    {t(
                      "They keep the same login. Their role changes to field operator, pending your approval.",
                      "ተመሳሳይ መለያ ይይዛሉ። ሚናቸው ወደ ሜዳ አንቀሳቃሽ ይቀየራል፣ ማጽደቅዎን በመጠበቅ ላይ።",
                    )}
                  </p>
                </div>
              )}
            </>
          )}

          {step === 1 &&
            (creating ? (
              <>
                <div>
                  <Label htmlFor="op-email" className={label}>
                    {t("Email (their login)", "ኢሜይል (መግቢያቸው)")}
                  </Label>
                  <Input
                    id="op-email"
                    type="email"
                    autoFocus
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div className="mt-4">
                  <Label htmlFor="op-pass" className={label}>
                    {t("Temporary password", "ጊዜያዊ የይለፍ ቃል")}
                  </Label>
                  <div className="flex gap-2">
                    <Input
                      id="op-pass"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="off"
                      spellCheck={false}
                      className="font-mono"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      className="shrink-0"
                      onClick={() => setPassword(temporaryPassword())}
                    >
                      <RefreshCw />
                      {t("Generate", "ፍጠር")}
                    </Button>
                  </div>
                  <p className={hint}>
                    {t(
                      "At least 8 characters. We email it to them with their login, and they change it from their profile.",
                      "ቢያንስ 8 ቁምፊዎች። ከመግቢያቸው ጋር በኢሜይል እንልክላቸዋለን፣ ከመገለጫቸውም ይቀይሩታል።",
                    )}
                  </p>
                </div>
              </>
            ) : (
              <>
                <div className="rounded-xl border border-border bg-muted px-4 py-3.5">
                  <p className="text-[0.85rem] font-bold">
                    {t("They keep the same login", "ተመሳሳይ መለያ ይይዛሉ")}
                  </p>
                  <p className="mt-1.5 text-[0.8rem] leading-normal text-muted-foreground">
                    {t(
                      "No new password needed. Their role changes to field operator, pending your approval.",
                      "አዲስ የይለፍ ቃል አያስፈልግም። ሚናቸው ወደ ሜዳ አንቀሳቃሽ ይቀየራል፣ ማጽደቅዎን በመጠበቅ ላይ።",
                    )}
                  </p>
                </div>
                <p className="mt-4 flex items-center gap-2.5 text-[0.85rem] font-semibold">
                  <Mail className="h-4 w-4 shrink-0" />
                  <span className="min-w-0 break-all">
                    {player?.email ?? t("No email on file", "የተመዘገበ ኢሜይል የለም")}
                  </span>
                </p>
              </>
            ))}

          {step === 2 && (
            <>
              <Label htmlFor="op-sub" className={label}>
                {t("Sub city they cover", "የሚሸፍኑት ክፍለ ከተማ")}
              </Label>
              <SelectMenu
                id="op-sub"
                value={subCity}
                onChange={setSubCity}
                disabled={pending}
                options={SUB_CITIES.map((c) => ({ value: c, label: c }))}
              />
              <p className={hint}>
                {t(
                  "Players in this sub city will see their fields first.",
                  "በዚህ ክፍለ ከተማ ያሉ ተጫዋቾች ሜዳዎቻቸውን መጀመሪያ ያያሉ።",
                )}
              </p>
              <div className="mt-5 rounded-xl border border-border px-4 py-3.5">
                <p className="mb-2.5 text-[0.68rem] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                  {t("Review", "ይገምግሙ")}
                </p>
                <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-[0.82rem]">
                  <dt className="text-muted-foreground">{t("Full name", "ሙሉ ስም")}</dt>
                  <dd className="truncate font-semibold">
                    {creating ? name : player?.name}
                  </dd>
                  <dt className="text-muted-foreground">{t("Email", "ኢሜይል")}</dt>
                  <dd className="break-all font-semibold">
                    {(creating ? email : player?.email) ??
                      t("No email on file", "የተመዘገበ ኢሜይል የለም")}
                  </dd>
                  <dt className="text-muted-foreground">{t("Phone", "ስልክ")}</dt>
                  <dd className="font-semibold">
                    {creating
                      ? phone || t("Not set", "አልተዘጋጀም")
                      : t("On file", "በመዝገብ ላይ")}
                  </dd>
                  <dt className="text-muted-foreground">{t("Sub city", "ክፍለ ከተማ")}</dt>
                  <dd className="font-semibold">{subCity}</dd>
                </dl>
              </div>
            </>
          )}

          {step === 3 && (
            <div className="flex flex-col items-center px-2 pb-2 pt-6 text-center">
              <span className="grid h-14 w-14 place-items-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                <Check className="h-[26px] w-[26px]" />
              </span>
              <h3 className="mt-4 text-[1.1rem] font-extrabold">
                {creating
                  ? t("Operator created", "አንቀሳቃሽ ተፈጥሯል")
                  : t("Player promoted", "ተጫዋቹ አድጓል")}
              </h3>
              <p className="mt-2 max-w-[40ch] text-[0.85rem] leading-relaxed text-muted-foreground">
                {creating
                  ? t("They can log in now.", "አሁን መግባት ይችላሉ።")
                  : t(
                      "Their role is now field operator, pending your approval.",
                      "ሚናቸው አሁን የሜዳ አንቀሳቃሽ ነው፣ ማጽደቅዎን በመጠበቅ ላይ።",
                    )}{" "}
                {result.emailed &&
                  (creating
                    ? t("Their temporary login was sent to", "ጊዜያዊ መግቢያቸው ተልኳል ወደ")
                    : t("A note was sent to", "ማስታወሻ ተልኳል ወደ"))}{" "}
                {result.emailed && (
                  <strong className="break-all text-foreground">{result.email}</strong>
                )}
              </p>
              {!result.emailed && (
                <div className="mt-4 w-full rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-left text-[0.82rem] text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
                  <p className="flex items-start gap-2 font-semibold">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    {creating
                      ? t(
                          "The email could not be sent. Pass this login on yourself.",
                          "ኢሜይሉ ሊላክ አልቻለም። ይህን መግቢያ እራስዎ ያስተላልፉ።",
                        )
                      : t(
                          "No note could be emailed. Tell them yourself.",
                          "ማስታወሻ በኢሜይል ሊላክ አልቻለም። እራስዎ ይንገሯቸው።",
                        )}
                  </p>
                  {creating && (
                    <dl className="mt-2.5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 pl-6">
                      <dt>{t("Email", "ኢሜይል")}</dt>
                      <dd className="break-all font-semibold">{email}</dd>
                      <dt>{t("Password", "የይለፍ ቃል")}</dt>
                      <dd className="break-all font-mono font-semibold">{password}</dd>
                    </dl>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="mt-5 flex items-center justify-between gap-3 border-t border-border pt-5">
          {step === 0 && (
            <Button type="button" variant="ghost" onClick={onClose}>
              {t("Close", "ዝጋ")}
            </Button>
          )}
          {(step === 1 || step === 2) && (
            <Button
              type="button"
              variant="ghost"
              disabled={pending}
              onClick={() => setStep(step - 1)}
            >
              <ChevronLeft />
              {t("Back", "ተመለስ")}
            </Button>
          )}
          {step < 3 ? (
            <Button
              type="button"
              disabled={!canNext || pending}
              onClick={() => (step === 2 ? submit() : setStep(step + 1))}
              className="ml-auto"
            >
              {pending && <Loader2 className="animate-spin" />}
              {step < 2
                ? t("Continue", "ይቀጥሉ")
                : creating
                  ? t("Create operator", "አንቀሳቃሽ ይፍጠሩ")
                  : t("Promote to operator", "ወደ አንቀሳቃሽ ያሳድጉ")}
              {!pending && <ChevronRight />}
            </Button>
          ) : (
            <Button type="button" onClick={onClose} className="ml-auto">
              {t("Done", "ተጠናቋል")}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
