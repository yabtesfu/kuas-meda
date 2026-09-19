"use client";

import Link from "next/link";
import { useActionState, useMemo, useState, useTransition } from "react";
import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  MapPin,
  Plus,
  ShieldAlert,
  Star,
  Trash2,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StarRating } from "@/components/rating-stars";
import { FieldStatusBadge, OperatorStatusBadge } from "@/components/status-badges";
import { FIELD_STATUS_OPTIONS } from "@/lib/auth/roles";
import { useT, useLanguage } from "@/lib/i18n";
import {
  cn,
  formatBirr,
  formatDate,
  formatMonth,
  formatTimeRange,
  initials,
} from "@/lib/utils";
import {
  WEEKDAYS,
  addDays,
  monthCells,
  monthName,
  parseKey,
  shiftMonth,
  toKey,
  weekdayIndex,
} from "@/lib/operator/calendar";
import type {
  BookingWithRelations,
  FieldStatus,
  OperatorStatus,
  ReportWithRelations,
} from "@/types/database";
import type { OperatorField, OperatorGroup } from "@/lib/data/operator";
import {
  addSlot,
  deleteSlot,
  setAcceptingBookings,
  setBookingPayment,
  setBookingStatus,
  setFieldStatus,
  type ActionState,
} from "./actions";

const INITIAL: ActionState = { ok: false };

export interface OperatorSummary {
  name: string;
  subCity: string | null;
  avatarUrl: string | null;
  status: OperatorStatus;
  /** The operator's own score, as players see it. */
  rating: number;
  ratingCount: number;
  reliability: number;
}

/**
 * Field operator home, per the Kuas Meda Operator artboard: the "Selam"
 * greeting over the Anton headline with its green sweep, the accepting
 * bookings switch on the right, then a card grid straight on the console
 * canvas. Waiting on you, slot fills and the month calendar up top; dues and
 * the fields you manage in the middle; the operator card beside them and the
 * bookings full width below. Cards rise in one after another.
 */
export default function OperatorDashboard({
  fields,
  bookings,
  groups,
  period,
  reports,
  today,
  operator,
}: {
  fields: OperatorField[];
  bookings: BookingWithRelations[];
  groups: OperatorGroup[];
  /** The billing month the dues figures describe, as `yyyy-mm-01`. */
  period: string;
  reports: ReportWithRelations[];
  /** Today's date in Addis Ababa, `yyyy-mm-dd`, decided on the server. */
  today: string;
  operator: OperatorSummary;
}) {
  const t = useT();
  const { lang } = useLanguage();
  const [busy, startTransition] = useTransition();

  const firstName = operator.name.trim().split(/\s+/)[0] || operator.name;
  const accepting = fields.some((f) => f.status === "available");

  // --- What is waiting on the operator ---------------------------------
  const pendingBookings = bookings.filter((b) => b.status === "pending");
  const unpaidGroups = groups.filter((g) => g.unpaidCount > 0);
  const unpaidPlayers = unpaidGroups.reduce((n, g) => n + g.unpaidCount, 0);
  const weekEnd = addDays(today, 6);
  const fieldsWithoutSlots = fields.filter(
    (f) => !f.slots.some((s) => s.date >= today && s.date <= weekEnd),
  );
  const openEscalations = reports.filter((r) => r.status === "pending");
  const waitingCount =
    (pendingBookings.length > 0 ? 1 : 0) +
    (unpaidPlayers > 0 ? 1 : 0) +
    fieldsWithoutSlots.length +
    (openEscalations.length > 0 ? 1 : 0);

  // --- Slot fills, last seven days ---------------------------------------
  const last7 = useMemo(() => {
    const allSlots = fields.flatMap((f) => f.slots);
    return Array.from({ length: 7 }, (_, i) => {
      const key = addDays(today, i - 6);
      const slots = allSlots.filter((s) => s.date === key);
      return {
        key,
        total: slots.length,
        booked: slots.filter((s) => s.status === "booked").length,
      };
    });
  }, [fields, today]);
  const weekBooked = last7.reduce((n, d) => n + d.booked, 0);
  const weekTotal = last7.reduce((n, d) => n + d.total, 0);
  const weekPeak = Math.max(1, ...last7.map((d) => d.booked));

  // --- Dues collected this month ----------------------------------------
  const roster = groups.flatMap((g) =>
    g.roster
      .filter((r) => r.member.status === "active")
      .map((r) => ({
        fee: g.field.monthly_fee_per_player,
        status: r.due?.status ?? "unpaid",
        amount: r.due?.status === "paid" ? r.due.amount : 0,
      })),
  );
  const expected = roster.reduce((n, r) => n + r.fee, 0);
  const collected = roster.reduce((n, r) => n + r.amount, 0);
  const duesPct = expected > 0 ? Math.round((collected / expected) * 100) : 0;

  return (
    <>
      {/* Greeting, the Anton headline with its sweep, the accepting switch */}
      <section className="fo-up mb-6 flex flex-wrap items-end justify-between gap-5">
        <div className="min-w-0">
          <p className="mb-1.5 text-2xl font-bold tracking-tight">
            {t(`Selam, ${firstName}.`, `ሰላም ${firstName}።`)}
            <span
              aria-hidden
              className="ml-1.5 inline-block h-[0.55em] w-[0.55em] rounded-full bg-[var(--pk-green)]"
            />
          </p>
          {lang === "am" ? (
            <h1
              lang="am"
              className="relative font-ethiopic text-[length:clamp(1.7rem,2.6vw,2.3rem)] font-normal leading-[1.2]"
            >
              እንኳን ወደ ሜዳዎችዎ ተመለሱ።
              <span aria-hidden className="fo-sweep" />
            </h1>
          ) : (
            <>
              <span className="sr-only">Welcome back to your pitches.</span>
              {/* lang="tr" turns the uppercase i into a dotted İ, matching
                  the editorial tier everywhere else on the site. */}
              <h1
                aria-hidden="true"
                lang="tr"
                className="kx-editorial relative pb-[0.08em] text-[length:clamp(2rem,3vw,2.7rem)] leading-[1.1] tracking-[0.01em]"
              >
                Welcome back to your{" "}
                <span className="text-[var(--pk-green)]">pitches</span>.
                <span aria-hidden className="fo-sweep" />
              </h1>
            </>
          )}
          <p className="mt-3 max-w-[52ch] text-[0.95rem] text-[var(--pk-muted)] [text-wrap:pretty]">
            {operator.subCity
              ? t(
                  `You run the Kuas Meda pitches in ${operator.subCity}. Set each one's status and publish its time slots.`,
                  `በ${operator.subCity} ያሉትን የኳስ ሜዳ ሜዳዎች ያስተዳድራሉ። የእያንዳንዱን ሁኔታ ያዘጋጁ፣ የጊዜ ክፍተቶችን ያውጡ።`,
                )
              : t(
                  "Set each pitch's status and publish its time slots.",
                  "የእያንዳንዱን ሜዳ ሁኔታ ያዘጋጁ፣ የጊዜ ክፍተቶችን ያውጡ።",
                )}
          </p>
        </div>

        {fields.length > 0 && (
          <div className="flex flex-col items-end gap-1.5">
            <button
              type="button"
              role="switch"
              aria-checked={accepting}
              aria-label={t("Toggle accepting bookings", "ማስያዣ መቀበልን ቀይር")}
              disabled={busy}
              onClick={() => startTransition(() => setAcceptingBookings(!accepting))}
              className={cn(
                "flex items-center gap-3 rounded-full border bg-[var(--pk-card)] px-4 py-2.5 text-[0.9rem] font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pitch focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-60",
                accepting
                  ? "border-pitch/50 shadow-[0_10px_24px_-12px_rgba(22,163,74,0.6)]"
                  : "border-[var(--pk-line)]",
              )}
            >
              {t("Accepting bookings", "ማስያዣ በመቀበል ላይ")}
              <span
                className={cn(
                  "relative h-6 w-[42px] shrink-0 rounded-full transition-colors",
                  accepting ? "bg-[var(--pk-green)]" : "bg-[var(--pk-track)]",
                )}
              >
                <span
                  className={cn(
                    "absolute top-[3px] h-[18px] w-[18px] rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.3)] transition-all",
                    accepting ? "left-[21px]" : "left-[3px]",
                  )}
                />
              </span>
            </button>
            <p className="text-[0.74rem] text-[var(--pk-faint)]">
              {accepting
                ? t(
                    "Slots are on sale. Paid groups hold their time.",
                    "ክፍተቶች በሽያጭ ላይ ናቸው። የከፈሉ ቡድኖች ጊዜያቸውን ይይዛሉ።",
                  )
                : t(
                    "New requests are paused. Existing paid bookings stay held.",
                    "አዲስ ጥያቄዎች ቆመዋል። የተከፈሉ ማስያዣዎች ተይዘው ይቆያሉ።",
                  )}
            </p>
          </div>
        )}
      </section>

      {operator.ratingCount >= 3 && operator.rating > 0 && operator.rating < 3 && (
        <div
          className="fo-up mb-6 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300"
          style={{ animationDelay: "40ms" }}
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <span>
            {t(
              "Players are rating you below 3 on average. An admin reviews operators whose scores stay low, so it's worth sorting out whatever is behind it.",
              "ተጫዋቾች በአማካይ ከ3 በታች እየገመገሙዎት ነው። አስተዳዳሪ ውጤታቸው ዝቅተኛ የሆኑ አንቀሳቃሾችን ይገመግማል፣ ስለዚህ ከጀርባው ያለውን ማስተካከል ተገቢ ነው።",
            )}
          </span>
        </div>
      )}

      <div className="fo-grid">
        {/* ---------------------------------------------------------------- */}
        {/* Waiting on you                                                   */}
        {/* ---------------------------------------------------------------- */}
        <section
          className="fo-card overflow-hidden border-amber-500/40"
          style={{ animationDelay: "60ms" }}
        >
          <div className="flex items-center gap-2 border-b border-[var(--pk-line)] px-5 py-4">
            <AlertCircle className="h-[17px] w-[17px] shrink-0 text-amber-600 dark:text-amber-300" />
            <h2 className="flex-1 text-base font-bold">
              {t("Waiting on you", "እርስዎን በመጠበቅ ላይ")}
            </h2>
            {waitingCount > 0 ? (
              <Badge variant="warning">{waitingCount}</Badge>
            ) : (
              <Badge variant="success">{t("Clear", "ባዶ")}</Badge>
            )}
          </div>
          <div className="grid gap-2 p-4 pb-5">
            {pendingBookings.length > 0 && (
              <TaskRow
                icon={CalendarClock}
                href="#bookings"
                title={t(
                  `${pendingBookings.length} booking request${pendingBookings.length > 1 ? "s" : ""}`,
                  `${pendingBookings.length} የማስያዝ ጥያቄ`,
                )}
                sub={Array.from(
                  new Set(pendingBookings.map((b) => b.field?.name).filter(Boolean)),
                ).join(" · ")}
              />
            )}
            {unpaidPlayers > 0 && (
              <TaskRow
                icon={Wallet}
                tone="warning"
                href="/dashboard/operator/groups"
                title={t(
                  `${unpaidPlayers} player${unpaidPlayers > 1 ? "s" : ""} still unpaid`,
                  `${unpaidPlayers} ተጫዋች ገና አልከፈለም`,
                )}
                sub={`${unpaidGroups.map((g) => g.group.title).join(" · ")} · ${formatMonth(period)}`}
              />
            )}
            {fieldsWithoutSlots.map((f) => (
              <TaskRow
                key={f.id}
                icon={CalendarDays}
                href="#fields"
                title={t("No slots published this week", "በዚህ ሳምንት የወጣ ክፍተት የለም")}
                sub={f.name}
              />
            ))}
            {openEscalations.length > 0 && (
              <TaskRow
                icon={ShieldAlert}
                href="/dashboard/operator/reports"
                title={t(
                  `${openEscalations.length} escalation${openEscalations.length > 1 ? "s" : ""} with the admin`,
                  `${openEscalations.length} ጉዳይ በአስተዳዳሪ እጅ`,
                )}
                sub={t("Waiting for a ruling", "ውሳኔ በመጠበቅ ላይ")}
              />
            )}
            {waitingCount === 0 && (
              <div className="flex items-center gap-[0.65rem] px-1 py-2 text-[0.85rem] text-[var(--pk-muted)]">
                <Check className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-300" />
                <span>
                  {fields.length === 0
                    ? t("Nothing to do until a field is assigned", "ሜዳ እስኪመደብ ድረስ የሚሰራ የለም")
                    : t("Nothing waiting on you", "እርስዎን የሚጠብቅ ነገር የለም")}
                </span>
              </div>
            )}
            <Link
              href="#bookings"
              className="mt-2 flex items-center justify-center gap-1.5 rounded-full border border-[var(--pk-line)] py-2.5 text-[0.82rem] font-bold transition-colors hover:border-pitch/40 hover:text-[var(--pk-green)]"
            >
              {t("View all tasks", "ሁሉንም ተግባራት ይመልከቱ")}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </section>

        {/* ---------------------------------------------------------------- */}
        {/* Slot fills, last 7 days                                          */}
        {/* ---------------------------------------------------------------- */}
        <section className="fo-card p-5" style={{ animationDelay: "120ms" }}>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold leading-[1.35]">
              {t("Slot fills, last 7 days", "የክፍተት ሙሌት፣ ያለፉት 7 ቀናት")}
            </h2>
            {operator.subCity && <Badge variant="muted">{operator.subCity}</Badge>}
          </div>
          <p className="mt-3.5 text-[2.1rem] font-extrabold leading-none tracking-tight">
            {weekBooked}
          </p>
          <p className="mb-4 mt-1 text-[0.78rem] text-[var(--pk-faint)]">
            {t(
              `booked of ${weekTotal} published slot${weekTotal === 1 ? "" : "s"}`,
              `ከታተሙ ${weekTotal} ክፍተቶች ተይዘዋል`,
            )}
          </p>
          <div className="grid h-[88px] grid-cols-7 items-end gap-[0.45rem]">
            {last7.map((d, i) => {
              const wd = WEEKDAYS[weekdayIndex(d.key)];
              const height =
                d.total === 0 ? 0 : Math.max(10, Math.round((d.booked / weekPeak) * 100));
              return (
                <div
                  key={d.key}
                  className="flex h-full flex-col items-center justify-end gap-1.5"
                  title={t(
                    `${formatDate(d.key)}: ${d.booked} booked of ${d.total}`,
                    `${formatDate(d.key)}፡ ከ${d.total} ${d.booked} ተይዟል`,
                  )}
                >
                  <div className="flex w-full flex-1 items-end">
                    <span
                      className="fo-bar"
                      style={{ height: `${height}%`, animationDelay: `${i * 70}ms` }}
                    />
                  </div>
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-[1px] text-[0.62rem] font-bold",
                      i === 6 ? "bg-[var(--pk-green)] text-white" : "text-[var(--pk-faint)]",
                    )}
                  >
                    {t(wd.en, wd.am)}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* ---------------------------------------------------------------- */}
        {/* Month calendar                                                   */}
        {/* ---------------------------------------------------------------- */}
        <MiniCalendar fields={fields} bookings={bookings} today={today} />

        {/* ---------------------------------------------------------------- */}
        {/* Dues collected                                                   */}
        {/* ---------------------------------------------------------------- */}
        <section className="fo-card p-5" style={{ animationDelay: "240ms" }}>
          <h2 className="text-base font-bold leading-[1.35]">
            {t(`Dues collected, ${formatMonth(period)}`, `ክፍያዎች፣ ${formatMonth(period)}`)}
          </h2>
          <p className="mt-3.5 text-[2.1rem] font-extrabold leading-none tracking-tight">
            {formatBirr(collected)}
          </p>
          <p className="mb-4 mt-1 text-[0.78rem] text-[var(--pk-faint)] [text-wrap:pretty]">
            {expected > 0
              ? t(
                  `of ${formatBirr(expected)} expected. Grey bars are players who have not paid.`,
                  `ከሚጠበቀው ${formatBirr(expected)}። ግራጫ አሞሌዎች ያልከፈሉ ተጫዋቾች ናቸው።`,
                )
              : t(
                  "No squads on your fields yet, so nothing is due.",
                  "እስካሁን በሜዳዎችዎ ላይ ቡድን የለም፣ የሚከፈል የለም።",
                )}
          </p>
          {roster.length > 0 ? (
            <div className="flex h-[72px] items-end justify-between gap-[0.3rem]">
              {roster.slice(0, 32).map((r, i) => {
                const paid = r.status === "paid";
                const height = paid
                  ? Math.max(35, Math.min(100, Math.round((r.amount / Math.max(1, r.fee)) * 100)))
                  : r.status === "waived"
                    ? 25
                    : 45;
                return (
                  <span
                    key={i}
                    className={cn(
                      "fo-bar max-w-[14px] flex-1 rounded-full",
                      !paid && "bg-[var(--pk-track)] bg-none",
                    )}
                    style={{ height: `${height}%`, animationDelay: `${i * 25}ms` }}
                  />
                );
              })}
            </div>
          ) : (
            <div className="grid min-h-[72px] place-items-center rounded-[0.8rem] border-[1.5px] border-dashed border-[var(--pk-line-2)] px-4 py-4 text-center text-[0.78rem] text-[var(--pk-faint)]">
              {t("Dues appear here once a group forms", "ቡድን ሲፈጠር ክፍያዎች እዚህ ይታያሉ")}
            </div>
          )}
          <p className="mt-4 text-[0.74rem] text-[var(--pk-faint)] [text-wrap:pretty]">
            {t(
              "Even when a group has paid as a whole, you track each player separately.",
              "ቡድኑ በሙሉ ቢከፍልም እያንዳንዱን ተጫዋች ለብቻ ይከታተላሉ።",
            )}
          </p>
          <Link
            href="/dashboard/operator/groups"
            className="mt-2.5 inline-flex items-center gap-1.5 text-[0.8rem] font-bold text-[var(--pk-green)] hover:underline"
          >
            {t("Groups & dues", "ቡድኖች እና ክፍያ")}
            <ArrowRight className="h-3 w-3" />
          </Link>
        </section>

        {/* ---------------------------------------------------------------- */}
        {/* Fields you manage                                                */}
        {/* ---------------------------------------------------------------- */}
        <section
          id="fields"
          className="fo-card fo-span2 scroll-mt-20 overflow-hidden"
          style={{ animationDelay: "300ms" }}
        >
          <div className="flex items-center gap-2 border-b border-[var(--pk-line)] px-5 py-4">
            <h2 className="flex-1 text-base font-bold">
              {t("Fields you manage", "የሚያስተዳድሯቸው ሜዳዎች")}
            </h2>
            <Badge variant="muted">{fields.length}</Badge>
          </div>
          {fields.length > 0 ? (
            <div className="divide-y divide-[var(--pk-line)]">
              {fields.map((field) => (
                <FieldManager key={field.id} field={field} today={today} />
              ))}
            </div>
          ) : (
            <div className="m-5 rounded-[0.8rem] border-[1.5px] border-dashed border-[var(--pk-line-2)] p-8 text-center">
              <p className="font-semibold">
                {t("No field assigned yet", "እስካሁን የተመደበ ሜዳ የለም")}
              </p>
              <p className="mx-auto mt-1 max-w-md text-sm text-[var(--pk-muted)]">
                {t(
                  "Fields are registered by a Kuas Meda admin and assigned to you: you don't add your own. Once a field is assigned it appears here with its controls.",
                  "ሜዳዎች በ Kuas Meda አስተዳዳሪ ተመዝግበው ለእርስዎ ይመደባሉ፣ የራስዎን አይጨምሩም። ሜዳ ከተመደበ በኋላ ከመቆጣጠሪያዎቹ ጋር እዚህ ይታያል።",
                )}
              </p>
            </div>
          )}
        </section>

        {/* ---------------------------------------------------------------- */}
        {/* The operator's own card                                          */}
        {/* ---------------------------------------------------------------- */}
        <section className="fo-card p-5 text-center" style={{ animationDelay: "360ms" }}>
          <span className="relative mt-1 inline-grid h-[74px] w-[74px] place-items-center">
            {/* The dashed approval ring, always slowly turning. */}
            <svg viewBox="0 0 74 74" width="74" height="74" className="fo-ring absolute inset-0" aria-hidden>
              <circle
                cx="37"
                cy="37"
                r="34"
                fill="none"
                stroke="rgba(34,197,94,.45)"
                strokeWidth="1.5"
                strokeDasharray="6 5"
              />
            </svg>
            {operator.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={operator.avatarUrl}
                alt=""
                className="h-[58px] w-[58px] rounded-full object-cover"
              />
            ) : (
              <span className="grid h-[58px] w-[58px] place-items-center rounded-full bg-gradient-to-br from-[#3BBE74] to-[#149049] text-[1.15rem] font-extrabold text-white">
                {initials(operator.name) || "?"}
              </span>
            )}
          </span>
          <p className="mt-2.5 text-base font-extrabold">{operator.name}</p>
          <div className="mt-1.5 flex flex-wrap items-center justify-center gap-1.5">
            <span className="text-[0.76rem] text-[var(--pk-faint)]">
              {t("Field operator", "የሜዳ አንቀሳቃሽ")}
            </span>
            <OperatorStatusBadge status={operator.status} />
          </div>
          {operator.subCity && (
            <p className="mt-2 text-xs text-[var(--pk-faint)]">
              {t(`Covers ${operator.subCity}`, `${operator.subCity}ን ይሸፍናሉ`)}
            </p>
          )}
          {/* Players rate operators too. You see the same score they do. */}
          <StarRating
            score={operator.rating}
            count={operator.ratingCount}
            className="mt-2.5 justify-center"
          />
          <div className="mt-4 border-t border-[var(--pk-line)] pt-3.5 text-left">
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
              <p className="text-[0.8rem] font-bold">{t("Monthly dues", "የወር ክፍያዎች")}</p>
              <span className="text-[0.8rem] font-extrabold text-[var(--pk-green)]">
                {duesPct}%
              </span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--pk-track)]">
              <div
                className="h-full rounded-full bg-[var(--pk-green)]"
                style={{ width: `${duesPct}%` }}
              />
            </div>
            <p className="mt-3 text-[0.72rem] text-[var(--pk-faint)] [text-wrap:pretty]">
              {t(
                `Reliability ${Math.round(operator.reliability)}%. On time attendance and payments.`,
                `አስተማማኝነት ${Math.round(operator.reliability)}%። በሰዓቱ መገኘት እና ክፍያ።`,
              )}
            </p>
          </div>
        </section>

        {/* ---------------------------------------------------------------- */}
        {/* Bookings                                                         */}
        {/* ---------------------------------------------------------------- */}
        <section
          id="bookings"
          className="fo-card fo-full scroll-mt-20 overflow-hidden"
          style={{ animationDelay: "420ms" }}
        >
          <div className="flex flex-wrap items-end justify-between gap-3 px-5 pt-5">
            <div>
              <h2 className="text-base font-bold">{t("Bookings", "ቦታ ማስያዣዎች")}</h2>
              <p className="mt-1 max-w-[60ch] text-[0.78rem] text-[var(--pk-faint)] [text-wrap:pretty]">
                {t(
                  "A slot is only held once it's paid. Cancel an unpaid request to put the slot back on sale for a group that has paid.",
                  "ክፍተት የሚያዘው ከተከፈለ በኋላ ብቻ ነው። ያልተከፈለ ጥያቄን ይሰርዙ፣ ክፍተቱ ለከፈለ ቡድን እንደገና ይቀርባል።",
                )}
              </p>
            </div>
            {pendingBookings.length > 0 && (
              <Badge variant="warning">
                {t(`${pendingBookings.length} pending`, `${pendingBookings.length} በመጠባበቅ ላይ`)}
              </Badge>
            )}
          </div>
          {bookings.length > 0 ? (
            <div className="mt-3 divide-y divide-[var(--pk-line)] border-t border-[var(--pk-line)]">
              {bookings.map((b) => (
                <BookingRow key={b.id} booking={b} />
              ))}
            </div>
          ) : (
            <div className="m-5 rounded-[0.8rem] border-[1.5px] border-dashed border-[var(--pk-line-2)] p-7 text-center text-[0.82rem] text-[var(--pk-faint)]">
              {t("No bookings yet.", "እስካሁን ቦታ ማስያዣ የለም።")}
            </div>
          )}
        </section>
      </div>
    </>
  );
}

// --- Waiting on you: one row ------------------------------------------------

function TaskRow({
  icon: Icon,
  title,
  sub,
  href,
  tone = "default",
}: {
  icon: LucideIcon;
  title: string;
  sub?: string;
  href: string;
  tone?: "default" | "warning";
}) {
  const warning = tone === "warning";
  return (
    <Link
      href={href}
      className={cn(
        "group flex items-center gap-3 rounded-[0.8rem] border px-3.5 py-3 transition-colors",
        warning
          ? "border-amber-500/45 bg-amber-500/[0.06] hover:bg-amber-500/[0.12]"
          : "border-[var(--pk-line)] hover:border-amber-500/50",
      )}
    >
      <span
        className={cn(
          "grid h-[34px] w-[34px] shrink-0 place-items-center rounded-[0.6rem]",
          warning
            ? "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300"
            : "bg-amber-500/[0.12] text-amber-600 dark:text-amber-300",
        )}
      >
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[0.85rem] font-bold leading-[1.3]">{title}</span>
        {sub && (
          <span className="block truncate text-[0.72rem] text-[var(--pk-faint)]">{sub}</span>
        )}
      </span>
      <ChevronRight
        className={cn(
          "h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5",
          warning ? "text-amber-800 dark:text-amber-300" : "text-[var(--pk-dim)]",
        )}
      />
    </Link>
  );
}

// --- Month calendar with the selected day's bookings -------------------------

function MiniCalendar({
  fields,
  bookings,
  today,
}: {
  fields: OperatorField[];
  bookings: BookingWithRelations[];
  today: string;
}) {
  const t = useT();
  const { lang } = useLanguage();
  const start = parseKey(today);
  const [view, setView] = useState({ y: start.y, m: start.m });
  const [selected, setSelected] = useState(today);

  // Bookings by the day of their slot, cancelled ones left out.
  const byDate = useMemo(() => {
    const map = new Map<string, BookingWithRelations[]>();
    for (const b of bookings) {
      if (b.status === "cancelled" || !b.slot) continue;
      const list = map.get(b.slot.date) ?? [];
      list.push(b);
      map.set(b.slot.date, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.slot!.start_time.localeCompare(b.slot!.start_time));
    }
    return map;
  }, [bookings]);

  const openOn = (key: string) =>
    fields.reduce(
      (n, f) => n + f.slots.filter((s) => s.date === key && s.status === "available").length,
      0,
    );

  const cells = monthCells(view.y, view.m);
  const dayBookings = byDate.get(selected) ?? [];
  const selBooked = dayBookings.filter((b) => b.status === "approved").length;
  const selOpen = openOn(selected);
  const sel = parseKey(selected);

  return (
    <section className="fo-card p-5" style={{ animationDelay: "180ms" }}>
      <div className="mb-3 flex items-center gap-1.5">
        <h2 className="flex-1 text-base font-bold">
          {monthName(view.m, lang)}{" "}
          <span className="font-extrabold text-[var(--pk-green)]">{view.y}</span>
        </h2>
        <button
          type="button"
          aria-label={t("Previous month", "ያለፈው ወር")}
          onClick={() => setView(shiftMonth(view.y, view.m, -1))}
          className="grid h-7 w-7 place-items-center rounded-full border border-[var(--pk-line)] text-[var(--pk-muted)] transition-colors hover:text-[var(--pk-green)]"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          aria-label={t("Next month", "ቀጣዩ ወር")}
          onClick={() => setView(shiftMonth(view.y, view.m, 1))}
          className="grid h-7 w-7 place-items-center rounded-full border border-[var(--pk-line)] text-[var(--pk-muted)] transition-colors hover:text-[var(--pk-green)]"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-[2px] text-center text-[0.58rem] font-extrabold uppercase tracking-[0.06em] text-[var(--pk-dim)]">
        {WEEKDAYS.map((d) => (
          <span key={d.en} className="py-1">
            {t(d.en, d.am)}
          </span>
        ))}
      </div>
      <div className="mt-0.5 grid grid-cols-7 gap-[2px]">
        {cells.map((d, i) => {
          if (d === null) return <span key={`blank-${i}`} aria-hidden />;
          const key = toKey(view.y, view.m, d);
          const list = byDate.get(key);
          const isSel = key === selected;
          const isToday = key === today;
          const held = list?.some(
            (b) => b.status === "approved" && b.payment_status === "paid",
          );
          return (
            <button
              key={key}
              type="button"
              onClick={() => setSelected(key)}
              aria-pressed={isSel}
              aria-label={formatDate(key)}
              className={cn(
                "relative grid aspect-square place-items-center rounded-full text-[0.72rem] font-semibold transition-colors",
                isSel
                  ? "bg-[var(--pk-green)] font-extrabold text-white"
                  : "hover:bg-[var(--pk-hover)]",
                isToday && !isSel && "shadow-[inset_0_0_0_1px_var(--pk-green)]",
                list &&
                  "after:absolute after:bottom-[2px] after:left-1/2 after:h-1 after:w-1 after:-translate-x-1/2 after:rounded-full after:content-['']",
                list &&
                  (isSel
                    ? "after:bg-white"
                    : held
                      ? "after:bg-emerald-700 dark:after:bg-emerald-300"
                      : "after:bg-amber-600 dark:after:bg-amber-300"),
              )}
            >
              {d}
            </button>
          );
        })}
      </div>

      <p className="mt-3 border-t border-[var(--pk-line)] pt-3 text-[0.74rem] text-[var(--pk-muted)]">
        {t(
          `${monthName(sel.m, "en").slice(0, 3)} ${sel.d}: ${selBooked} booked · ${selOpen} open`,
          `${monthName(sel.m, "am")} ${sel.d}፡ ${selBooked} ተይዟል · ${selOpen} ክፍት`,
        )}
      </p>
      <div className="mt-1 grid gap-2">
        {dayBookings.length > 0 ? (
          dayBookings.map((b) => {
            const paid = b.payment_status === "paid";
            return (
              <div
                key={b.id}
                className="relative overflow-hidden rounded-[0.7rem] border border-[var(--pk-line)] px-3 py-2.5"
              >
                <span
                  className={cn(
                    "absolute inset-x-0 top-0 h-[3px]",
                    paid
                      ? "bg-emerald-700 dark:bg-emerald-300"
                      : "bg-amber-600 dark:bg-amber-300",
                  )}
                />
                <div className="flex items-center gap-2">
                  <p className="flex-1 whitespace-nowrap text-[0.8rem] font-bold">
                    {b.slot && formatTimeRange(b.slot.start_time, b.slot.end_time)}
                  </p>
                  <Badge variant={paid ? "success" : "warning"} className="text-[0.65rem]">
                    {paid ? t("Paid", "ተከፍሏል") : t("Unpaid", "አልተከፈለም")}
                  </Badge>
                </div>
                <p className="mt-0.5 truncate text-[0.7rem] text-[var(--pk-faint)]">
                  {b.group?.title ?? t("Booking", "ቦታ ማስያዣ")} · {b.field?.name}
                </p>
              </div>
            );
          })
        ) : (
          <div className="rounded-[0.7rem] border-[1.5px] border-dashed border-[var(--pk-line-2)] p-3 text-center text-[0.72rem] text-[var(--pk-faint)]">
            {selOpen > 0
              ? t("No bookings this day. Slots are open.", "በዚህ ቀን ማስያዣ የለም። ክፍተቶች ክፍት ናቸው።")
              : t("No bookings and no open slots this day.", "በዚህ ቀን ማስያዣም ክፍት ክፍተትም የለም።")}
          </div>
        )}
      </div>
      <Link
        href="/dashboard/operator/calendar"
        className="mt-3 inline-flex items-center gap-1.5 text-[0.8rem] font-bold text-[var(--pk-green)] hover:underline"
      >
        {t("Full calendar", "ሙሉ የቀን መቁጠሪያ")}
        <ArrowRight className="h-3 w-3" />
      </Link>
    </section>
  );
}

// --- Booking row -------------------------------------------------------------

function BookingRow({ booking: b }: { booking: BookingWithRelations }) {
  const t = useT();
  const [pending, startTransition] = useTransition();

  const paymentLabel = (s: string) =>
    s === "paid"
      ? t("Paid", "ተከፍሏል")
      : s === "partially_paid"
        ? t("Part paid", "በከፊል ተከፍሏል")
        : t("Unpaid", "አልተከፈለም");

  const bookingStatusLabel = (s: string) =>
    s === "approved"
      ? t("Approved", "ጸድቋል")
      : s === "cancelled"
        ? t("Cancelled", "ተሰርዟል")
        : s === "completed"
          ? t("Completed", "ተጠናቋል")
          : t("Pending", "በመጠባበቅ ላይ");

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
      <div className="min-w-0">
        <p className="font-semibold">
          {b.group?.title ?? b.field?.name ?? t("Booking", "ቦታ ማስያዣ")}
        </p>
        <p className="text-sm text-[var(--pk-faint)]">
          {b.field?.name}
          {b.slot &&
            ` · ${formatDate(b.slot.date)} · ${formatTimeRange(
              b.slot.start_time,
              b.slot.end_time,
            )}`}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Badge
          variant={
            b.payment_status === "paid"
              ? "success"
              : b.payment_status === "partially_paid"
                ? "warning"
                : "danger"
          }
        >
          {paymentLabel(b.payment_status)}
        </Badge>
        <Badge
          variant={
            b.status === "approved"
              ? "success"
              : b.status === "cancelled"
                ? "danger"
                : b.status === "completed"
                  ? "navy"
                  : "warning"
          }
        >
          {bookingStatusLabel(b.status)}
        </Badge>

        {b.payment_status !== "paid" && b.status !== "cancelled" && (
          <Button
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={() => startTransition(() => setBookingPayment(b.id, "paid"))}
          >
            <Wallet className="h-4 w-4" /> {t("Mark paid", "ተከፍሏል ይበሉ")}
          </Button>
        )}

        {b.status === "pending" && (
          <>
            <Button
              size="sm"
              disabled={pending}
              onClick={() => startTransition(() => setBookingStatus(b.id, "approved"))}
            >
              <Check className="h-4 w-4" /> {t("Approve", "አጽድቅ")}
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={pending}
              onClick={() => startTransition(() => setBookingStatus(b.id, "cancelled"))}
            >
              <X className="h-4 w-4" /> {t("Cancel", "ይቅር")}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

// --- One field: status control + slots ---------------------------------------

function FieldManager({ field, today }: { field: OperatorField; today: string }) {
  const t = useT();
  const [state, formAction, pending] = useActionState(addSlot, INITIAL);
  const [busy, startTransition] = useTransition();
  const [showPast, setShowPast] = useState(false);

  const slotStatusLabel = (s: string) =>
    s === "available"
      ? t("available", "ክፍት")
      : s === "booked"
        ? t("booked", "ተይዟል")
        : t("blocked", "ተዘግቷል");

  const upcoming = field.slots.filter((s) => s.date >= today);
  const past = field.slots.filter((s) => s.date < today);
  const shown = showPast ? field.slots : upcoming;
  const current = FIELD_STATUS_OPTIONS.find((o) => o.value === field.status);

  return (
    <div className="p-5">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-[1.05rem] font-extrabold">{field.name}</h3>
        <Badge variant="muted">{field.field_type}</Badge>
        <FieldStatusBadge status={field.status} />
        <span className="ml-auto text-[0.76rem] text-[var(--pk-faint)]">
          {t(
            `${upcoming.length} upcoming slot${upcoming.length === 1 ? "" : "s"}`,
            `${upcoming.length} መጪ ክፍተት`,
          )}
        </span>
      </div>
      <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.8rem] text-[var(--pk-muted)]">
        <span className="flex items-center gap-1">
          <MapPin className="h-3.5 w-3.5" /> {field.sub_city} ·{" "}
          {formatBirr(field.price_per_hour)}
          {t("/hr", "/ሰዓት")}
        </span>
        <span className="flex items-center gap-1">
          <Wallet className="h-3.5 w-3.5" />
          {t("Monthly per player", "ወርሃዊ በተጫዋች")}:{" "}
          {formatBirr(field.monthly_fee_per_player)}
        </span>
        {field.rating_count > 0 && (
          <span className="flex items-center gap-1">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
            {field.rating.toFixed(1)} ({field.rating_count})
          </span>
        )}
      </p>

      {/* Status control: the operator's main lever */}
      <div className="mt-4 rounded-[0.9rem] border border-[var(--pk-line)] px-4 py-4">
        <p className="text-[0.85rem] font-bold">{t("Pitch status", "የሜዳ ሁኔታ")}</p>
        <p className="mt-0.5 text-[0.74rem] text-[var(--pk-faint)]">
          {t(
            "This is what players see. Everything else about the field is set by an admin.",
            "ተጫዋቾች የሚያዩት ይህ ነው። ስለ ሜዳው ሌላው ሁሉ በአስተዳዳሪ ይዘጋጃል።",
          )}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {FIELD_STATUS_OPTIONS.map((option) => {
            const active = field.status === option.value;
            return (
              <button
                key={option.value}
                type="button"
                disabled={busy}
                aria-pressed={active}
                title={t(option.description, option.descriptionAm)}
                onClick={() =>
                  startTransition(() =>
                    setFieldStatus(field.id, option.value as FieldStatus),
                  )
                }
                className={cn(
                  "rounded-full border px-3.5 py-1.5 text-[0.78rem] font-bold transition-[color,background-color,border-color,transform] hover:border-pitch/50 active:scale-[0.98] disabled:opacity-60 motion-reduce:transform-none",
                  active
                    ? "border-pitch bg-pitch text-white shadow-[0_10px_22px_-12px_rgba(22,163,74,0.7)] hover:border-pitch"
                    : "border-[var(--pk-line)] text-[var(--pk-muted)]",
                )}
              >
                {t(option.label, option.labelAm)}
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-[0.74rem] text-[var(--pk-faint)]">
          {t(current?.description ?? "", current?.descriptionAm ?? "")}
        </p>
      </div>

      {/* Slots */}
      <div className="mt-4 flex items-center justify-between gap-3">
        <p className="text-[0.85rem] font-bold">{t("Time slots", "የሰዓት ክፍተቶች")}</p>
        {past.length > 0 && (
          <button
            type="button"
            onClick={() => setShowPast((v) => !v)}
            className="text-[0.76rem] font-bold text-[var(--pk-green)] underline-offset-4 hover:underline"
          >
            {showPast
              ? t("Hide past slots", "ያለፉ ክፍተቶችን ደብቅ")
              : t(`Show ${past.length} past`, `${past.length} ያለፉትን አሳይ`)}
          </button>
        )}
      </div>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        {shown.length > 0 ? (
          shown.map((s) => (
            <div
              key={s.id}
              className={cn(
                "flex items-center justify-between gap-2 rounded-[0.6rem] border border-[var(--pk-line)] px-3 py-2 text-sm",
                s.date < today && "opacity-70",
              )}
            >
              <span>
                {formatDate(s.date)} · {formatTimeRange(s.start_time, s.end_time)}
              </span>
              <span className="flex items-center gap-1.5">
                <Badge
                  variant={
                    s.status === "available"
                      ? "success"
                      : s.status === "booked"
                        ? "muted"
                        : "warning"
                  }
                >
                  {slotStatusLabel(s.status)}
                </Badge>
                {s.status !== "booked" && (
                  <button
                    type="button"
                    disabled={busy}
                    aria-label={t("Delete slot", "ክፍተቱን ሰርዝ")}
                    onClick={() => startTransition(() => deleteSlot(s.id))}
                    className="rounded-full p-1 text-[var(--pk-faint)] transition-colors hover:text-red-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </span>
            </div>
          ))
        ) : (
          <p className="text-[0.8rem] text-[var(--pk-faint)] sm:col-span-2">
            {t("No upcoming slots: add one below.", "መጪ ክፍተት የለም፣ ከታች አንድ ይጨምሩ።")}
          </p>
        )}
      </div>

      {/* Add slot */}
      <form action={formAction} className="mt-4 flex flex-wrap items-end gap-2.5">
        <input type="hidden" name="field_id" value={field.id} />
        <div>
          <Label htmlFor={`date-${field.id}`} className="text-xs text-[var(--pk-faint)]">
            {t("Date", "ቀን")}
          </Label>
          <Input
            id={`date-${field.id}`}
            name="date"
            type="date"
            required
            min={today}
            defaultValue={today}
            className="h-9 w-40 bg-transparent"
          />
        </div>
        <div>
          <Label htmlFor={`start-${field.id}`} className="text-xs text-[var(--pk-faint)]">
            {t("Start", "መጀመሪያ")}
          </Label>
          <Input
            id={`start-${field.id}`}
            name="start_time"
            type="time"
            required
            defaultValue="18:00"
            className="h-9 w-28 bg-transparent"
          />
        </div>
        <div>
          <Label htmlFor={`end-${field.id}`} className="text-xs text-[var(--pk-faint)]">
            {t("End", "መጨረሻ")}
          </Label>
          <Input
            id={`end-${field.id}`}
            name="end_time"
            type="time"
            required
            defaultValue="19:00"
            className="h-9 w-28 bg-transparent"
          />
        </div>
        <div>
          <Label htmlFor={`price-${field.id}`} className="text-xs text-[var(--pk-faint)]">
            {t("Price", "ዋጋ")}
          </Label>
          <Input
            id={`price-${field.id}`}
            name="price"
            type="number"
            min={0}
            defaultValue={field.price_per_hour}
            className="h-9 w-28 bg-transparent"
          />
        </div>
        <Button
          type="submit"
          size="sm"
          disabled={pending}
          className="shadow-[0_10px_22px_-12px_rgba(22,163,74,0.7)]"
        >
          {pending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Plus className="h-4 w-4" />
          )}{" "}
          {t("Add slot", "ቦታ ጨምር")}
        </Button>
      </form>
      {state.error && (
        <p className="mt-2 flex items-center gap-1.5 text-sm text-red-600 dark:text-red-400">
          <AlertCircle className="h-4 w-4" /> {state.error}
        </p>
      )}
      {state.ok && state.message && (
        <p className="mt-2 flex items-center gap-1.5 text-sm text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 className="h-4 w-4" /> {t(state.message, "ክፍተቱ ወጥቷል።")}
        </p>
      )}
    </div>
  );
}
