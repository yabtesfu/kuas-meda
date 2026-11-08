"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AtSign,
  BarChart3,
  Building2,
  CalendarClock,
  Camera,
  CheckCircle2,
  ChevronLeft,
  Clock3,
  Images,
  KeyRound,
  LayoutGrid,
  Loader2,
  Mail,
  Phone,
  Save,
  ShieldAlert,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { AvatarCropModal } from "@/components/avatar-crop";
import { PhoneInput } from "@/components/phone-input";
import { Reveal } from "@/components/reveal";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectMenu } from "@/components/ui/select-menu";
import { Textarea } from "@/components/ui/textarea";
import { AvatarLightbox } from "@/components/admin/profile-media";
import { useT } from "@/lib/i18n";
import { cn, formatShortDate, formatDateTime, initials } from "@/lib/utils";
import { USERNAME_COOLDOWN_DAYS } from "@/lib/auth/username-shared";
import { updateAvatar } from "@/app/profile/actions";
import type { AdminActivity, AdminStats } from "@/lib/data/admin";
import type { AvailabilityStatus, Profile } from "@/types/database";
import {
  signOutOtherSessions,
  updateAdminProfile,
  updateAdminPassword,
  type AccountState,
} from "./actions";

const INITIAL: AccountState = { ok: false };
const COOLDOWN_MS = USERNAME_COOLDOWN_DAYS * 24 * 60 * 60 * 1000;
/** The console session policy, as enforced in lib/auth/require-role. */
const MAX_SESSION_MS = 8 * 60 * 60 * 1000;

const WEEKDAYS: [string][] = [
  ["Sun"],
  ["Mon"],
  ["Tue"],
  ["Wed"],
  ["Thu"],
  ["Fri"],
  ["Sat"],
];

type View = "overview" | "activity" | "permissions" | "security";
type EditTab = "details" | "password";

export default function AdminProfileClient({
  profile,
  email,
  lastSignInAt,
  stats,
  actions,
  week,
  security,
  openEditor = false,
}: {
  profile: Profile;
  email: string;
  lastSignInAt: string | null;
  stats: AdminStats;
  /** This admin's latest actions, newest first. */
  actions: AdminActivity[];
  /** The last seven days, oldest first, with this admin's action count. */
  week: { key: string; count: number }[];
  security: { twoStep: boolean; passkeys: number };
  /** Land with the edit dialog already up, from the Settings menu item. */
  openEditor?: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const [view, setView] = useState<View>("overview");
  const [editing, setEditing] = useState<EditTab | null>(openEditor ? "details" : null);
  const [avatarOpen, setAvatarOpen] = useState(false);

  useEffect(() => {
    if (!openEditor) return;
    setEditing("details");
    router.replace("/dashboard/admin/profile", { scroll: false });
  }, [openEditor, router]);

  const availability = profile.availability ?? "available";
  const waiting =
    stats.pendingOperators + stats.pendingReports + stats.unassignedFields;

  const views: { key: View; label: string }[] = [
    { key: "overview", label: t("Overview") },
    { key: "activity", label: t("Activity") },
    { key: "permissions", label: t("Permissions") },
    { key: "security", label: t("Security") },
  ];

  const cells: { label: string; value: string; sub: string; tone: Tone }[] = [
    {
      label: t("Role and access"),
      value: t("Admin"),
      sub: t("Full platform access"),
      tone: "ok",
    },
    {
      label: t("Last sign in"),
      value: lastSignInAt ? formatDateTime(lastSignInAt) : t("Unknown"),
      sub: t(
        `Admin since ${formatShortDate(profile.created_at)}`,
      ),
      tone: "ok",
    },
    {
      label: t("Security"),
      value: security.twoStep
        ? t("Two step verification on")
        : t("Password only"),
      sub: t("Locks after 15 minutes idle"),
      tone: security.twoStep ? "ok" : "wait",
    },
    {
      label: t("Fields"),
      value: t(`${stats.availableFields} available`),
      sub: t(
        `${stats.unassignedFields} without an operator`,
      ),
      tone: stats.unassignedFields > 0 ? "wait" : "ok",
    },
    {
      label: t("Operators"),
      value: t(`${stats.operators} on the platform`),
      sub: t(
        `${stats.pendingOperators} pending approval`,
      ),
      tone: stats.pendingOperators > 0 ? "wait" : "ok",
    },
    {
      label: t("Disputes"),
      value: t(`${stats.pendingReports} open`),
      sub: t(`${stats.closedReports} ruled on`),
      tone: stats.pendingReports > 0 ? "alert" : "ok",
    },
  ];

  return (
    <>
      <Link
        href="/dashboard/admin"
        className="mb-4 inline-flex items-center gap-1 text-[0.85rem] font-bold text-muted-foreground transition-colors hover:text-[var(--pk-green)]"
      >
        <ChevronLeft className="h-4 w-4" />
        {t("Back to dashboard")}
      </Link>

      <div className="flex flex-col gap-5">
        {/* Identity */}
        <Reveal as="section" className="reveal-rise">
          <Card className="flex flex-col gap-5 p-5 sm:p-6 md:flex-row md:flex-wrap md:items-center">
            <span className="relative shrink-0 self-start">
              {profile.avatar_url ? (
                <button
                  type="button"
                  onClick={() => setAvatarOpen(true)}
                  aria-label={t("View profile photo")}
                  className="block rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={profile.avatar_url}
                    alt=""
                    className="h-[76px] w-[76px] rounded-full object-cover"
                  />
                </button>
              ) : (
                <span className="grid h-[76px] w-[76px] place-items-center rounded-full bg-gradient-to-br from-[#3BBE74] to-[#149049] text-2xl font-extrabold text-white shadow-[0_12px_28px_-12px_rgba(22,163,74,0.7)]">
                  {initials(profile.full_name)}
                </span>
              )}
              <span
                aria-hidden
                className={cn(
                  "absolute bottom-0.5 right-0.5 h-4 w-4 rounded-full border-[3px] border-card",
                  AVAILABILITY_TONE[availability],
                  availability === "available" && "ad-presence text-emerald-500",
                )}
              />
            </span>

            <div className="min-w-0 md:flex-1 md:basis-[220px]">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2">
                <h1 className="text-[1.6rem] font-extrabold leading-tight tracking-tight">
                  {profile.full_name}
                </h1>
                <span className="rounded-full border border-white/15 bg-navy px-2.5 py-0.5 text-[0.7rem] font-extrabold uppercase tracking-[0.06em] text-[#f4f7f5]">
                  {t("Admin")}
                </span>
                <AvailabilityPill status={availability} />
                <span className="rounded-full border border-border px-2.5 py-0.5 text-[0.72rem] font-bold text-muted-foreground">
                  {t("Full platform access")}
                </span>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1.5 text-[0.82rem] text-muted-foreground">
                <span className="inline-flex min-w-0 items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{email || t("No email")}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5 shrink-0" />
                  {profile.phone_number ?? t("No phone yet")}
                </span>
                {profile.username && (
                  <span className="inline-flex items-center gap-1.5">
                    <AtSign className="h-3.5 w-3.5 shrink-0" />
                    {profile.username}
                  </span>
                )}
              </div>
              {profile.bio?.trim() && (
                <p className="mt-2.5 max-w-[62ch] text-[0.86rem] leading-relaxed text-muted-foreground [text-wrap:pretty]">
                  {profile.bio.trim()}
                </p>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                onClick={() => setEditing("details")}
                className="shadow-[0_10px_22px_-12px_rgba(22,163,74,0.7)]"
              >
                {t("Edit profile")}
              </Button>
            </div>
          </Card>
        </Reveal>

        {/* What this account oversees, in one line. */}
        <Reveal as="section" delay={60} className="reveal-rise">
          <div
            className={cn(
              "flex items-start gap-3 rounded-2xl border px-4 py-3.5 sm:px-5",
              waiting > 0
                ? "border-amber-500/40 bg-amber-500/[0.06]"
                : "border-border bg-card",
            )}
          >
            <BarChart3
              className={cn(
                "mt-0.5 h-[18px] w-[18px] shrink-0",
                waiting > 0 ? "text-amber-700 dark:text-amber-400" : "text-[var(--pk-green)]",
              )}
            />
            <p className="text-[0.86rem] leading-normal [text-wrap:pretty]">
              <strong
                className={cn(
                  "mr-2.5 text-[0.7rem] font-extrabold uppercase tracking-[0.12em]",
                  waiting > 0 ? "text-amber-700 dark:text-amber-400" : "text-[var(--pk-green)]",
                )}
              >
                {t("Admin summary")}
              </strong>
              {t(
                `You manage ${count(stats.fields, "field")} and ${count(stats.operators, "field operator")}, with ${count(stats.pendingOperators, "operator request")} pending and ${count(stats.pendingReports, "dispute")} open.`,
              )}
            </p>
          </div>
        </Reveal>

        <Reveal as="section" delay={120} className="reveal-rise">
          <Card className="grid overflow-hidden sm:grid-cols-2 min-[900px]:grid-cols-3">
            {cells.map((cell, i) => (
              <div
                key={cell.label}
                style={{ animationDelay: `${150 + i * 50}ms` }}
                className="admin-row-in admin-row-in--x -ml-px -mt-px border-l border-t border-border px-5 py-4 transition-colors hover:bg-[var(--pk-hover)]"
              >
                <p className="flex items-center gap-2 text-[0.66rem] font-extrabold uppercase tracking-[0.12em] text-muted-foreground">
                  <span className={cn("h-2 w-2 rounded-full", TONE_DOT[cell.tone])} />
                  {cell.label}
                </p>
                <p className="mt-2 text-[1.05rem] font-extrabold">{cell.value}</p>
                <p className="mt-1 text-[0.76rem] text-muted-foreground">{cell.sub}</p>
              </div>
            ))}
          </Card>
        </Reveal>

        <div
          role="group"
          aria-label={t("Profile sections")}
          className="km-noscroll flex gap-1 overflow-x-auto border-b border-border"
        >
          {views.map((item) => (
            <button
              key={item.key}
              type="button"
              aria-pressed={view === item.key}
              onClick={() => setView(item.key)}
              className={cn(
                "-mb-px whitespace-nowrap border-b-2 px-4 py-3 text-sm font-bold outline-none transition-colors hover:text-[var(--pk-green)] focus-visible:text-[var(--pk-green)]",
                view === item.key
                  ? "border-[var(--pk-green)] text-[var(--pk-green)]"
                  : "border-transparent text-muted-foreground",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        {view === "overview" && (
          <OverviewView
            stats={stats}
            week={week}
            waiting={waiting}
            lastSignInAt={lastSignInAt}
            twoStep={security.twoStep}
          />
        )}
        {view === "activity" && <ActivityView actions={actions} />}
        {view === "permissions" && <PermissionsView />}
        {view === "security" && (
          <SecurityView
            email={email}
            lastSignInAt={lastSignInAt}
            security={security}
            onEdit={setEditing}
          />
        )}
      </div>

      {editing && (
        <EditProfileDialog
          profile={profile}
          initialTab={editing}
          onClose={() => setEditing(null)}
        />
      )}
      {avatarOpen && profile.avatar_url && (
        <AvatarLightbox
          url={profile.avatar_url}
          name={profile.full_name}
          onClose={() => setAvatarOpen(false)}
        />
      )}
    </>
  );
}

// ===========================================================================
// Shared bits
// ===========================================================================

type Tone = "ok" | "wait" | "alert" | "quiet";

/** "1 field", "12 fields". */
function count(n: number, noun: string) {
  return `${n} ${noun}${n === 1 ? "" : "s"}`;
}

/** Status colours: emerald is fine, amber is waiting, red needs a ruling. */
const TONE_DOT: Record<Tone, string> = {
  ok: "bg-emerald-500",
  wait: "bg-amber-500",
  alert: "bg-red-400",
  quiet: "bg-muted-foreground/40",
};

const AVAILABILITY_TONE: Record<AvailabilityStatus, string> = {
  available: "bg-emerald-500",
  busy: "bg-amber-500",
  away: "bg-muted-foreground",
};

function availabilityLabel(status: AvailabilityStatus) {
  if (status === "busy") return "Busy right now";
  if (status === "away") return "Away";
  return "Available for duty";
}

function AvailabilityPill({ status }: { status: AvailabilityStatus }) {
  const t = useT();
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[0.72rem] font-extrabold",
        status === "available" &&
          "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
        status === "busy" && "bg-amber-500/15 text-amber-700 dark:text-amber-300",
        status === "away" && "bg-muted text-muted-foreground",
      )}
    >
      <span className={cn("h-[7px] w-[7px] rounded-full", AVAILABILITY_TONE[status])} />
      {t(availabilityLabel(status))}
    </span>
  );
}

function Panel({
  icon: Icon,
  title,
  tone = "ok",
  delay,
  className,
  children,
}: {
  icon: typeof Users;
  title: string;
  tone?: "ok" | "wait";
  delay?: number;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Reveal as="section" delay={delay} className={cn("reveal-rise", className)}>
      <Card className="admin-card h-full p-5">
        <h2 className="mb-4 flex items-center gap-2.5 text-[1.02rem] font-bold">
          <span
            className={cn(
              "admin-card__icon grid h-[26px] w-[26px] place-items-center rounded-[0.55rem]",
              tone === "ok"
                ? "bg-[rgba(34,197,94,0.12)] text-[var(--pk-green)]"
                : "bg-amber-500/15 text-amber-700 dark:text-amber-400",
            )}
          >
            <Icon className="h-[15px] w-[15px]" />
          </span>
          {title}
        </h2>
        {children}
      </Card>
    </Reveal>
  );
}

function Row({
  tone,
  label,
  value,
  index,
}: {
  tone: Tone;
  label: string;
  value: string;
  index: number;
}) {
  return (
    <div
      style={{ animationDelay: `${200 + index * 60}ms` }}
      className="admin-row-in admin-row-in--x flex items-center gap-3 py-2.5"
    >
      <span className={cn("h-2 w-2 shrink-0 rounded-full", TONE_DOT[tone])} />
      <span className="min-w-0 flex-1 text-[0.85rem] font-semibold">{label}</span>
      <span className="text-right text-[0.76rem] text-muted-foreground">{value}</span>
    </div>
  );
}

// ===========================================================================
// Overview
// ===========================================================================

function OverviewView({
  stats,
  week,
  waiting,
  lastSignInAt,
  twoStep,
}: {
  stats: AdminStats;
  week: { key: string; count: number }[];
  waiting: number;
  lastSignInAt: string | null;
  twoStep: boolean;
}) {
  const t = useT();
  const peak = Math.max(...week.map((d) => d.count));
  const total = week.reduce((sum, d) => sum + d.count, 0);
  const busiest = week.find((d) => d.count === peak);
  const dayName = (key: string) =>
    WEEKDAYS[new Date(`${key}T00:00:00Z`).getUTCDay()];

  const attention: { label: string; count: number; color: string; href: string }[] = [
    {
      label: t("Pending operators"),
      count: stats.pendingOperators,
      color: "#f59e0b",
      href: "/dashboard/admin/operators",
    },
    {
      label: t("Open disputes"),
      count: stats.pendingReports,
      color: "#f87171",
      href: "/dashboard/admin/reports",
    },
    {
      label: t("Fields without operators"),
      count: stats.unassignedFields,
      color: "#fcd34d",
      href: "/dashboard/admin/fields",
    },
  ];

  const workload = [
    { label: t("Fields"), count: stats.fields },
    { label: t("Operators"), count: stats.operators },
    { label: t("Bookings"), count: stats.bookings },
    {
      label: t("Disputes"),
      count: stats.pendingReports + stats.closedReports,
    },
  ];

  const signedIn = lastSignInAt ? Date.parse(lastSignInAt) : NaN;

  return (
    <div className="grid gap-5 min-[1200px]:grid-cols-2">
      <Panel icon={BarChart3} title={t("Your activity")}>
        <div className="flex h-[150px] items-end gap-3 px-1">
          {week.map((day, i) => {
            const [en] = dayName(day.key);
            return (
              <div
                key={day.key}
                className="flex h-full flex-1 flex-col items-center justify-end gap-1.5"
              >
                <span className="text-[0.68rem] font-bold text-muted-foreground">
                  {day.count}
                </span>
                <div
                  style={{
                    height: `${Math.max(6, peak ? (day.count / peak) * 100 : 0)}%`,
                    animationDelay: `${300 + i * 70}ms`,
                  }}
                  className={cn(
                    "admin-bar-fill admin-bar-fill--up w-full max-w-[34px] rounded-t-md",
                    peak > 0 && day.count === peak
                      ? "bg-gradient-to-b from-[#4ade80] to-[#16a34a]"
                      : "bg-[rgba(34,197,94,0.35)]",
                  )}
                />
                <span className="text-[0.68rem] text-muted-foreground">{t(en)}</span>
              </div>
            );
          })}
        </div>
        <p className="mt-4 rounded-xl bg-muted/60 px-3.5 py-2.5 text-[0.78rem] text-muted-foreground">
          <strong className="text-foreground">{t("Insight:")}</strong>{" "}
          {total > 0 && busiest
            ? t(
                `${total} actions in the last seven days, most of them on ${dayName(busiest.key)[0]}.`,
              )
            : t(
                "No fields registered, disputes ruled on or accounts banned in the last seven days.",
              )}
        </p>
      </Panel>

      <Panel
        icon={AlertCircle}
        tone="wait"
        delay={60}
        title={t("Platform attention")}
      >
        <div className="flex flex-wrap items-center gap-6">
          <AttentionRing parts={attention} total={waiting} />
          <div className="flex min-w-[180px] flex-1 flex-col gap-2">
            {attention.map((item, i) => (
              <Link
                key={item.href}
                href={item.href}
                style={{ animationDelay: `${260 + i * 70}ms` }}
                className="admin-row-in admin-row-in--x flex items-center gap-2.5 rounded-[0.65rem] bg-muted/50 px-3 py-2 transition-colors hover:bg-[var(--pk-hover)]"
              >
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ background: item.color }}
                />
                <span className="flex-1 text-[0.82rem] font-semibold">{item.label}</span>
                <span className="text-[0.9rem] font-extrabold">{item.count}</span>
              </Link>
            ))}
          </div>
        </div>
      </Panel>

      <Panel icon={LayoutGrid} delay={120} title={t("Platform workload")}>
        <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(110px,1fr))]">
          {workload.map((item, i) => (
            <div
              key={item.label}
              style={{ animationDelay: `${260 + i * 60}ms` }}
              className="admin-row-in admin-row-in--x rounded-xl border border-border p-3.5 text-center"
            >
              <p className="text-2xl font-extrabold tracking-tight">{item.count}</p>
              <p className="mt-1 text-[0.7rem] font-bold uppercase tracking-[0.08em] text-muted-foreground">
                {item.label}
              </p>
            </div>
          ))}
        </div>
      </Panel>

      <Panel icon={ShieldCheck} delay={180} title={t("This session")}>
        <div className="flex flex-col">
          <Row
            index={0}
            tone="ok"
            label={t("Signed in")}
            value={lastSignInAt ? formatDateTime(lastSignInAt) : t("Unknown")}
          />
          <Row
            index={1}
            tone={twoStep ? "ok" : "wait"}
            label={t("Two step verification")}
            value={
              twoStep
                ? t("Verified for this session")
                : t("Not enrolled")
            }
          />
          <Row
            index={2}
            tone="wait"
            label={t("Session ends")}
            value={
              Number.isFinite(signedIn)
                ? formatDateTime(new Date(signedIn + MAX_SESSION_MS).toISOString())
                : t("8 hours after sign in")
            }
          />
          <Row
            index={3}
            tone="quiet"
            label={t("Idle lock")}
            value={t("After 15 minutes")}
          />
        </div>
      </Panel>
    </div>
  );
}

/** The waiting items as one ring, split by what they are. */
function AttentionRing({
  parts,
  total,
}: {
  parts: { count: number; color: string }[];
  total: number;
}) {
  const t = useT();
  const r = 56;
  const circ = 2 * Math.PI * r;
  const segments = parts
    .filter((part) => part.count > 0)
    .reduce<{ color: string; length: number; start: number }[]>((list, part) => {
      const last = list[list.length - 1];
      list.push({
        color: part.color,
        length: (part.count / total) * circ,
        start: last ? last.start + last.length : 0,
      });
      return list;
    }, []);
  return (
    <span className="relative grid h-[130px] w-[130px] shrink-0 place-items-center">
      <svg
        viewBox="0 0 130 130"
        className="absolute inset-0 -rotate-90"
        aria-hidden
      >
        <circle
          cx="65"
          cy="65"
          r={r}
          fill="none"
          strokeWidth="10"
          className={total > 0 ? "stroke-muted" : "stroke-emerald-500/60"}
        />
        {segments.map((seg) => (
          <circle
            key={seg.color}
            cx="65"
            cy="65"
            r={r}
            fill="none"
            stroke={seg.color}
            strokeWidth="10"
            strokeDasharray={`${Math.max(seg.length - 3, 1)} ${circ}`}
            strokeDashoffset={-seg.start - 1.5}
            className="admin-ring-seg"
          />
        ))}
      </svg>
      <span className="flex flex-col items-center">
        <span className="text-[2rem] font-extrabold leading-none tracking-tight">
          {total}
        </span>
        <span className="mt-1.5 max-w-[84px] text-center text-[0.6rem] font-bold uppercase tracking-[0.08em] text-muted-foreground">
          {total > 0
            ? t("Items requiring attention")
            : t("Nothing waiting")}
        </span>
      </span>
    </span>
  );
}

// ===========================================================================
// Activity
// ===========================================================================

function ActivityView({ actions }: { actions: AdminActivity[] }) {
  const t = useT();
  const copy: Record<AdminActivity["kind"], { label: string; of: string; tone: Tone }> = {
    field: {
      label: t("Registered a field"),
      of: t("Field"),
      tone: "ok",
    },
    report: {
      label: t("Ruled on a dispute"),
      of: t("About"),
      tone: "wait",
    },
    ban: {
      label: t("Banned an account"),
      of: t("Account"),
      tone: "alert",
    },
  };

  return (
    <Panel icon={Clock3} title={t("Activity timeline")}>
      {actions.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t(
            "Nothing yet. Fields you register, disputes you rule on and accounts you ban show up here.",
          )}
        </p>
      ) : (
        <div className="flex flex-col">
          {actions.map((action, i) => {
            const c = copy[action.kind];
            return (
              <div
                key={`${action.kind}-${action.at}-${i}`}
                style={{ animationDelay: `${120 + i * 60}ms` }}
                className="admin-row-in admin-row-in--x flex gap-3.5"
              >
                <div className="flex shrink-0 flex-col items-center">
                  <span
                    className={cn(
                      "mt-1 h-3 w-3 rounded-full border-[3px] bg-card",
                      c.tone === "ok" && "border-emerald-500",
                      c.tone === "wait" && "border-amber-500",
                      c.tone === "alert" && "border-red-400",
                    )}
                  />
                  {i < actions.length - 1 && <span className="w-0.5 flex-1 bg-border" />}
                </div>
                <div className="min-w-0 pb-5">
                  <p className="text-[0.9rem] font-bold">{c.label}</p>
                  <p className="mt-0.5 break-words text-[0.78rem] text-muted-foreground">
                    {action.target ? `${c.of}: ${action.target} · ` : ""}
                    {formatDateTime(action.at)}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Panel>
  );
}

// ===========================================================================
// Permissions
// ===========================================================================

function PermissionsView() {
  const t = useT();
  const full = t("Full access");
  const areas: { icon: typeof Users; area: string; level: string; limited?: boolean }[] = [
    { icon: Users, area: t("Users"), level: full },
    { icon: Building2, area: t("Fields"), level: full },
    { icon: ShieldCheck, area: t("Operators"), level: full },
    { icon: ShieldAlert, area: t("Disputes"), level: full },
    {
      icon: CalendarClock,
      area: t("Bookings and groups"),
      level: t("View only"),
      limited: true,
    },
    {
      icon: Images,
      area: t("Stories"),
      level: t("Remove only"),
      limited: true,
    },
  ];

  return (
    <Panel icon={ShieldCheck} title={t("Your permissions")}>
      <p className="-mt-2 mb-4 text-[0.8rem] text-muted-foreground">
        {t(
          "What this admin account can do across Kuas Meda.",
        )}
      </p>
      <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(240px,1fr))]">
        {areas.map((item, i) => (
          <div
            key={item.area}
            style={{ animationDelay: `${120 + i * 50}ms` }}
            className="admin-row-in admin-row-in--x flex items-center gap-3 rounded-xl border border-border px-3.5 py-3"
          >
            <span
              className={cn(
                "grid h-7 w-7 shrink-0 place-items-center rounded-[0.55rem]",
                item.limited
                  ? "bg-amber-500/15 text-amber-700 dark:text-amber-400"
                  : "bg-[rgba(34,197,94,0.12)] text-[var(--pk-green)]",
              )}
            >
              <item.icon className="h-4 w-4" />
            </span>
            <span className="min-w-0 flex-1 text-sm font-bold">{item.area}</span>
            <span
              className={cn(
                "rounded-full px-2.5 py-0.5 text-[0.68rem] font-extrabold",
                item.limited
                  ? "bg-amber-500/15 text-amber-700 dark:text-amber-400"
                  : "bg-[rgba(34,197,94,0.12)] text-[var(--pk-green)]",
              )}
            >
              {item.level}
            </span>
          </div>
        ))}
      </div>
      <p className="mt-4 rounded-xl bg-muted/60 px-3.5 py-2.5 text-[0.78rem] text-muted-foreground">
        {t(
          "Roles are enforced in the database. They cannot be edited from this page.",
        )}
      </p>
    </Panel>
  );
}

// ===========================================================================
// Security
// ===========================================================================

function SecurityView({
  email,
  lastSignInAt,
  security,
  onEdit,
}: {
  email: string;
  lastSignInAt: string | null;
  security: { twoStep: boolean; passkeys: number };
  onEdit: (tab: EditTab) => void;
}) {
  const t = useT();
  const [state, signOutOthers, pending] = useActionState(signOutOtherSessions, INITIAL);

  const rows: { label: string; value: string; good?: boolean }[] = [
    {
      label: t("Two step verification"),
      value: security.twoStep ? t("On") : t("Off"),
      good: security.twoStep,
    },
    {
      label: t("Passkeys"),
      value:
        security.passkeys > 0
          ? t(`${security.passkeys} registered`)
          : t("None yet"),
      good: security.passkeys > 0,
    },
    { label: t("Idle lock"), value: t("15 minutes") },
    { label: t("Longest session"), value: t("8 hours") },
    {
      label: t("Last sign in"),
      value: lastSignInAt ? formatDateTime(lastSignInAt) : t("Unknown"),
    },
    { label: t("Sign in email"), value: email || t("Not set") },
  ];

  return (
    <div className="grid gap-5 min-[1200px]:grid-cols-2">
      <Panel icon={ShieldCheck} title={t("Account security")}>
        <div className="flex flex-col gap-2">
          {rows.map((row, i) => (
            <div
              key={row.label}
              style={{ animationDelay: `${120 + i * 50}ms` }}
              className="admin-row-in admin-row-in--x flex items-center justify-between gap-3 rounded-[0.65rem] bg-muted/50 px-3 py-2.5"
            >
              <span className="text-[0.84rem] font-semibold text-muted-foreground">
                {row.label}
              </span>
              <span
                className={cn(
                  "min-w-0 break-words text-right text-[0.82rem] font-extrabold",
                  row.good && "text-emerald-700 dark:text-emerald-400",
                )}
              >
                {row.value}
              </span>
            </div>
          ))}
        </div>
      </Panel>

      <Panel icon={KeyRound} delay={80} title={t("Security actions")}>
        <div className="flex flex-col gap-2.5">
          <StateNote state={state} />
          <Button size="sm" className="w-full" onClick={() => onEdit("password")}>
            {t("Change password")}
          </Button>
          <p className="rounded-lg border border-border bg-muted/50 px-3 py-2.5 text-[0.75rem] text-muted-foreground [text-wrap:pretty]">
            {t(
              "Your sign in email is managed at the infrastructure level on purpose: changing it takes the Supabase dashboard, never a signed in session. That keeps a hijacked admin browser from walking off with the account.",
            )}
          </p>
          <form action={signOutOthers}>
            <Button
              type="submit"
              size="sm"
              variant="outline"
              disabled={pending}
              className="w-full border-red-500/35 text-red-600 hover:bg-red-500/10 hover:text-red-600 dark:text-red-400 dark:hover:text-red-400"
            >
              {pending && <Loader2 className="animate-spin" />}
              {t("Sign out other devices")}
            </Button>
          </form>
          <p className="mt-1 text-[0.75rem] text-muted-foreground [text-wrap:pretty]">
            {t(
              "Signing out other devices ends every session except this one.",
            )}
          </p>
        </div>
      </Panel>
    </div>
  );
}

// ===========================================================================
// Edit dialog
// ===========================================================================

function EditProfileDialog({
  profile,
  initialTab,
  onClose,
}: {
  profile: Profile;
  initialTab: EditTab;
  onClose: () => void;
}) {
  const t = useT();
  const [tab, setTab] = useState<EditTab>(initialTab);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const tabs: { key: EditTab; label: string; icon: typeof AtSign }[] = [
    { key: "details", label: t("Details"), icon: AtSign },
    { key: "password", label: t("Password"), icon: KeyRound },
  ];

  return (
    <div
      className="admin-overlay fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/70 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("Edit your profile")}
        onClick={(e) => e.stopPropagation()}
        className="admin-overlay__panel my-auto w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-card shadow-[0_30px_70px_-30px_rgba(0,0,0,0.8)]"
      >
        <div className="flex items-center gap-2 border-b border-border px-5 py-4">
          <h2 className="text-base font-bold">
            {t("Edit your profile")}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("Close")}
            className="ml-auto rounded-full p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex gap-1 border-b border-border px-3 py-2">
          {tabs.map((item) => {
            const Icon = item.icon;
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                aria-pressed={active}
                className={cn(
                  "flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-[0.8rem] font-semibold transition-colors",
                  active
                    ? "bg-[rgba(34,197,94,0.12)] text-pitch-dark dark:text-[#4ade80]"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="max-h-[70vh] overflow-y-auto px-5 py-5">
          {tab === "details" && <DetailsTab profile={profile} />}
          {tab === "password" && <PasswordTab />}
        </div>
      </div>
    </div>
  );
}

/** Shared success / failure line for every tab. */
function StateNote({ state }: { state: AccountState }) {
  if (state.error) {
    return (
      <p
        role="alert"
        className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
      >
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
        <span>{state.error}</span>
      </p>
    );
  }
  if (state.ok && state.message) {
    return (
      <p className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
        <span>{state.message}</span>
      </p>
    );
  }
  return null;
}

function DetailsTab({ profile }: { profile: Profile }) {
  const t = useT();
  const router = useRouter();
  const [state, formAction, pending] = useActionState(updateAdminProfile, INITIAL);

  const [username, setUsername] = useState(profile.username ?? "");
  const [avatarUrl, setAvatarUrl] = useState(profile.avatar_url ?? null);
  const [pickedFile, setPickedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (state.ok) router.refresh();
  }, [state, router]);

  const nextChange = profile.username_changed_at
    ? new Date(profile.username_changed_at).getTime() + COOLDOWN_MS
    : null;
  const usernameLocked =
    !!profile.username && !!nextChange && Date.now() < nextChange;

  async function applyCrop(cropped: File) {
    setPickedFile(null);
    setUploading(true);
    setAvatarError(null);
    try {
      const data = new FormData();
      data.append("avatar", cropped);
      const res = await updateAvatar(data);
      if (res.ok && res.url) {
        setAvatarUrl(res.url);
        router.refresh();
      } else {
        setAvatarError(res.error ?? t("Upload failed."));
      }
    } finally {
      setUploading(false);
    }
  }

  return (
    <form action={formAction} className="grid gap-4">
      <StateNote state={state} />

      {/* Photo */}
      <div className="flex items-center gap-4">
        {avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={avatarUrl}
            alt=""
            className="h-16 w-16 shrink-0 rounded-full object-cover"
          />
        ) : (
          <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#3BBE74] to-[#149049] text-lg font-bold text-white">
            {initials(profile.full_name)}
          </span>
        )}
        <div className="min-w-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
          >
            {uploading ? <Loader2 className="animate-spin" /> : <Camera />}
            {t("Change photo")}
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) setPickedFile(file);
              e.target.value = "";
            }}
          />
          {avatarError && (
            <p className="mt-1 text-xs text-red-600 dark:text-red-400">
              {avatarError}
            </p>
          )}
        </div>
      </div>

      <div>
        <Label htmlFor="ap-name">{t("Full name")}</Label>
        <Input
          id="ap-name"
          name="full_name"
          defaultValue={profile.full_name}
          required
        />
      </div>

      <div>
        <Label htmlFor="ap-username">{t("Username")}</Label>
        <div className="relative">
          <AtSign className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="ap-username"
            name="username"
            value={username}
            onChange={(e) => setUsername(e.target.value.toLowerCase())}
            disabled={usernameLocked}
            className="pl-9"
            placeholder="admin"
          />
        </div>
        {usernameLocked && nextChange && (
          <p className="mt-1 text-xs text-muted-foreground">
            {t(
              `Usernames change once every ${USERNAME_COOLDOWN_DAYS} days. Yours unlocks on ${formatShortDate(new Date(nextChange).toISOString())}.`,
            )}
          </p>
        )}
      </div>

      <div>
        <Label htmlFor="ap-phone">{t("Phone number")}</Label>
        <PhoneInput id="ap-phone" defaultValue={profile.phone_number} />
      </div>

      <div>
        <Label htmlFor="ap-availability">{t("Availability")}</Label>
        <SelectMenu
          id="ap-availability"
          name="availability"
          defaultValue={profile.availability ?? "available"}
          options={[
            { value: "available", label: t("Available for duty") },
            { value: "busy", label: t("Busy right now") },
            { value: "away", label: t("Away") },
          ]}
        />
      </div>

      <div>
        <Label htmlFor="ap-bio">{t("Bio")}</Label>
        <Textarea
          id="ap-bio"
          name="bio"
          rows={3}
          maxLength={600}
          defaultValue={profile.bio ?? ""}
          placeholder={t(
            "A line or two about how you run the console.",
          )}
        />
      </div>

      <Button type="submit" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" /> : <Save />}
        {t("Save changes")}
      </Button>

      {pickedFile && (
        <AvatarCropModal
          file={pickedFile}
          onCancel={() => setPickedFile(null)}
          onApply={applyCrop}
        />
      )}
    </form>
  );
}

function PasswordTab() {
  const t = useT();
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(
    updateAdminPassword,
    INITIAL,
  );

  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={formAction} className="grid gap-4">
      <StateNote state={state} />

      <div>
        <Label htmlFor="ap-current">
          {t("Current password")}
        </Label>
        <Input
          id="ap-current"
          name="current_password"
          type="password"
          autoComplete="current-password"
          required
        />
      </div>

      <div>
        <Label htmlFor="ap-new">{t("New password")}</Label>
        <Input
          id="ap-new"
          name="new_password"
          type="password"
          minLength={8}
          autoComplete="new-password"
          required
        />
      </div>

      <div>
        <Label htmlFor="ap-confirm">
          {t("Confirm new password")}
        </Label>
        <Input
          id="ap-confirm"
          name="confirm_password"
          type="password"
          minLength={8}
          autoComplete="new-password"
          required
        />
      </div>

      <p className="text-xs text-muted-foreground">
        {t(
          "We ask for the current password so a borrowed session cannot take over an admin account.",
        )}
      </p>

      <Button type="submit" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" /> : <KeyRound />}
        {t("Change password")}
      </Button>
    </form>
  );
}
