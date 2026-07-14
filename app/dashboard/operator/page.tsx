"use client";

import { useState } from "react";
import {
  Building2,
  CalendarClock,
  Clock,
  Plus,
  Check,
  X,
  MapPin,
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
import {
  getFieldsByOperator,
  getSlotsForField,
  getBookingsForOperator,
  DEMO_USERS,
} from "@/lib/mock-data";
import { formatBirr, formatDate, formatTimeRange } from "@/lib/utils";
import { useT } from "@/lib/i18n";
import type { Field, FieldSlot, FieldType, BookingStatus } from "@/types/database";

type LocalField = Field & { slots: FieldSlot[] };

export default function OperatorDashboard() {
  const t = useT();
  const operatorId = DEMO_USERS.field_operator.id;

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

  const [fields, setFields] = useState<LocalField[]>(() =>
    getFieldsByOperator(operatorId).map((f) => ({
      ...f,
      slots: getSlotsForField(f.id),
    })),
  );
  const [bookings, setBookings] = useState(() =>
    getBookingsForOperator(operatorId),
  );
  const [showFieldForm, setShowFieldForm] = useState(false);

  const totalSlots = fields.reduce((n, f) => n + f.slots.length, 0);
  const openSlots = fields.reduce(
    (n, f) => n + f.slots.filter((s) => s.status === "available").length,
    0,
  );
  const pendingBookings = bookings.filter((b) => b.status === "pending").length;

  function addField(f: Omit<Field, "id" | "operator_id" | "created_at" | "status">) {
    const id = `f-new-${fields.length + 1}`;
    setFields((prev) => [
      ...prev,
      {
        ...f,
        id,
        operator_id: operatorId,
        status: "active",
        created_at: new Date().toISOString().slice(0, 10),
        slots: [],
      } as LocalField,
    ]);
    setShowFieldForm(false);
  }

  function addSlot(fieldId: string, slot: Omit<FieldSlot, "id" | "field_id" | "created_at" | "status">) {
    setFields((prev) =>
      prev.map((f) =>
        f.id === fieldId
          ? {
              ...f,
              slots: [
                ...f.slots,
                {
                  ...slot,
                  id: `s-new-${f.slots.length + 1}-${fieldId}`,
                  field_id: fieldId,
                  status: "available",
                  created_at: "",
                },
              ],
            }
          : f,
      ),
    );
  }

  function setBookingStatus(id: string, status: BookingStatus) {
    setBookings((prev) =>
      prev.map((b) => (b.id === id ? { ...b, status } : b)),
    );
  }

  return (
    <DashboardShell
      title={t("Operator dashboard", "የአንቀሳቃሽ ዳሽቦርድ")}
      description={t(
        "Manage your fields, publish time slots, and handle bookings.",
        "ሜዳዎችዎን ያስተዳድሩ፣ የጊዜ ቦታዎችን ያውጡ እና ቦታ ማስያዣዎችን ይያዙ።",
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

      {showFieldForm && (
        <AddFieldForm onAdd={addField} onCancel={() => setShowFieldForm(false)} />
      )}

      {/* Fields + slots */}
      <section className="mt-10 space-y-6">
        <h2 className="text-xl font-bold">{t("My fields", "የእኔ ሜዳዎች")}</h2>
        {fields.map((field) => (
          <FieldManager key={field.id} field={field} onAddSlot={addSlot} />
        ))}
      </section>

      {/* Bookings */}
      <section className="mt-10">
        <h2 className="mb-4 text-xl font-bold">{t("Bookings", "ቦታ ማስያዣዎች")}</h2>
        <Card>
          <CardContent className="p-0">
            <div className="divide-y divide-border">
              {bookings.map((b) => (
                <div
                  key={b.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-4"
                >
                  <div>
                    <p className="font-semibold">{b.group?.title}</p>
                    <p className="text-sm text-muted-foreground">
                      {b.field?.name} ·{" "}
                      {b.slot &&
                        `${formatDate(b.slot.date)} · ${formatTimeRange(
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
                          onClick={() => setBookingStatus(b.id, "approved")}
                        >
                          <Check className="h-4 w-4" /> {t("Approve", "አጽድቅ")}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setBookingStatus(b.id, "cancelled")}
                        >
                          <X className="h-4 w-4" /> {t("Cancel", "ይቅር")}
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              ))}
              {bookings.length === 0 && (
                <p className="p-6 text-sm text-muted-foreground">
                  {t("No bookings yet.", "እስካሁን ቦታ ማስያዣ የለም።")}
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </section>
    </DashboardShell>
  );
}

// --- Field manager (per field slots + add slot) ----------------------------

function FieldManager({
  field,
  onAddSlot,
}: {
  field: LocalField;
  onAddSlot: (
    fieldId: string,
    slot: Omit<FieldSlot, "id" | "field_id" | "created_at" | "status">,
  ) => void;
}) {
  const t = useT();
  const [date, setDate] = useState("2026-07-13");
  const [start, setStart] = useState("18:00");
  const [end, setEnd] = useState("19:00");
  const [price, setPrice] = useState(field.price_per_hour);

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
              {formatBirr(field.price_per_hour)}{t("/hr", "/ሰዓት")}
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
              {t("No slots yet - add one below.", "እስካሁን ቦታ የለም - ከታች አንድ ይጨምሩ።")}
            </p>
          )}
        </div>

        {/* Add slot */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onAddSlot(field.id, {
              date,
              start_time: start,
              end_time: end,
              price,
            });
          }}
          className="mt-4 flex flex-wrap items-end gap-2 rounded-lg bg-muted/50 p-3"
        >
          <div>
            <Label htmlFor={`date-${field.id}`} className="text-xs">{t("Date", "ቀን")}</Label>
            <Input
              id={`date-${field.id}`}
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="h-9 w-40"
            />
          </div>
          <div>
            <Label htmlFor={`start-${field.id}`} className="text-xs">{t("Start", "መጀመሪያ")}</Label>
            <Input
              id={`start-${field.id}`}
              type="time"
              value={start}
              onChange={(e) => setStart(e.target.value)}
              className="h-9 w-28"
            />
          </div>
          <div>
            <Label htmlFor={`end-${field.id}`} className="text-xs">{t("End", "መጨረሻ")}</Label>
            <Input
              id={`end-${field.id}`}
              type="time"
              value={end}
              onChange={(e) => setEnd(e.target.value)}
              className="h-9 w-28"
            />
          </div>
          <div>
            <Label htmlFor={`price-${field.id}`} className="text-xs">{t("Price", "ዋጋ")}</Label>
            <Input
              id={`price-${field.id}`}
              type="number"
              value={price}
              onChange={(e) => setPrice(Number(e.target.value))}
              className="h-9 w-28"
            />
          </div>
          <Button type="submit" size="sm">
            <Plus className="h-4 w-4" /> {t("Add slot", "ቦታ ጨምር")}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

// --- Add field form --------------------------------------------------------

function AddFieldForm({
  onAdd,
  onCancel,
}: {
  onAdd: (f: Omit<Field, "id" | "operator_id" | "created_at" | "status">) => void;
  onCancel: () => void;
}) {
  const t = useT();
  const [name, setName] = useState("");
  const [subCity, setSubCity] = useState("Bole");
  const [location, setLocation] = useState("");
  const [type, setType] = useState<FieldType>("5v5");
  const [price, setPrice] = useState(1200);
  const [description, setDescription] = useState("");

  return (
    <Card className="mt-6 border-pitch">
      <CardContent className="p-5">
        <h2 className="text-lg font-bold">{t("Add a new field", "አዲስ ሜዳ ጨምር")}</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onAdd({
              name,
              description,
              location_name: location,
              city: "Addis Ababa",
              sub_city: subCity,
              latitude: null,
              longitude: null,
              price_per_hour: price,
              field_type: type,
              image_url:
                "https://images.unsplash.com/photo-1459865264687-595d652de67e?w=1200&q=80",
            });
          }}
          className="mt-4 grid gap-4 sm:grid-cols-2"
        >
          <div>
            <Label htmlFor="fname">{t("Field name", "የሜዳ ስም")}</Label>
            <Input id="fname" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div>
            <Label htmlFor="floc">{t("Location / landmark", "አካባቢ / ምልክት")}</Label>
            <Input id="floc" value={location} onChange={(e) => setLocation(e.target.value)} required />
          </div>
          <div>
            <Label htmlFor="fsub">{t("Sub-city", "ክፍለ ከተማ")}</Label>
            <Select id="fsub" value={subCity} onChange={(e) => setSubCity(e.target.value)}>
              {["Bole", "Yeka", "Kirkos", "Lideta", "Arada", "Gulele", "Nifas Silk-Lafto"].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="ftype">{t("Type", "ዓይነት")}</Label>
              <Select id="ftype" value={type} onChange={(e) => setType(e.target.value as FieldType)}>
                <option value="5v5">5v5</option>
                <option value="7v7">7v7</option>
                <option value="11v11">11v11</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="fprice">{t("Price/hr", "ዋጋ/ሰዓት")}</Label>
              <Input id="fprice" type="number" value={price} onChange={(e) => setPrice(Number(e.target.value))} />
            </div>
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="fdesc">{t("Description", "መግለጫ")}</Label>
            <Textarea id="fdesc" value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div className="flex gap-2 sm:col-span-2">
            <Button type="submit">{t("Save field", "ሜዳ አስቀምጥ")}</Button>
            <Button type="button" variant="ghost" onClick={onCancel}>
              {t("Cancel", "ይቅር")}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
