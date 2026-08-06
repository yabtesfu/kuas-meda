"use client";

import { useActionState, useState, useTransition } from "react";
import {
  Building2,
  Clock,
  Plus,
  MapPin,
  Loader2,
  AlertCircle,
  Check,
  X,
  Trash2,
  Wallet,
  Star,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard-shell";
import { StatCard } from "@/components/stat-card";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { FieldStatusBadge } from "@/components/status-badges";
import { operatorNav } from "@/lib/nav";
import { formatBirr, formatDate, formatTimeRange } from "@/lib/utils";
import { FIELD_STATUS_OPTIONS } from "@/lib/auth/roles";
import { useT } from "@/lib/i18n";
import type { BookingWithRelations, FieldStatus } from "@/types/database";
import type { OperatorField } from "@/lib/data/operator";
import {
  addSlot,
  deleteSlot,
  setFieldStatus,
  setBookingStatus,
  setBookingPayment,
  type ActionState,
} from "./actions";

const INITIAL: ActionState = { ok: false };

export default function OperatorDashboard({
  fields,
  bookings,
  subCity,
  rating,
  ratingCount,
}: {
  fields: OperatorField[];
  bookings: BookingWithRelations[];
  subCity: string | null;
  /** The operator's own score, as players see it. */
  rating: number;
  ratingCount: number;
}) {
  const t = useT();

  const openSlots = fields.reduce(
    (n, f) => n + f.slots.filter((s) => s.status === "available").length,
    0,
  );
  const pendingBookings = bookings.filter((b) => b.status === "pending").length;

  return (
    <DashboardShell
      title={t("My fields", "የእኔ ሜዳዎች")}
      description={
        subCity
          ? t(
              `You run the Kuas Meda pitches in ${subCity}. Set each one's status and publish its time slots.`,
              `በ${subCity} ያሉትን የ Kuas Meda ሜዳዎች ያንቀሳቅሳሉ። የእያንዳንዱን ሁኔታ ያስቀምጡ እና የጊዜ ክፍተቶቹን ያውጡ።`,
            )
          : t(
              "Set each pitch's status and publish its time slots.",
              "የእያንዳንዱን ሜዳ ሁኔታ ያስቀምጡ እና የጊዜ ክፍተቶቹን ያውጡ።",
            )
      }
      nav={operatorNav}
      allow={["field_operator"]}
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={t("My fields", "የእኔ ሜዳዎች")} value={fields.length} icon={Building2} />
        <StatCard label={t("Open slots", "ክፍት ቦታዎች")} value={openSlots} icon={Clock} />
        <StatCard
          label={t("Pending bookings", "በመጠባበቅ ላይ ያሉ ማስያዣዎች")}
          value={pendingBookings}
          icon={Wallet}
        />
        {/* Players rate operators too — you see the same score they do. */}
        <StatCard
          label={t("Your rating", "የእርስዎ ደረጃ")}
          value={rating.toFixed(1)}
          icon={Star}
          hint={
            ratingCount > 0
              ? t(
                  `From ${ratingCount} player review${ratingCount > 1 ? "s" : ""}`,
                  `ከ${ratingCount} የተጫዋች ግምገማ`,
                )
              : t("No reviews yet", "እስካሁን ግምገማ የለም")
          }
        />
      </div>

      {ratingCount >= 3 && rating > 0 && rating < 3 && (
        <div className="mt-6 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <span>
            {t(
              "Players are rating you below 3 on average. An admin reviews operators whose scores stay low, so it's worth sorting out whatever is behind it.",
              "ተጫዋቾች በአማካይ ከ3 በታች እየገመገሙዎት ነው። አስተዳዳሪ ውጤታቸው ዝቅተኛ የሆኑ አንቀሳቃሾችን ይገመግማል፣ ስለዚህ ከጀርባው ያለውን ማስተካከል ተገቢ ነው።",
            )}
          </span>
        </div>
      )}

      <section className="mt-10 space-y-6">
        <h2 className="text-xl font-bold">{t("Fields you manage", "የሚያስተዳድሯቸው ሜዳዎች")}</h2>
        {fields.length > 0 ? (
          fields.map((field) => <FieldManager key={field.id} field={field} />)
        ) : (
          <div className="rounded-2xl border border-dashed border-border p-10 text-center">
            <p className="font-semibold">
              {t("No field assigned yet", "እስካሁን የተመደበ ሜዳ የለም")}
            </p>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
              {t(
                "Fields are registered by a Kuas Meda admin and assigned to you — you don't add your own. Once a field is assigned it appears here with its controls.",
                "ሜዳዎች በ Kuas Meda አስተዳዳሪ ተመዝግበው ለእርስዎ ይመደባሉ — የራስዎን አይጨምሩም። ሜዳ ከተመደበ በኋላ ከመቆጣጠሪያዎቹ ጋር እዚህ ይታያል።",
              )}
            </p>
          </div>
        )}
      </section>

      <section className="mt-10">
        <h2 className="mb-2 text-xl font-bold">{t("Bookings", "ቦታ ማስያዣዎች")}</h2>
        <p className="mb-4 text-sm text-muted-foreground">
          {t(
            "A slot is only held once it's paid. Cancel an unpaid request to put the slot back on sale for a group that has paid.",
            "ክፍተት የሚያዘው ከተከፈለ በኋላ ብቻ ነው። ያልተከፈለ ጥያቄን ይሰርዙ፣ ክፍተቱ ለከፈለ ቡድን እንደገና ይቀርባል።",
          )}
        </p>
        <Card>
          <CardContent className="p-0">
            {bookings.length > 0 ? (
              <div className="divide-y divide-border">
                {bookings.map((b) => (
                  <BookingRow key={b.id} booking={b} />
                ))}
              </div>
            ) : (
              <p className="p-6 text-sm text-muted-foreground">
                {t("No bookings yet.", "እስካሁን ቦታ ማስያዣ የለም")}
              </p>
            )}
          </CardContent>
        </Card>
      </section>
    </DashboardShell>
  );
}

// --- Booking row -----------------------------------------------------------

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
    <div className="flex flex-wrap items-center justify-between gap-3 p-4">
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

// --- One field: status control + slots -------------------------------------

function FieldManager({ field }: { field: OperatorField }) {
  const t = useT();
  const [state, formAction, pending] = useActionState(addSlot, INITIAL);
  const [busy, startTransition] = useTransition();

  const slotStatusLabel = (s: string) =>
    s === "available"
      ? t("available", "ክፍት")
      : s === "booked"
        ? t("booked", "ተይዟል")
        : t("blocked", "ተዘግቷል");

  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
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
        </div>

        {/* Status control — the operator's main lever */}
        <div className="mt-5 rounded-xl border border-border bg-muted/40 p-4">
          <p className="text-sm font-semibold">
            {t("Pitch status", "የሜዳ ሁኔታ")}
          </p>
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
                  title={t(option.description, option.descriptionAm)}
                  onClick={() =>
                    startTransition(() =>
                      setFieldStatus(field.id, option.value as FieldStatus),
                    )
                  }
                  className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors disabled:opacity-60 ${
                    active
                      ? "border-pitch bg-pitch text-white"
                      : "border-border hover:bg-background active:bg-background"
                  }`}
                >
                  {t(option.label, option.labelAm)}
                </button>
              );
            })}
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            {t(
              FIELD_STATUS_OPTIONS.find((o) => o.value === field.status)?.description ?? "",
              FIELD_STATUS_OPTIONS.find((o) => o.value === field.status)?.descriptionAm ?? "",
            )}
          </p>
        </div>

        {/* Slots */}
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {field.slots.length > 0 ? (
            field.slots.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2 text-sm"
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
                      className="rounded p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </span>
              </div>
            ))
          ) : (
            <p className="text-sm text-muted-foreground">
              {t("No slots yet: add one below.", "እስካሁን ቦታ የለም: ከታች አንድ ይጨምሩ")}
            </p>
          )}
        </div>

        {/* Add slot */}
        <form
          action={formAction}
          className="mt-4 flex flex-wrap items-end gap-2 rounded-lg bg-muted/50 p-3"
        >
          <input type="hidden" name="field_id" value={field.id} />
          <div>
            <Label htmlFor={`date-${field.id}`} className="text-xs">
              {t("Date", "ቀን")}
            </Label>
            <Input id={`date-${field.id}`} name="date" type="date" required className="h-9 w-40" />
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
      </CardContent>
    </Card>
  );
}
