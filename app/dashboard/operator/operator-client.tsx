"use client";

import Link from "next/link";
import { useActionState, useMemo, useState, useTransition } from "react";
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CalendarClock,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  MapPin,
  Moon,
  Plus,
  ShieldAlert,
  Star,
  Sun,
  Trash2,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import { Reveal } from "@/components/reveal";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StarRating } from "@/components/rating-stars";
import { FieldStatusBadge, OperatorStatusBadge } from "@/components/status-badges";
import { FIELD_STATUS_OPTIONS } from "@/lib/auth/roles";
import { useT, useLanguage } from "@/lib/i18n";
import { useTheme } from "@/components/theme-provider";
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
 * Field operator home, per the Operator Dashboard design: controls up top,
 * the "Selam" editorial hero with the accepting bookings switch, then three
 * columns. Left: "Waiting on you". Middle: slot fills for the last seven days
 * and the dues collected this month. Right: a month calendar with the day's
 * bookings, and the operator's own card. Below that, every field with its
 * status control and slots, then the booking requests.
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
  const { lang, toggle: toggleLang } = useLanguage();
  const { toggle: toggleTheme } = useTheme();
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
      {/* Console header: language, theme, primary CTA. The mobile app bar
          already carries language and theme below lg, so they're desktop only. */}
      <header className="mb-8 flex flex-wrap items-center justify-end gap-2.5">
        <div className="hidden items-center gap-2 lg:flex">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={toggleLang}
            translate="no"
            className="notranslate"
            aria-label={lang === "am" ? "Switch to English" : "ወደ አማርኛ ቀይር"}
          >
            <span
              className={cn(
                "font-bold",
                lang === "en" ? "text-pitch" : "text-muted-foreground",
              )}
            >
              EN
            </span>
            <span className="text-muted-foreground/40">/</span>
            <span
              className={cn(
                "font-ethiopic font-bold",
                lang === "am" ? "text-pitch" : "text-muted-foreground",
              )}
            >
              አማ
            </span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={toggleTheme}
            aria-label={t("Toggle light or dark theme", "ብርሃን ወይም ጨለማ ገጽታ ቀይር")}
          >
            <Sun className="hidden dark:block" />
            <Moon className="dark:hidden" />
          </Button>
          <span aria-hidden className="h-6 w-px bg-border" />
        </div>
        <Button
          asChild
          className="shadow-[0_10px_22px_-12px_rgba(22,163,74,0.7)]"
        >
          <Link href="/dashboard/operator/calendar">
            <Plus />
            {t("Publish slots", "ክፍተቶች ያውጡ")}
          </Link>
        </Button>
      </header>

      {/* Editorial hero + the accepting bookings switch */}
      <Reveal as="section" className="mb-2 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="mb-1 text-[1.05rem] text-muted-foreground">
            {t(`Selam, ${firstName}.`, `ሰላም ${firstName}።`)}
          </p>
          {lang === "am" ? (
            <h1
              lang="am"
              className="font-ethiopic text-[length:clamp(1.8rem,2.8vw,2.3rem)] font-normal leading-[1.2]"
            >
              እንኳን ወደ ሜዳዎችዎ ተመለሱ።
            </h1>
          ) : (
            <>
              <span className="sr-only">Welcome back to your pitches.</span>
              {/* lang="tr" turns the uppercase i into a dotted İ, matching
                  the editorial tier everywhere else on the site. */}
              <h1
                aria-hidden="true"
                lang="tr"
                className="kx-editorial text-[length:clamp(2rem,3vw,2.6rem)] text-foreground"
              >
                Welcome back to your{" "}
                <span className="kx-editorial__accent text-pitch dark:text-pitch-light">
                  pitches
                </span>
                .
              </h1>
            </>
          )}
          <p className="mt-3 max-w-[56ch] text-[0.95rem] text-muted-foreground [text-wrap:pretty]">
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
          <div className="flex items-center gap-3 rounded-full border border-border bg-card py-2.5 pl-4 pr-3 shadow-sm">
            <span className="whitespace-nowrap text-[0.85rem] font-semibold">
              {t("Accepting bookings", "ማስያዣ በመቀበል ላይ")}
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={accepting}
              aria-label={t("Toggle accepting bookings", "ማስያዣ መቀበልን ቀይር")}
              disabled={busy}
              onClick={() =>
                startTransition(() => setAcceptingBookings(!accepting))
              }
              className={cn(
                "relative inline-flex h-[26px] w-[46px] shrink-0 items-center rounded-full p-[3px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pitch focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-60",
                accepting ? "bg-pitch" : "bg-muted",
              )}
            >
              <span
                className={cn(
                  "h-5 w-5 rounded-full shadow-[0_1px_2px_rgba(11,18,32,0.3)] transition-transform",
                  accepting
                    ? "translate-x-5 bg-white"
                    : "translate-x-0 bg-muted-foreground/70",
                )}
              />
            </button>
          </div>
        )}
      </Reveal>
      {fields.length > 0 && (
        <Reveal as="p" delay={40} className="mb-6 text-right text-xs text-muted-foreground sm:mb-7">
          {accepting
            ? t(
                "Slots are on sale. Paid groups hold their time.",
                "ክፍተቶች በሽያጭ ላይ ናቸው። የከፈሉ ቡድኖች ጊዜያቸውን ይይዛሉ።",
              )
            : t(
                "New requests are paused. Existing paid bookings stay held.",
                "አዲስ ጥያቄዎች ቆመዋል። የተከፈሉ ማስያዣዎች ተይዘው ይቆያሉ።",
              )}
        </Reveal>
      )}

      {operator.ratingCount >= 3 && operator.rating > 0 && operator.rating < 3 && (
        <Reveal
          delay={60}
          className="mb-6 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <span>
            {t(
              "Players are rating you below 3 on average. An admin reviews operators whose scores stay low, so it's worth sorting out whatever is behind it.",
              "ተጫዋቾች በአማካይ ከ3 በታች እየገመገሙዎት ነው። አስተዳዳሪ ውጤታቸው ዝቅተኛ የሆኑ አንቀሳቃሾችን ይገመግማል፣ ስለዚህ ከጀርባው ያለውን ማስተካከል ተገቢ ነው።",
            )}
          </span>
        </Reveal>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[308px_minmax(0,1fr)] xl:grid-cols-[308px_minmax(0,1fr)_320px]">
        {/* ---------------------------------------------------------------- */}
        {/* Waiting on you                                                   */}
        {/* ---------------------------------------------------------------- */}
        <Reveal delay={80} className="reveal-pop">
          <Card className="admin-card overflow-hidden border-amber-500/40">
            <div className="flex items-center gap-2 border-b border-border px-4 py-4 sm:px-5">
              <AlertCircle className="admin-card__icon h-[18px] w-[18px] shrink-0 text-amber-800 dark:text-amber-300" />
              <h2 className="flex-1 text-[1.02rem] font-bold">
                {t("Waiting on you", "እርስዎን በመጠበቅ ላይ")}
              </h2>
              {(() => {
                const count =
                  (pendingBookings.length > 0 ? 1 : 0) +
                  (unpaidPlayers > 0 ? 1 : 0) +
                  fieldsWithoutSlots.length +
                  (openEscalations.length > 0 ? 1 : 0);
                return count > 0 ? (
                  <Badge variant="warning">{count}</Badge>
                ) : (
                  <Badge variant="success">{t("Clear", "ባዶ")}</Badge>
                );
              })()}
            </div>
            <div className="grid gap-2 p-3 sm:p-4">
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
              {pendingBookings.length === 0 &&
                unpaidPlayers === 0 &&
                fieldsWithoutSlots.length === 0 &&
                openEscalations.length === 0 && (
                  <div className="flex items-center gap-[0.65rem] px-1 py-2 text-[0.85rem] text-muted-foreground">
                    <Check className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-300" />
                    <span>
                      {fields.length === 0
                        ? t("Nothing to do until a field is assigned", "ሜዳ እስኪመደብ ድረስ የሚሰራ የለም")
                        : t("Nothing waiting on you", "እርስዎን የሚጠብቅ ነገር የለም")}
                    </span>
                  </div>
                )}
            </div>
          </Card>
        </Reveal>

        {/* ---------------------------------------------------------------- */}
        {/* Slot fills + dues                                                */}
        {/* ---------------------------------------------------------------- */}
        <div className="flex min-w-0 flex-col gap-5">
          <Reveal delay={120} className="reveal-pop">
            <Card className="admin-card p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold">
                  {t("Slot fills, last 7 days", "የክፍተት ሙሌት፣ ያለፉት 7 ቀናት")}
                </h2>
                {operator.subCity && <Badge variant="muted">{operator.subCity}</Badge>}
              </div>
              <p className="mt-3 text-[1.9rem] font-extrabold leading-none tracking-tight">
                {weekBooked}
              </p>
              <p className="mb-4 mt-1 text-xs text-muted-foreground">
                {t(
                  `booked of ${weekTotal} published slot${weekTotal === 1 ? "" : "s"}`,
                  `ከታተሙ ${weekTotal} ክፍተቶች ተይዘዋል`,
                )}
              </p>
              <div className="flex h-24 items-end justify-between gap-2">
                {last7.map((d, i) => {
                  const isToday = i === 6;
                  const height =
                    d.total === 0
                      ? 6
                      : Math.max(10, Math.round((d.booked / weekPeak) * 100));
                  return (
                    <span
                      key={d.key}
                      className="flex h-full max-w-[34px] flex-1 items-end"
                      title={t(
                        `${formatDate(d.key)}: ${d.booked} booked of ${d.total}`,
                        `${formatDate(d.key)}፡ ከ${d.total} ${d.booked} ተይዟል`,
                      )}
                    >
                      <span
                        className={cn(
                          "op-bar w-full rounded-full",
                          d.total === 0
                            ? "bg-muted"
                            : isToday
                              ? "bg-pitch"
                              : "bg-[rgba(34,197,94,0.22)]",
                        )}
                        style={{ height: `${height}%`, animationDelay: `${i * 50}ms` }}
                      />
                    </span>
                  );
                })}
              </div>
              <div className="mt-2 flex justify-between gap-2 text-center text-[0.68rem] text-muted-foreground">
                {last7.map((d, i) => {
                  const wd = WEEKDAYS[weekdayIndex(d.key)];
                  return (
                    <span key={d.key} className="max-w-[34px] flex-1">
                      {i === 6 ? (
                        <span className="inline-grid h-[18px] min-w-[18px] place-items-center rounded-full bg-pitch px-1 font-bold text-white">
                          {t(wd.en, wd.am)}
                        </span>
                      ) : (
                        t(wd.en, wd.am)
                      )}
                    </span>
                  );
                })}
              </div>
            </Card>
          </Reveal>

          <Reveal delay={160} className="reveal-pop">
            <Card className="admin-card p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold">
                  {t(`Dues collected, ${formatMonth(period)}`, `ክፍያዎች፣ ${formatMonth(period)}`)}
                </h2>
                {expected > 0 && (
                  <Badge variant={duesPct >= 50 ? "success" : "warning"}>
                    {duesPct}%
                  </Badge>
                )}
              </div>
              <p className="mt-3 text-[1.9rem] font-extrabold leading-none tracking-tight">
                {formatBirr(collected)}
              </p>
              <p className="mb-4 mt-1 text-xs text-muted-foreground [text-wrap:pretty]">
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
                          "op-bar max-w-[14px] flex-1 rounded-full",
                          paid ? "bg-[rgba(34,197,94,0.65)]" : "bg-muted",
                        )}
                        style={{ height: `${height}%`, animationDelay: `${i * 25}ms` }}
                      />
                    );
                  })}
                </div>
              ) : (
                <div className="grid h-[72px] place-items-center rounded-xl border border-dashed border-border text-xs text-muted-foreground">
                  {t("Dues appear here once a group forms", "ቡድን ሲፈጠር ክፍያዎች እዚህ ይታያሉ")}
                </div>
              )}
              <p className="mt-4 text-[0.72rem] text-muted-foreground [text-wrap:pretty]">
                {t(
                  "Even when a group has paid as a whole, you track each player separately.",
                  "ቡድኑ በሙሉ ቢከፍልም እያንዳንዱን ተጫዋች ለብቻ ይከታተላሉ።",
                )}
              </p>
              <div className="mt-3 border-t border-border pt-2.5">
                <Button asChild variant="link" size="sm" className="px-0">
                  <Link href="/dashboard/operator/groups">
                    {t("Groups & dues", "ቡድኖች እና ክፍያ")} <ArrowRight />
                  </Link>
                </Button>
              </div>
            </Card>
          </Reveal>
        </div>

        {/* ---------------------------------------------------------------- */}
        {/* Right rail: month calendar + the operator's own card            */}
        {/* ---------------------------------------------------------------- */}
        <div className="flex min-w-0 flex-col gap-5 lg:col-span-2 xl:col-span-1">
          <Reveal delay={200} className="reveal-pop">
            <MiniCalendar fields={fields} bookings={bookings} today={today} />
          </Reveal>

          <Reveal delay={240} className="reveal-pop">
            <Card className="admin-card p-5">
              <div className="flex flex-col items-center text-center">
                <span className="grid h-[88px] w-[88px] place-items-center rounded-full border-2 border-dashed border-pitch/50 p-[5px]">
                  {operator.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={operator.avatarUrl}
                      alt=""
                      className="h-full w-full rounded-full object-cover"
                    />
                  ) : (
                    <span className="grid h-full w-full place-items-center rounded-full bg-gradient-to-br from-[#3BBE74] to-[#149049] text-2xl font-bold text-white">
                      {initials(operator.name) || "?"}
                    </span>
                  )}
                </span>
                <p className="mt-3 text-[1.02rem] font-bold">{operator.name}</p>
                <div className="mt-1.5 flex flex-wrap items-center justify-center gap-1.5">
                  <Badge variant="muted">{t("Field operator", "የሜዳ አንቀሳቃሽ")}</Badge>
                  <OperatorStatusBadge status={operator.status} />
                </div>
                {operator.subCity && (
                  <p className="mt-2 text-xs text-muted-foreground">
                    {t(`Covers ${operator.subCity}`, `${operator.subCity}ን ይሸፍናሉ`)}
                  </p>
                )}
                {/* Players rate operators too. You see the same score they do. */}
                <StarRating
                  score={operator.rating}
                  count={operator.ratingCount}
                  className="mt-2.5"
                />
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2">
                <QuickAction
                  href="/dashboard/operator/calendar"
                  icon={CalendarDays}
                  label={t("Publish slots", "ክፍተቶች ያውጡ")}
                />
                <QuickAction
                  href="/dashboard/operator/groups"
                  icon={Wallet}
                  label={t("Mark paid", "ክፍያ ምልክት")}
                />
                <QuickAction
                  href="#fields"
                  icon={Building2}
                  label={t("Field status", "የሜዳ ሁኔታ")}
                />
              </div>

              <div className="mt-4 border-t border-border pt-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[0.8rem] font-semibold">
                    {t("Monthly dues", "የወር ክፍያዎች")}
                  </p>
                  <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                    {duesPct}%
                  </span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className="admin-bar-fill h-full rounded-full bg-emerald-700 dark:bg-emerald-300"
                    style={{ width: `${duesPct}%` }}
                  />
                </div>
                <p className="mt-3 text-[0.72rem] text-muted-foreground [text-wrap:pretty]">
                  {t(
                    `Reliability ${Math.round(operator.reliability)}%. On time attendance and payments.`,
                    `አስተማማኝነት ${Math.round(operator.reliability)}%። በሰዓቱ መገኘት እና ክፍያ።`,
                  )}
                </p>
              </div>
            </Card>
          </Reveal>
        </div>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Fields you manage                                                  */}
      {/* ------------------------------------------------------------------ */}
      <section id="fields" className="mt-10 scroll-mt-20">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-[1.15rem] font-bold">
            {t("Fields you manage", "የሚያስተዳድሯቸው ሜዳዎች")}
          </h2>
          <Badge variant="muted">{fields.length}</Badge>
        </div>
        <div className="grid gap-5">
          {fields.length > 0 ? (
            fields.map((field, i) => (
              <Reveal key={field.id} delay={60 + i * 40} className="reveal-pop">
                <FieldManager field={field} today={today} />
              </Reveal>
            ))
          ) : (
            <Reveal className="reveal-pop">
              <div className="rounded-2xl border border-dashed border-border p-10 text-center">
                <p className="font-semibold">
                  {t("No field assigned yet", "እስካሁን የተመደበ ሜዳ የለም")}
                </p>
                <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
                  {t(
                    "Fields are registered by a Kuas Meda admin and assigned to you: you don't add your own. Once a field is assigned it appears here with its controls.",
                    "ሜዳዎች በ Kuas Meda አስተዳዳሪ ተመዝግበው ለእርስዎ ይመደባሉ፣ የራስዎን አይጨምሩም። ሜዳ ከተመደበ በኋላ ከመቆጣጠሪያዎቹ ጋር እዚህ ይታያል።",
                  )}
                </p>
              </div>
            </Reveal>
          )}
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* Bookings                                                           */}
      {/* ------------------------------------------------------------------ */}
      <section id="bookings" className="mt-10 scroll-mt-20">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-[1.15rem] font-bold">{t("Bookings", "ቦታ ማስያዣዎች")}</h2>
            <p className="mt-1 max-w-[62ch] text-sm text-muted-foreground [text-wrap:pretty]">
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
        <Reveal className="reveal-pop">
          <Card className="admin-card overflow-hidden">
            {bookings.length > 0 ? (
              <div className="divide-y divide-border">
                {bookings.map((b, i) => (
                  <div
                    key={b.id}
                    className="admin-row-in"
                    style={{ animationDelay: `${i * 40}ms` }}
                  >
                    <BookingRow booking={b} />
                  </div>
                ))}
              </div>
            ) : (
              <p className="p-6 text-center text-sm text-muted-foreground">
                {t("No bookings yet.", "እስካሁን ቦታ ማስያዣ የለም።")}
              </p>
            )}
          </Card>
        </Reveal>
      </section>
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
        "admin-listrow group flex items-center gap-3 rounded-[0.8rem] border px-3 py-2.5 transition-colors",
        warning
          ? "border-amber-500/45 bg-amber-500/[0.06] hover:bg-amber-500/[0.12]"
          : "border-border hover:bg-muted",
      )}
    >
      <span
        className={cn(
          "grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full",
          warning
            ? "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300"
            : "bg-[rgba(34,197,94,0.12)] text-pitch",
        )}
      >
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[0.85rem] font-semibold leading-[1.3]">{title}</span>
        {sub && (
          <span className="block truncate text-[0.72rem] text-muted-foreground">{sub}</span>
        )}
      </span>
      <ChevronRight
        className={cn(
          "h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5",
          warning ? "text-amber-800 dark:text-amber-300" : "text-muted-foreground",
        )}
      />
    </Link>
  );
}

// --- Profile card: quick action -------------------------------------------

function QuickAction({
  href,
  icon: Icon,
  label,
}: {
  href: string;
  icon: LucideIcon;
  label: string;
}) {
  return (
    <Link
      href={href}
      className="flex flex-col items-center gap-1.5 rounded-[0.8rem] border border-border bg-card px-1 py-3 text-center text-[0.66rem] font-semibold leading-tight transition-[background-color,transform] hover:-translate-y-0.5 hover:bg-muted active:translate-y-0 active:scale-[0.98] motion-reduce:transform-none"
    >
      <Icon className="h-4 w-4 text-pitch" />
      <span>{label}</span>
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
    <Card className="admin-card relative overflow-hidden px-5 py-4">
      <span
        aria-hidden
        className="pointer-events-none absolute -right-[46px] -top-[46px] h-[170px] w-[170px] rounded-full bg-[radial-gradient(circle,rgba(74,222,128,0.28),transparent_68%)]"
      />
      <div className="relative mb-3 flex items-center gap-1.5">
        <h2 className="flex-1 text-[1.05rem] font-bold tracking-tight">
          {monthName(view.m, lang)}{" "}
          <span className="font-extrabold text-pitch">{view.y}</span>
        </h2>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="h-7 w-7"
          aria-label={t("Previous month", "ያለፈው ወር")}
          onClick={() => setView(shiftMonth(view.y, view.m, -1))}
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </Button>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="h-7 w-7"
          aria-label={t("Next month", "ቀጣዩ ወር")}
          onClick={() => setView(shiftMonth(view.y, view.m, 1))}
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </div>

      <div className="grid grid-cols-7 gap-[2px] text-center text-[0.62rem] font-bold uppercase tracking-[0.08em] text-muted-foreground">
        {WEEKDAYS.map((d) => (
          <span key={d.en}>{t(d.en, d.am)}</span>
        ))}
      </div>
      <div className="mt-1.5 grid grid-cols-7 gap-[2px]">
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
                "relative grid h-[34px] place-items-center rounded-full text-[0.78rem] font-semibold transition-colors",
                isSel
                  ? "bg-pitch text-white"
                  : "text-foreground hover:bg-muted",
                isToday && !isSel && "shadow-[inset_0_0_0_1px_#16a34a]",
                list &&
                  "after:absolute after:bottom-[3px] after:left-1/2 after:h-1 after:w-1 after:-translate-x-1/2 after:rounded-full after:content-['']",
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

      <p className="mt-3 border-t border-border pt-3 text-xs text-muted-foreground">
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
                className="relative overflow-hidden rounded-[0.7rem] border border-border bg-card px-3 py-2.5"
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
                <p className="mt-0.5 truncate text-[0.7rem] text-muted-foreground">
                  {b.group?.title ?? t("Booking", "ቦታ ማስያዣ")} · {b.field?.name}
                </p>
              </div>
            );
          })
        ) : (
          <div className="rounded-[0.7rem] border border-dashed border-border p-3 text-center text-[0.72rem] text-muted-foreground">
            {selOpen > 0
              ? t("No bookings this day. Slots are open.", "በዚህ ቀን ማስያዣ የለም። ክፍተቶች ክፍት ናቸው።")
              : t("No bookings and no open slots this day.", "በዚህ ቀን ማስያዣም ክፍት ክፍተትም የለም።")}
          </div>
        )}
      </div>
      <div className="mt-3 border-t border-border pt-2.5">
        <Button asChild variant="link" size="sm" className="px-0">
          <Link href="/dashboard/operator/calendar">
            {t("Full calendar", "ሙሉ የቀን መቁጠሪያ")} <ArrowRight />
          </Link>
        </Button>
      </div>
    </Card>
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
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
      <div className="min-w-0">
        <p className="font-semibold">
          {b.group?.title ?? b.field?.name ?? t("Booking", "ቦታ ማስያዣ")}
        </p>
        <p className="text-sm text-muted-foreground">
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
    <Card className="admin-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="flex flex-wrap items-center gap-2 font-bold">
            {field.name}
            <Badge variant="outline">{field.field_type}</Badge>
            <FieldStatusBadge status={field.status} />
          </h3>
          <p className="mt-1 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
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
        </div>
        <Badge variant="muted">
          {t(
            `${upcoming.length} upcoming slot${upcoming.length === 1 ? "" : "s"}`,
            `${upcoming.length} መጪ ክፍተት`,
          )}
        </Badge>
      </div>

      {/* Status control: the operator's main lever */}
      <div className="mt-5 rounded-xl border border-border bg-muted/40 p-4">
        <p className="text-sm font-semibold">{t("Pitch status", "የሜዳ ሁኔታ")}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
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
                  "rounded-full border px-3.5 py-1.5 text-sm font-medium transition-[color,background-color,border-color,transform] active:scale-[0.98] disabled:opacity-60 motion-reduce:transform-none",
                  active
                    ? "border-pitch bg-pitch text-white shadow-[0_10px_22px_-12px_rgba(22,163,74,0.7)]"
                    : "border-border bg-card hover:bg-muted active:bg-muted",
                )}
              >
                {t(option.label, option.labelAm)}
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          {t(current?.description ?? "", current?.descriptionAm ?? "")}
        </p>
      </div>

      {/* Slots */}
      <div className="mt-4 flex items-center justify-between gap-3">
        <p className="text-sm font-semibold">{t("Time slots", "የሰዓት ክፍተቶች")}</p>
        {past.length > 0 && (
          <button
            type="button"
            onClick={() => setShowPast((v) => !v)}
            className="text-xs font-semibold text-pitch underline-offset-4 hover:underline"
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
                "flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2 text-sm",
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
                    className="rounded-full p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </span>
            </div>
          ))
        ) : (
          <p className="text-sm text-muted-foreground sm:col-span-2">
            {t("No upcoming slots: add one below.", "መጪ ክፍተት የለም፣ ከታች አንድ ይጨምሩ።")}
          </p>
        )}
      </div>

      {/* Add slot */}
      <form
        action={formAction}
        className="mt-4 flex flex-wrap items-end gap-2 rounded-xl bg-muted/50 p-3"
      >
        <input type="hidden" name="field_id" value={field.id} />
        <div>
          <Label htmlFor={`date-${field.id}`} className="text-xs">
            {t("Date", "ቀን")}
          </Label>
          <Input
            id={`date-${field.id}`}
            name="date"
            type="date"
            required
            min={today}
            defaultValue={today}
            className="h-9 w-40"
          />
        </div>
        <div>
          <Label htmlFor={`start-${field.id}`} className="text-xs">
            {t("Start", "መጀመሪያ")}
          </Label>
          <Input
            id={`start-${field.id}`}
            name="start_time"
            type="time"
            required
            defaultValue="18:00"
            className="h-9 w-28"
          />
        </div>
        <div>
          <Label htmlFor={`end-${field.id}`} className="text-xs">
            {t("End", "መጨረሻ")}
          </Label>
          <Input
            id={`end-${field.id}`}
            name="end_time"
            type="time"
            required
            defaultValue="19:00"
            className="h-9 w-28"
          />
        </div>
        <div>
          <Label htmlFor={`price-${field.id}`} className="text-xs">
            {t("Price", "ዋጋ")}
          </Label>
          <Input
            id={`price-${field.id}`}
            name="price"
            type="number"
            min={0}
            defaultValue={field.price_per_hour}
            className="h-9 w-28"
          />
        </div>
        <Button type="submit" size="sm" disabled={pending}>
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
    </Card>
  );
}
