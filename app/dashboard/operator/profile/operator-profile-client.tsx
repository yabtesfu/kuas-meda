"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertCircle,
  BarChart3,
  Bell,
  Camera,
  CalendarCheck,
  CheckCircle2,
  Loader2,
  MapPin,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { Reveal } from "@/components/reveal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PhoneInput } from "@/components/phone-input";
import { OperatorStatusBadge } from "@/components/status-badges";
import { useT, useLanguage } from "@/lib/i18n";
import { cn, formatBirr, formatMonth, initials } from "@/lib/utils";
import { daysInMonth, minutesBetween, parseKey } from "@/lib/operator/calendar";
import { updateAvatar } from "@/app/profile/actions";
import type { BookingWithRelations, Profile } from "@/types/database";
import type { OperatorField, OperatorGroup } from "@/lib/data/operator";
import {
  updateOperatorProfile,
  updateOperatorEmail,
  updateOperatorPassword,
  type AccountState,
} from "./actions";

const INITIAL: AccountState = { ok: false };

/** Which of the bell's feeds this device cares about. Display preference
 * only, so it lives in localStorage, not the database. */
const NOTIF_PREFS_KEY = "km-operator-notif-prefs";

const RING = 2 * Math.PI * 30;

/**
 * The operator's profile, per the Kuas Meda Operator Profile artboard: the
 * Anton title over its growing accent bar, the navy identity card with the
 * drifting halos and the reliability ring, the operations radar (this month
 * against last month, from real slot, dues and booking data), recent
 * bookings, notification switches, the statistics rings, and the permissions
 * card with the door to the admin.
 */
export default function OperatorProfileClient({
  profile,
  email,
  fields,
  bookings,
  groupsThisMonth,
  groupsLastMonth,
  period,
  lastPeriod,
  openEditor = false,
}: {
  profile: Profile;
  email: string;
  fields: OperatorField[];
  bookings: BookingWithRelations[];
  groupsThisMonth: OperatorGroup[];
  groupsLastMonth: OperatorGroup[];
  /** Billing months, as `yyyy-mm-01`. */
  period: string;
  lastPeriod: string;
  /** Land with the edit dialog already up, from the Settings menu item. */
  openEditor?: boolean;
}) {
  const t = useT();
  const { lang } = useLanguage();
  const [editing, setEditing] = useState(openEditor);

  const subCity = profile.operator_sub_city;
  const reliability = Math.round(profile.reliability_score);
  const slots = fields.flatMap((f) => f.slots);

  const thisM = monthMetrics(period, slots, bookings, groupsThisMonth, profile);
  const lastM = monthMetrics(lastPeriod, slots, bookings, groupsLastMonth, profile);

  const cancelled = bookings.filter((b) => b.status === "cancelled").length;
  const revenue =
    thisM.collected +
    bookings
      .filter(
        (b) =>
          b.payment_status === "paid" &&
          b.status !== "cancelled" &&
          b.slot?.date.startsWith(period.slice(0, 7)),
      )
      .reduce((n, b) => n + (b.slot?.price ?? 0), 0);

  const axes = [
    { en: "Occupancy", am: "የመያዝ መጠን" },
    { en: "Dues collected", am: "የተሰበሰበ ክፍያ" },
    { en: "Player rating", am: "የተጫዋች ደረጃ" },
    { en: "Reliability", am: "ታማኝነት" },
    { en: "Slot coverage", am: "የክፍተት ሽፋን" },
    { en: "Approvals", am: "ማጽደቆች" },
  ];
  // Axis label spots around the hexagon, as percentages of the radar box.
  const axisPos = [
    { left: "50%", top: "8%" },
    { left: "84%", top: "26%" },
    { left: "84%", top: "72%" },
    { left: "50%", top: "89%" },
    { left: "16%", top: "72%" },
    { left: "16%", top: "26%" },
  ];

  return (
    <>
      {/* Title, the growing accent bar, the sub city chip, edit. */}
      <section className="fo-up mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          {lang === "am" ? (
            <h1 lang="am" className="font-ethiopic text-[length:clamp(1.5rem,2.4vw,2.1rem)] font-normal leading-[1.2]">
              የሜዳ አንቀሳቃሽ መገለጫ
            </h1>
          ) : (
            <>
              <span className="sr-only">Field operator&apos;s profile</span>
              <h1
                aria-hidden="true"
                lang="tr"
                className="kx-editorial text-[length:clamp(1.7rem,2.6vw,2.3rem)] leading-[1.1] tracking-[0.02em]"
              >
                Field operator&apos;s profile
              </h1>
            </>
          )}
          <span
            aria-hidden
            className="mt-2 block h-[3px] w-[52px] origin-left rounded-[3px] bg-gradient-to-r from-[#3BBE74] to-[#149049]"
            style={{ animation: "fo-grow 0.6s var(--kx-ease-out) 0.3s both" }}
          />
          <span className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-pitch/35 bg-[rgba(34,197,94,0.08)] px-3.5 py-1.5 text-[0.82rem] font-bold">
            <MapPin className="h-[15px] w-[15px] text-[var(--pk-green)]" />
            {subCity
              ? t(`Operating in ${subCity}, Addis Ababa`, `በ${subCity}፣ አዲስ አበባ የሚሰራ`)
              : t("Operating in Addis Ababa", "በአዲስ አበባ የሚሰራ")}
          </span>
        </div>
        {!editing && (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="shrink-0 whitespace-nowrap rounded-full bg-gradient-to-br from-[#3BBE74] to-[#149049] px-5 py-2.5 font-heavy text-[0.88rem] font-black text-white shadow-[0_10px_22px_-12px_rgba(22,163,74,0.7)] transition-[filter] hover:brightness-110"
          >
            {t("Edit profile", "መገለጫ ያርትዑ")}
          </button>
        )}
      </section>

      {editing && (
        <EditPanel
          profile={profile}
          email={email}
          onClose={() => setEditing(false)}
        />
      )}

      <div className="grid items-stretch gap-6 lg:grid-cols-[minmax(280px,380px)_minmax(0,1fr)]">
        {/* -------------------------------------------------------------- */}
        {/* Identity card                                                  */}
        {/* -------------------------------------------------------------- */}
        <Reveal delay={60} className="reveal-pop">
        <section className="relative flex h-full flex-col items-center overflow-hidden rounded-[1.4rem] bg-[linear-gradient(165deg,#1a2a45,#0b1220_78%)] px-6 pb-5 pt-6 text-center text-white shadow-[0_18px_40px_-18px_rgba(11,18,32,0.8)]">
          <span
            aria-hidden
            className="absolute -left-[55px] -top-[70px] h-[180px] w-[180px] rounded-full bg-[rgba(34,197,94,0.07)]"
            style={{ animation: "fo-float 11s ease-in-out infinite" }}
          />
          <span
            aria-hidden
            className="absolute -right-[45px] bottom-[110px] h-[130px] w-[130px] rounded-full bg-[rgba(255,255,255,0.05)]"
            style={{ animation: "fo-float2 14s ease-in-out infinite" }}
          />
          <p className="relative mt-1 text-[1.35rem] font-extrabold tracking-tight">
            {profile.full_name}
          </p>
          <p className="relative mt-1 text-[0.84rem] text-white/65">
            {t("Field operator", "የሜዳ አንቀሳቃሽ")}
            {subCity && ` · ${subCity}`}
          </p>

          <AvatarRing profile={profile} reliability={reliability} />

          <OperatorStatusBadge status={profile.operator_status} />
          <p className="relative mt-2 text-[0.72rem] text-white/50">
            {t(
              `Operator since ${formatMonth(`${profile.created_at.slice(0, 7)}-01`)}`,
              `ከ${formatMonth(`${profile.created_at.slice(0, 7)}-01`)} ጀምሮ አንቀሳቃሽ`,
            )}
          </p>
          <span aria-hidden className="mt-auto block h-px w-full bg-white/10" />
          <div className="relative flex w-full justify-around gap-2 pt-3.5">
            {[
              { label: t("Reliability", "ታማኝነት"), value: `${reliability}%` },
              { label: t("Occupancy", "መያዝ"), value: `${Math.round(thisM.occupancy * 100)}%` },
              { label: t("Fields", "ሜዳዎች"), value: String(fields.length) },
            ].map((s) => (
              <div key={s.label}>
                <p className="text-[0.66rem] font-bold uppercase tracking-[0.1em] text-white/60">
                  {s.label}
                </p>
                <p className="mt-0.5 text-[1.25rem] font-extrabold">{s.value}</p>
              </div>
            ))}
          </div>
        </section>
        </Reveal>

        {/* -------------------------------------------------------------- */}
        {/* Operations radar                                               */}
        {/* -------------------------------------------------------------- */}
        <Reveal delay={120} className="reveal-pop">
        <section className="fo-card h-full p-5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <span className="flex items-center gap-2">
              <IconChip icon={Activity} />
              <h2 className="fo-card-title">{t("Operations radar", "የስራ ራዳር")}</h2>
            </span>
            <div className="flex flex-wrap gap-4">
              <span className="flex items-center gap-1.5 text-[0.74rem] font-bold text-[var(--pk-muted)]">
                <span aria-hidden className="h-2.5 w-2.5 rounded-[3px] bg-[var(--pk-green)]" />
                {t("This month", "በዚህ ወር")}
              </span>
              <span className="flex items-center gap-1.5 text-[0.74rem] font-bold text-[var(--pk-muted)]">
                <span aria-hidden className="h-2.5 w-2.5 rounded-[3px] bg-amber-500" />
                {t("Last month", "ባለፈው ወር")}
              </span>
            </div>
          </div>

          <div className="mt-1 grid place-items-center">
            <div className="relative w-full max-w-[430px]">
              <svg viewBox="0 0 220 230" className="block h-auto w-full">
                <g fill="none" stroke="rgba(var(--fo-ink-rgb),0.14)" strokeWidth="1">
                  <polygon points="110,30 179.3,70 179.3,150 110,190 40.7,150 40.7,70" />
                  <polygon points="110,57 155.9,83.5 155.9,136.5 110,163 64.1,136.5 64.1,83.5" />
                  <polygon points="110,83 133.4,96.5 133.4,123.5 110,137 86.6,123.5 86.6,96.5" />
                  <path d="M110 110 L110 30 M110 110 L179.3 70 M110 110 L179.3 150 M110 110 L110 190 M110 110 L40.7 150 M110 110 L40.7 70" />
                </g>
                <RadarShape
                  values={lastM.radar}
                  fill="rgba(245,158,11,0.14)"
                  stroke="#f59e0b"
                  delay="0.5s"
                />
                <RadarShape
                  values={thisM.radar}
                  fill="rgba(34,197,94,0.18)"
                  stroke="var(--pk-green)"
                  delay="0.65s"
                />
              </svg>
              {axes.map((a, i) => (
                <span
                  key={a.en}
                  className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap text-[0.68rem] font-semibold text-[var(--pk-muted)]"
                  style={axisPos[i]}
                >
                  {t(a.en, a.am)}
                </span>
              ))}
            </div>
          </div>
          <div className="mt-2 rounded-[0.7rem] bg-[var(--pk-hover)] px-3.5 py-3 text-[0.8rem] text-[var(--pk-muted)]">
            <strong className="text-[var(--pk-ink)]">{t("Insight:", "ግንዛቤ፡")}</strong>{" "}
            {thisM.occupancy >= lastM.occupancy
              ? t(
                  "Occupancy grew this month. Friday evening slots fill first, publish weekend slots early.",
                  "በዚህ ወር መያዝ ጨምሯል። የአርብ ማታ ክፍተቶች መጀመሪያ ይሞላሉ፤ የቅዳሜና እሁድ ክፍተቶችን ቀድመው ያውጡ።",
                )
              : t(
                  "Occupancy dipped this month. Publish the weekend slots early so groups find them first.",
                  "በዚህ ወር መያዝ ቀንሷል። ቡድኖች መጀመሪያ እንዲያገኙ የቅዳሜና እሁድ ክፍተቶችን ቀድመው ያውጡ።",
                )}
          </div>
        </section>
        </Reveal>
      </div>

      <div className="mt-6 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {/* -------------------------------------------------------------- */}
        {/* Recent bookings                                                */}
        {/* -------------------------------------------------------------- */}
        <Reveal delay={60} className="reveal-pop">
        <section className="fo-card h-full p-5">
          <span className="mb-3 flex items-center gap-2">
            <IconChip icon={CalendarCheck} />
            <h2 className="fo-card-title">{t("Recent bookings", "የቅርብ ጊዜ ማስያዣዎች")}</h2>
          </span>
          <div className="flex gap-2.5 px-2 pb-1.5 text-[0.68rem] font-bold uppercase tracking-[0.14em] text-[var(--pk-dim)]">
            <span className="flex-1">{t("Booking", "ማስያዣ")}</span>
            <span className="w-[52px] shrink-0">{t("Paid", "ተከፍሏል")}</span>
            <span className="shrink-0">{t("Hours", "ሰዓታት")}</span>
          </div>
          {bookings.length > 0 ? (
            bookings.slice(0, 5).map((b, i) => {
              const paid = b.payment_status === "paid";
              const mins = b.slot ? minutesBetween(b.slot.start_time, b.slot.end_time) : 0;
              const hours = mins % 60 === 0 ? `${mins / 60}h` : `${(mins / 60).toFixed(1)}h`;
              return (
                <div
                  key={b.id}
                  className={cn(
                    "flex items-center gap-2.5 rounded-[0.55rem] px-2 py-2.5 transition-colors hover:bg-[var(--pk-hover)]",
                    i % 2 === 1 && "bg-[rgba(var(--fo-ink-rgb),0.03)]",
                  )}
                >
                  <span className="min-w-0 flex-1 truncate text-[0.84rem] font-semibold">
                    {b.group?.title ?? b.field?.name ?? t("Booking", "ቦታ ማስያዣ")}
                  </span>
                  <span className="w-[52px] shrink-0">
                    <span
                      className={cn(
                        "inline-block rounded-full border px-2 py-[1px] text-[0.66rem] font-extrabold",
                        paid
                          ? "border-pitch/45 bg-[rgba(34,197,94,0.1)] text-[var(--pk-green)]"
                          : "border-[var(--pk-line)] text-[var(--pk-dim)]",
                      )}
                    >
                      {paid ? t("Yes", "አዎ") : t("No", "አይ")}
                    </span>
                  </span>
                  <span className="shrink-0 text-[0.8rem] font-bold text-[var(--pk-muted)]">
                    {hours}
                  </span>
                </div>
              );
            })
          ) : (
            <p className="rounded-[0.7rem] border-[1.5px] border-dashed border-[var(--pk-line-2)] p-5 text-center text-[0.78rem] text-[var(--pk-faint)]">
              {t("No bookings yet.", "እስካሁን ቦታ ማስያዣ የለም።")}
            </p>
          )}
        </section>
        </Reveal>

        {/* -------------------------------------------------------------- */}
        {/* Notification switches                                          */}
        {/* -------------------------------------------------------------- */}
        <NotifCard />

        {/* -------------------------------------------------------------- */}
        {/* Statistics rings                                               */}
        {/* -------------------------------------------------------------- */}
        <Reveal delay={140} className="reveal-pop md:col-span-2 xl:col-span-1">
        <section className="fo-card h-full p-5">
          <span className="mb-4 flex items-center gap-2">
            <IconChip icon={BarChart3} />
            <h2 className="fo-card-title">
              {t("Operator statistics", "የአንቀሳቃሽ ስታቲስቲክስ")}
            </h2>
          </span>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(96px,1fr))] justify-items-center gap-x-1.5 gap-y-4">
            <StatRing
              value={String(bookings.length)}
              pct={Math.min(1, bookings.length / 50)}
              color="var(--pk-green)"
              label={t("Total bookings", "ጠቅላላ ማስያዣዎች")}
              delay={0.25}
            />
            <StatRing
              value={`${Math.round(thisM.occupancy * 100)}%`}
              pct={thisM.occupancy}
              color="var(--pk-green)"
              label={t("Occupancy rate", "የመያዝ መጠን")}
              delay={0.33}
            />
            <StatRing
              value={String(cancelled)}
              pct={bookings.length ? cancelled / bookings.length : 0}
              color="#f87171"
              label={t("Cancellations", "ስረዛዎች")}
              delay={0.41}
            />
            <StatRing
              value={formatBirr(revenue)}
              pct={thisM.dues}
              color="#f59e0b"
              small
              label={t("Revenue this month", "የዚህ ወር ገቢ")}
              delay={0.49}
            />
            <StatRing
              value={`${reliability}%`}
              pct={reliability / 100}
              color="#4ade80"
              label={t("Reliability", "ታማኝነት")}
              delay={0.57}
            />
          </div>
        </section>
        </Reveal>
      </div>

      {/* ---------------------------------------------------------------- */}
      {/* Permissions                                                      */}
      {/* ---------------------------------------------------------------- */}
      <Reveal delay={60} className="reveal-pop mt-6">
      <section className="fo-card p-5">
        <span className="mb-4 flex items-center gap-2">
          <IconChip icon={ShieldCheck} />
          <h2 className="fo-card-title">{t("Your permissions", "የእርስዎ ፈቃዶች")}</h2>
        </span>
        <div className="grid gap-5 md:grid-cols-2">
          <div>
            <p className="mb-2.5 text-[0.68rem] font-bold uppercase tracking-[0.14em] text-[var(--pk-green)]">
              {t("You control", "እርስዎ ይቆጣጠራሉ")}
            </p>
            <div className="flex flex-col gap-2">
              <PermRow color="#16a34a" delay={0.32} strong>
                {t("Slots, prices and maintenance windows", "ክፍተቶች፣ ዋጋዎች እና የጥገና ጊዜያት")}
              </PermRow>
              <PermRow color="#f59e0b" delay={0.39} strong>
                {t(
                  "Bookings: approve, cancel, mark no shows",
                  "ማስያዣዎች፡ ማጽደቅ፣ መሰረዝ፣ አለመገኘት መመዝገብ",
                )}
              </PermRow>
              <PermRow color="#8b5cf6" delay={0.46} strong>
                {t("Field status and condition reports", "የሜዳ ሁኔታ እና ሪፖርቶች")}
              </PermRow>
            </div>
          </div>
          <div>
            <p className="mb-2.5 text-[0.68rem] font-bold uppercase tracking-[0.14em] text-[var(--pk-dim)]">
              {t("Admin only", "አስተዳዳሪ ብቻ")}
            </p>
            <div className="flex flex-col gap-2">
              <PermRow color="#94a3b8" delay={0.53}>
                {t("Assigning or reassigning fields", "ሜዳ መመደብ ወይም እንደገና መመደብ")}
              </PermRow>
              <PermRow color="#64748b" delay={0.6}>
                {t("Platform users and other operators", "የመድረክ ተጠቃሚዎች እና ሌሎች አንቀሳቃሾች")}
              </PermRow>
              <PermRow color="#475569" delay={0.67}>
                {t("Platform wide revenue and reports", "የመድረክ አቀፍ ገቢ እና ሪፖርቶች")}
              </PermRow>
            </div>
          </div>
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--pk-line)] pt-4">
          <p className="min-w-[180px] flex-1 text-[0.76rem] text-[var(--pk-faint)]">
            {t(
              "Every change is logged. Fair for players, fair for you.",
              "እያንዳንዱ ለውጥ ይመዘገባል። ለተጫዋቾች ፍትሃዊ፣ ለእርስዎም ፍትሃዊ።",
            )}
          </p>
          <Link
            href="/dashboard/operator/reach-admin"
            title={t(
              "Major status changes require admin approval.",
              "ትልቅ የሁኔታ ለውጦች የአስተዳዳሪ ፈቃድ ያስፈልጋቸዋል።",
            )}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-amber-500/50 px-4 py-2 font-heavy text-[0.76rem] font-black text-amber-600 transition-colors hover:bg-amber-500/10 dark:text-amber-400"
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            {t("Request deactivation", "እንዲቦዝን ይጠይቁ")}
          </Link>
        </div>
      </section>
      </Reveal>
    </>
  );
}

// --- Month metrics for the radar ---------------------------------------------

function monthMetrics(
  period: string,
  slots: OperatorField["slots"],
  bookings: BookingWithRelations[],
  groups: OperatorGroup[],
  profile: Profile,
) {
  const prefix = period.slice(0, 7);
  const { y, m } = parseKey(period);

  const monthSlots = slots.filter((s) => s.date.startsWith(prefix));
  const occupancy = monthSlots.length
    ? monthSlots.filter((s) => s.status === "booked").length / monthSlots.length
    : 0;
  const coverage = new Set(monthSlots.map((s) => s.date)).size / daysInMonth(y, m);

  const roster = groups.flatMap((g) =>
    g.roster
      .filter((r) => r.member.status === "active")
      .map((r) => ({
        fee: g.field.monthly_fee_per_player,
        amount: r.due?.status === "paid" ? r.due.amount : 0,
      })),
  );
  const expected = roster.reduce((n, r) => n + r.fee, 0);
  const collected = roster.reduce((n, r) => n + r.amount, 0);
  const dues = expected > 0 ? Math.min(1, collected / expected) : 0;

  const decided = bookings.filter(
    (b) => b.slot?.date.startsWith(prefix) && b.status !== "pending",
  );
  const approvals = decided.length
    ? decided.filter((b) => b.status === "approved" || b.status === "completed").length /
      decided.length
    : 0;

  return {
    occupancy,
    dues,
    collected,
    radar: [
      occupancy,
      dues,
      profile.rating / 5,
      profile.reliability_score / 100,
      coverage,
      approvals,
    ],
  };
}

/** One radar polygon: six values (0..1) around the hexagon's axes. */
function RadarShape({
  values,
  fill,
  stroke,
  delay,
}: {
  values: number[];
  fill: string;
  stroke: string;
  delay: string;
}) {
  const points = values.map((v, i) => {
    // Vertices start at the top and step 60 degrees clockwise; a small floor
    // keeps the shape visible while an account is still empty.
    const a = ((-90 + i * 60) * Math.PI) / 180;
    const r = 80 * Math.max(0.06, Math.min(1, v));
    return { x: 110 + r * Math.cos(a), y: 110 + r * Math.sin(a) };
  });
  return (
    <g
      className="fo-radar-in"
      style={{ transformOrigin: "110px 110px", animationDelay: delay }}
    >
      <polygon
        points={points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ")}
        fill={fill}
        stroke={stroke}
        strokeWidth="1.7"
      />
      {points.map((p, i) => (
        <circle key={i} cx={p.x.toFixed(1)} cy={p.y.toFixed(1)} r="2.5" fill={stroke} />
      ))}
    </g>
  );
}

// --- The identity card's avatar, ring and photo button ------------------------

function AvatarRing({ profile, reliability }: { profile: Profile; reliability: number }) {
  const t = useT();
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const circumference = 2 * Math.PI * 62;

  return (
    <>
      <span className="relative my-4 inline-grid h-[140px] w-[140px] place-items-center">
        <svg viewBox="0 0 140 140" width="140" height="140" className="absolute inset-0" aria-hidden>
          <circle cx="70" cy="70" r="62" fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="6" />
          {/* The arc is the reliability score, drawn from the top. */}
          <circle
            cx="70"
            cy="70"
            r="62"
            fill="none"
            stroke="#fff"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={`${((circumference * reliability) / 100).toFixed(1)} ${circumference.toFixed(1)}`}
            transform="rotate(-90 70 70)"
          />
          <circle cx="70" cy="8" r="6" fill="#fff" />
          <circle cx="70" cy="8" r="2.4" fill="#1a2a45" />
        </svg>
        {profile.avatar_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={profile.avatar_url}
            alt=""
            className="h-[106px] w-[106px] rounded-full object-cover"
          />
        ) : (
          <span className="grid h-[106px] w-[106px] place-items-center rounded-full bg-white/15 text-[2rem] font-extrabold">
            {initials(profile.full_name) || "?"}
          </span>
        )}
        <button
          type="button"
          title={t("Change photo", "ፎቶ ይቀይሩ")}
          aria-label={t("Change photo", "ፎቶ ይቀይሩ")}
          disabled={busy}
          onClick={() => inputRef.current?.click()}
          className="absolute bottom-2 right-1 grid h-[30px] w-[30px] place-items-center rounded-full border-2 border-white/80 bg-[var(--pk-green)] text-[#0b1017] transition-transform hover:scale-110 disabled:opacity-60"
        >
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Camera className="h-3.5 w-3.5" />}
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            setError(null);
            const data = new FormData();
            data.append("avatar", file);
            startTransition(async () => {
              const res = await updateAvatar(data);
              if (res.ok) router.refresh();
              else setError(res.error ?? t("Could not upload the photo.", "ፎቶውን መስቀል አልተቻለም።"));
            });
          }}
        />
      </span>
      {error && (
        <p className="relative -mt-2 mb-2 text-[0.72rem] text-red-300">{error}</p>
      )}
    </>
  );
}

// --- Edit panel: profile, email and password ----------------------------------

function EditPanel({
  profile,
  email,
  onClose,
}: {
  profile: Profile;
  email: string;
  onClose: () => void;
}) {
  const t = useT();
  const [profileState, profileAction, profilePending] = useActionState(
    updateOperatorProfile,
    INITIAL,
  );
  const [emailState, emailAction, emailPending] = useActionState(
    updateOperatorEmail,
    INITIAL,
  );
  const [passwordState, passwordAction, passwordPending] = useActionState(
    updateOperatorPassword,
    INITIAL,
  );

  const label = "text-[0.68rem] font-bold uppercase tracking-[0.14em] text-[var(--pk-dim)]";

  return (
    <section className="fo-card mb-6 p-5" style={{ animation: "fo-up 0.4s var(--kx-ease-out) backwards" }}>
      <form action={profileAction} className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5">
          <span className={label}>{t("Responsible person", "ኃላፊ ሰው")}</span>
          <Input name="full_name" defaultValue={profile.full_name} required maxLength={120} className="bg-transparent" />
        </label>
        <div className="flex flex-col gap-1.5">
          <span className={label}>{t("Phone", "ስልክ")}</span>
          <PhoneInput id="op-phone" defaultValue={profile.phone_number} />
        </div>
        <div className="flex items-center gap-2.5 sm:col-span-2">
          <Button type="submit" size="sm" disabled={profilePending}>
            {profilePending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {t("Save changes", "ለውጦችን ያስቀምጡ")}
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={onClose}>
            {t("Close", "ዝጋ")}
          </Button>
          <ActionNote state={profileState} />
        </div>
      </form>

      <form
        action={emailAction}
        className="mt-5 flex flex-wrap items-end gap-2.5 border-t border-[var(--pk-line)] pt-4"
      >
        <label className="flex min-w-[220px] flex-1 flex-col gap-1.5">
          <span className={label}>{t("Email", "ኢሜይል")}</span>
          <Input name="email" type="email" defaultValue={email} className="bg-transparent" />
        </label>
        <Button type="submit" size="sm" variant="outline" disabled={emailPending}>
          {emailPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {t("Change email", "ኢሜይል ይቀይሩ")}
        </Button>
        <p className="w-full text-[0.74rem] text-[var(--pk-faint)]">
          {t(
            "The change only lands after you confirm it from the new address.",
            "ለውጡ የሚጸናው ከአዲሱ አድራሻ ካረጋገጡ በኋላ ብቻ ነው።",
          )}
        </p>
        <ActionNote state={emailState} className="w-full" />
      </form>

      <form
        action={passwordAction}
        className="mt-5 grid gap-4 border-t border-[var(--pk-line)] pt-4 sm:grid-cols-3"
      >
        <label className="flex flex-col gap-1.5">
          <span className={label}>{t("Current password", "የአሁኑ የይለፍ ቃል")}</span>
          <Input name="current_password" type="password" autoComplete="current-password" className="bg-transparent" />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className={label}>{t("New password", "አዲስ የይለፍ ቃል")}</span>
          <Input name="new_password" type="password" autoComplete="new-password" className="bg-transparent" />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className={label}>{t("Confirm password", "የይለፍ ቃል ያረጋግጡ")}</span>
          <Input name="confirm_password" type="password" autoComplete="new-password" className="bg-transparent" />
        </label>
        <div className="flex items-center gap-2.5 sm:col-span-3">
          <Button type="submit" size="sm" variant="outline" disabled={passwordPending}>
            {passwordPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {t("Change password", "የይለፍ ቃል ይቀይሩ")}
          </Button>
          <ActionNote state={passwordState} />
        </div>
      </form>
    </section>
  );
}

function ActionNote({ state, className }: { state: AccountState; className?: string }) {
  if (state.error) {
    return (
      <p className={cn("flex items-center gap-1.5 text-sm text-red-600 dark:text-red-400", className)}>
        <AlertCircle className="h-4 w-4 shrink-0" /> {state.error}
      </p>
    );
  }
  if (state.ok && state.message) {
    return (
      <p className={cn("flex items-center gap-1.5 text-sm text-emerald-700 dark:text-emerald-400", className)}>
        <CheckCircle2 className="h-4 w-4 shrink-0" /> {state.message}
      </p>
    );
  }
  return null;
}

// --- Notification switches -----------------------------------------------------

const NOTIF_ROWS = [
  { key: "book", en: "New booking requests", am: "አዲስ የማስያዝ ጥያቄዎች" },
  { key: "cancel", en: "Cancellations and delays", am: "ስረዛዎች እና መዘግየቶች" },
  { key: "pay", en: "Payment issues", am: "የክፍያ ችግሮች" },
  { key: "admin", en: "Admin messages", am: "የአስተዳዳሪ መልዕክቶች" },
] as const;

function NotifCard() {
  const t = useT();
  const [prefs, setPrefs] = useState<Record<string, boolean>>({
    book: true,
    cancel: true,
    pay: true,
    admin: true,
  });

  useEffect(() => {
    try {
      const raw = localStorage.getItem(NOTIF_PREFS_KEY);
      if (raw) setPrefs((p) => ({ ...p, ...JSON.parse(raw) }));
    } catch {
      // Private browsing can refuse storage; the defaults stand.
    }
  }, []);

  const toggle = (key: string) => {
    setPrefs((p) => {
      const next = { ...p, [key]: !p[key] };
      try {
        localStorage.setItem(NOTIF_PREFS_KEY, JSON.stringify(next));
      } catch {
        // Same: the switch still flips for this visit.
      }
      return next;
    });
  };

  return (
    <Reveal delay={100} className="reveal-pop">
    <section className="fo-card h-full p-5">
      <span className="mb-3 flex items-center gap-2">
        <IconChip icon={Bell} />
        <h2 className="fo-card-title">{t("Notifications", "ማሳወቂያዎች")}</h2>
      </span>
      {NOTIF_ROWS.map((row) => {
        const on = prefs[row.key];
        return (
          <div
            key={row.key}
            className="mb-2 flex items-center justify-between gap-2.5 rounded-[0.65rem] bg-[rgba(var(--fo-ink-rgb),0.03)] px-3 py-2.5 transition-colors hover:bg-[var(--pk-hover)]"
          >
            <span className="text-[0.85rem] font-semibold text-[var(--pk-muted)]">
              {t(row.en, row.am)}
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={on}
              aria-label={t(row.en, row.am)}
              onClick={() => toggle(row.key)}
              className={cn(
                "relative h-[22px] w-[38px] shrink-0 rounded-full transition-colors",
                on ? "bg-[var(--pk-green)]" : "bg-[var(--pk-track)]",
              )}
            >
              <span
                className={cn(
                  "absolute top-[3px] h-4 w-4 rounded-full bg-white transition-all",
                  on ? "left-[19px]" : "left-[3px]",
                )}
              />
            </button>
          </div>
        );
      })}
      <p className="mt-3 text-[0.72rem] text-[var(--pk-faint)]">
        {t(
          "These choose what this device highlights in the bell.",
          "እነዚህ ይህ መሳሪያ በደወሉ ውስጥ የሚያጎላውን ይመርጣሉ።",
        )}
      </p>
    </section>
    </Reveal>
  );
}

// --- Statistics ring -------------------------------------------------------------

function StatRing({
  value,
  pct,
  color,
  label,
  delay,
  small = false,
}: {
  value: string;
  pct: number;
  color: string;
  label: string;
  delay: number;
  small?: boolean;
}) {
  const arc = Math.max(0.03, Math.min(1, pct)) * RING;
  return (
    <div
      className="fo-radar-in flex flex-col items-center gap-1.5"
      style={{ animationDelay: `${delay}s` }}
    >
      <span className="relative inline-grid h-[86px] w-[86px] place-items-center">
        <svg viewBox="0 0 72 72" width="86" height="86" className="absolute inset-0" aria-hidden>
          <circle cx="36" cy="36" r="30" fill="none" stroke="var(--pk-line)" strokeWidth="6" />
          <circle
            cx="36"
            cy="36"
            r="30"
            fill="none"
            stroke={color}
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={`${arc.toFixed(1)} ${RING.toFixed(1)}`}
            transform="rotate(-90 36 36)"
          />
        </svg>
        <span
          className={cn(
            "px-2 text-center font-extrabold leading-[1.1] tracking-tight",
            small ? "text-[0.72rem]" : "text-[1.05rem]",
          )}
        >
          {value}
        </span>
      </span>
      <p className="text-center text-[0.64rem] font-bold uppercase tracking-[0.1em] text-[var(--pk-faint)]">
        {label}
      </p>
    </div>
  );
}

// --- Small shared bits ----------------------------------------------------------

function IconChip({ icon: Icon }: { icon: typeof Bell }) {
  return (
    <span className="fo-ic inline-grid h-[26px] w-[26px] shrink-0 place-items-center rounded-[0.55rem] bg-[rgba(34,197,94,0.12)] text-[var(--pk-green)]">
      <Icon className="h-[15px] w-[15px]" />
    </span>
  );
}

function PermRow({
  color,
  delay,
  strong = false,
  children,
}: {
  color: string;
  delay: number;
  strong?: boolean;
  children: React.ReactNode;
}) {
  return (
    <p
      className={cn(
        "fo-row-in m-0 flex gap-2 text-[0.85rem]",
        strong ? "text-[var(--pk-muted)]" : "text-[var(--pk-faint)]",
      )}
      style={{ animationDelay: `${delay}s` }}
    >
      <span
        aria-hidden
        className="mt-[0.32rem] h-[11px] w-[11px] shrink-0 rounded-full"
        style={{ background: color, boxShadow: `0 0 0 3px ${color}22` }}
      />
      {children}
    </p>
  );
}
