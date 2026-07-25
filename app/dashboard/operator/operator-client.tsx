"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import {
  Building2,
  CalendarClock,
  Clock,
  Plus,
  MapPin,
  Loader2,
  AlertCircle,
  Check,
  X,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard-shell";
import { StatCard } from "@/components/stat-card";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { operatorNav } from "@/lib/nav";
import { formatBirr, formatDate, formatTimeRange } from "@/lib/utils";
import { useT } from "@/lib/i18n";
import type { Field, FieldSlot, BookingWithRelations } from "@/types/database";
import { createField, addSlot, setBookingStatus, type ActionState } from "./actions";

type OperatorField = Field & { slots: FieldSlot[] };

const INITIAL: ActionState = { ok: false };

export default function OperatorDashboard({
  fields,
  bookings,
}: {
  fields: OperatorField[];
  bookings: BookingWithRelations[];
}) {
  const t = useT();
  const [showFieldForm, setShowFieldForm] = useState(false);

  const totalSlots = fields.reduce((n, f) => n + f.slots.length, 0);
  const openSlots = fields.reduce(
    (n, f) => n + f.slots.filter((s) => s.status === "available").length,
    0,
  );
  const pendingBookings = bookings.filter((b) => b.status === "pending").length;

  return (
    <DashboardShell
      title={t("Operator dashboard", "የአንቀሳቃሽ ዳሽቦርድ")}
      description={t(
        "Manage your fields, publish time slots, and handle bookings.",
        "ሜዳዎችዎን ያስተዳድሩ፣ የጊዜ ቦታዎችን ያውጡ እና ቦታ ማስያዣዎችን ይያዙ",
      )}
      nav={operatorNav}
      allow={["field_operator"]}
      actions={
        <Button onClick={() => setShowFieldForm((v) => !v)}>
          <Plus className="h-4 w-4" /> {t("Add field", "ሜዳ ጨምር")}
        </Button>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={t("My fields", "የእኔ ሜዳዎች")} value={fields.length} icon={Building2} />
        <StatCard label={t("Total slots", "ጠቅላላ ቦታዎች")} value={totalSlots} icon={CalendarClock} />
        <StatCard label={t("Open slots", "ክፍት ቦታዎች")} value={openSlots} icon={Clock} />
        <StatCard
          label={t("Pending bookings", "በመጠባበቅ ላይ ያሉ ቦታ ማስያዣዎች")}
          value={pendingBookings}
          icon={CalendarClock}
        />
      </div>

      {showFieldForm && <AddFieldForm onDone={() => setShowFieldForm(false)} />}

      {/* Fields + slots */}
      <section className="mt-10 space-y-6">
        <h2 className="text-xl font-bold">{t("My fields", "የእኔ ሜዳዎች")}</h2>
        {fields.length > 0 ? (
          fields.map((field) => <FieldManager key={field.id} field={field} />)
        ) : (
          <div className="rounded-2xl border border-dashed border-border p-10 text-center">
            <p className="font-semibold">
              {t("No fields yet", "እስካሁን ሜዳ የለም")}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {t(
                "Add your first field to start publishing time slots.",
                "የጊዜ ቦታዎችን ማውጣት ለመጀመር የመጀመሪያ ሜዳዎን ያክሉ።",
              )}
            </p>
            <Button className="mt-4" onClick={() => setShowFieldForm(true)}>
              <Plus className="h-4 w-4" /> {t("Add field", "ሜዳ ጨምር")}
            </Button>
          </div>
        )}
      </section>

      {/* Bookings */}
      <section className="mt-10">
        <h2 className="mb-4 text-xl font-bold">{t("Bookings", "ቦታ ማስያዣዎች")}</h2>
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

// --- Booking row (approve / cancel) ----------------------------------------

function BookingRow({ booking: b }: { booking: BookingWithRelations }) {
  const t = useT();
  const [pending, startTransition] = useTransition();

  const paymentLabel = (s: string) =>
    s === "paid"
      ? t("paid", "ተከፍሏል")
      : s === "partially_paid"
        ? t("partially paid", "በከፊል ተከፍሏል")
        : t("unpaid", "አልተከፈለም");

  const bookingStatusLabel = (s: string) =>
    s === "approved"
      ? t("approved", "ጸድቋል")
      : s === "cancelled"
        ? t("cancelled", "ተሰርዟል")
        : s === "completed"
          ? t("completed", "ተጠናቋል")
          : t("pending", "በመጠባበቅ ላይ");

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 p-4">
      <div>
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
      <div className="flex items-center gap-2">
        <Badge
          variant={
            b.payment_status === "paid"
              ? "success"
              : b.payment_status === "partially_paid"
                ? "warning"
                : "muted"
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
        {b.status === "pending" && (
          <>
            <Button
              size="sm"
              disabled={pending}
              onClick={() =>
                startTransition(() => setBookingStatus(b.id, "approved"))
              }
            >
              <Check className="h-4 w-4" /> {t("Approve", "አጽድቅ")}
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={pending}
              onClick={() =>
                startTransition(() => setBookingStatus(b.id, "cancelled"))
              }
            >
              <X className="h-4 w-4" /> {t("Cancel", "ይቅር")}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

// --- Field manager (per field slots + add slot) ----------------------------

function FieldManager({ field }: { field: OperatorField }) {
  const t = useT();
  const [state, formAction, pending] = useActionState(addSlot, INITIAL);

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
            <h3 className="flex items-center gap-2 font-bold">
              {field.name}
              <Badge variant="outline">{field.field_type}</Badge>
            </h3>
            <p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground">
              <MapPin className="h-3.5 w-3.5" /> {field.sub_city} ·{" "}
              {formatBirr(field.price_per_hour)}
              {t("/hr", "/ሰዓት")}
            </p>
          </div>
        </div>

        {/* Slots */}
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {field.slots.length > 0 ? (
            field.slots.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-sm"
              >
                <span>
                  {formatDate(s.date)} ·{" "}
                  {formatTimeRange(s.start_time, s.end_time)}
                </span>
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
            <Input
              id={`date-${field.id}`}
              name="date"
              type="date"
              required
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
      </CardContent>
    </Card>
  );
}

// --- Add field form --------------------------------------------------------

function AddFieldForm({ onDone }: { onDone: () => void }) {
  const t = useT();
  const [state, formAction, pending] = useActionState(createField, INITIAL);

  useEffect(() => {
    if (state.ok) onDone();
  }, [state, onDone]);

  return (
    <Card className="mt-6 border-pitch">
      <CardContent className="p-5">
        <h2 className="text-lg font-bold">{t("Add a new field", "አዲስ ሜዳ ጨምር")}</h2>
        <form action={formAction} className="mt-4 grid gap-4 sm:grid-cols-2">
          {state.error && (
            <div
              role="alert"
              className="sm:col-span-2 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{state.error}</span>
            </div>
          )}
          <div>
            <Label htmlFor="fname">{t("Field name", "የሜዳ ስም")}</Label>
            <Input id="fname" name="name" required />
          </div>
          <div>
            <Label htmlFor="floc">{t("Location / landmark", "አካባቢ / ምልክት")}</Label>
            <Input id="floc" name="location_name" required />
          </div>
          <div>
            <Label htmlFor="fsub">{t("Sub-city", "ክፍለ ከተማ")}</Label>
            <Select id="fsub" name="sub_city" defaultValue="Bole">
              {["Bole", "Yeka", "Kirkos", "Lideta", "Arada", "Gulele", "Nifas Silk-Lafto"].map(
                (c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ),
              )}
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="ftype">{t("Type", "ዓይነት")}</Label>
              <Select id="ftype" name="field_type" defaultValue="5v5">
                <option value="5v5">5v5</option>
                <option value="7v7">7v7</option>
                <option value="11v11">11v11</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="fprice">{t("Price/hr", "ዋጋ/ሰዓት")}</Label>
              <Input id="fprice" name="price_per_hour" type="number" min={0} defaultValue={1200} />
            </div>
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="fdesc">{t("Description", "መግለጫ")}</Label>
            <Textarea id="fdesc" name="description" />
          </div>
          <div className="flex gap-2 sm:col-span-2">
            <Button type="submit" disabled={pending}>
              {pending && <Loader2 className="h-4 w-4 animate-spin" />}
              {t("Save field", "ሜዳ አስቀምጥ")}
            </Button>
            <Button type="button" variant="ghost" onClick={onDone}>
              {t("Cancel", "ይቅር")}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
