"use client";

import { useActionState, useEffect, useMemo, useState, useTransition } from "react";
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  Plus,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import { Reveal } from "@/components/reveal";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { useT, useLanguage } from "@/lib/i18n";
import { cn, formatBirr, formatDate, formatTimeRange, hhmm, initials } from "@/lib/utils";
import {
  WEEKDAYS,
  addDays,
  minutesBetween,
  monthCells,
  monthName,
  parseKey,
  shiftMonth,
  toKey,
} from "@/lib/operator/calendar";
import type { BookingWithRelations, FieldSlot } from "@/types/database";
import type { OperatorField } from "@/lib/data/operator";
import {
  addBooking,
  deleteSlot,
  setBookingPayment,
  setBookingStatus,
  type ActionState,
} from "../actions";

const INITIAL: ActionState = { ok: false };

/** A group the operator can put on an hour: one of the squads on their pitches. */
export interface GroupOption {
  id: string;
  title: string;
  fieldId: string;
}

/** One slot on the calendar with whatever booking is attached to it. */
interface Entry {
  slot: FieldSlot;
  field: OperatorField;
  booking: BookingWithRelations | null;
}

type Tone = "held" | "request" | "open" | "blocked";

/**
 * held:    booked and paid, the pitch is theirs (green)
 * request: a booking exists but is still unpaid (amber)
 * open:    published, nobody has it yet (outline)
 * blocked: the operator took it off sale (muted)
 */
function toneOf(e: Entry): Tone {
  if (e.booking) return e.booking.payment_status === "paid" ? "held" : "request";
  return e.slot.status === "blocked" ? "blocked" : "open";
}

/** The hours the form offers, each one hour long: 06:00 to 22:00. */
const HOURS = Array.from({ length: 17 }, (_, i) => `${String(i + 6).padStart(2, "0")}:00`);

/** "16:00" → "17:00". */
const hourAfter = (start: string) =>
  `${String(Number(start.slice(0, 2)) + 1).padStart(2, "0")}:00`;

/**
 * Operator calendar, per the Operator Calendar design: one sheet holding a
 * month grid whose cells carry one chip per booking (green when paid and
 * held, amber while unpaid), and a "Scheduled" rail for the selected day with
 * a card per hour (field, paid or unpaid, time, the team) plus the "Add
 * booking" form that puts a group on one hour of one pitch that day.
 * Language, theme and the bell live in the shell's top bar.
 */
export default function OperatorCalendarClient({
  fields,
  bookings,
  groups,
  today,
}: {
  fields: OperatorField[];
  bookings: BookingWithRelations[];
  groups: GroupOption[];
  /** Today's date in Addis Ababa, `yyyy-mm-dd`, decided on the server. */
  today: string;
}) {
  const t = useT();
  const { lang } = useLanguage();

  const start = parseKey(today);
  const [view, setView] = useState({ y: start.y, m: start.m });
  const [selected, setSelected] = useState(today);
  const [showForm, setShowForm] = useState(false);

  // Every slot, keyed by date, with its live (non cancelled) booking attached.
  const byDate = useMemo(() => {
    const bookingBySlot = new Map<string, BookingWithRelations>();
    for (const b of bookings) {
      if (b.status === "cancelled") continue;
      bookingBySlot.set(b.slot_id, b);
    }
    const map = new Map<string, Entry[]>();
    for (const field of fields) {
      for (const slot of field.slots) {
        const list = map.get(slot.date) ?? [];
        list.push({ slot, field, booking: bookingBySlot.get(slot.id) ?? null });
        map.set(slot.date, list);
      }
    }
    for (const list of map.values()) {
      list.sort(
        (a, b) =>
          a.slot.start_time.localeCompare(b.slot.start_time) ||
          a.field.name.localeCompare(b.field.name),
      );
    }
    return map;
  }, [fields, bookings]);

  const cells = monthCells(view.y, view.m);
  const dayEntries = byDate.get(selected) ?? [];
  const sel = parseKey(selected);
  const dayLabelEn = `${monthName(sel.m, "en").slice(0, 3)} ${sel.d}, ${sel.y}`;
  const dayLabelAm = `${monthName(sel.m, "am")} ${sel.d}፣ ${sel.y}`;

  const selectDay = (key: string) => {
    setSelected(key);
    const p = parseKey(key);
    if (p.y !== view.y || p.m !== view.m) setView({ y: p.y, m: p.m });
  };

  return (
    <>
      <Reveal as="header" className="mb-6">
        <h1 className="text-2xl font-extrabold tracking-tight">
          {t("Calendar", "የቀን መቁጠሪያ")}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t(
            "Every slot on your pitches: who booked it, and who paid.",
            "በሜዳዎችዎ ላይ ያለ እያንዳንዱ ክፍተት፡ ማን እንደያዘ እና ማን እንደከፈለ።",
          )}
        </p>
      </Reveal>

      {fields.length === 0 ? (
        <Reveal className="reveal-pop">
          <div className="rounded-2xl border border-dashed border-border p-10 text-center">
            <p className="font-semibold">
              {t("No field assigned yet", "እስካሁን የተመደበ ሜዳ የለም")}
            </p>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
              {t(
                "Once an admin assigns a field to you, its slots and bookings fill this calendar.",
                "አስተዳዳሪ ሜዳ ከመደበልዎ በኋላ ክፍተቶቹ እና ማስያዣዎቹ ይህን የቀን መቁጠሪያ ይሞላሉ።",
              )}
            </p>
          </div>
        </Reveal>
      ) : (
        <Reveal delay={60} className="reveal-pop">
          <div className="op-sheet">
            <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
              {/* ---------------------------------------------------------- */}
              {/* Month grid                                                 */}
              {/* ---------------------------------------------------------- */}
              <section className="min-w-0">
                <div className="mb-4 flex items-center gap-1.5">
                  <h2 className="flex-1 text-[1.35rem] font-bold tracking-tight">
                    {monthName(view.m, lang)}{" "}
                    <span className="font-extrabold text-pitch">{view.y}</span>
                  </h2>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-8 w-8"
                    aria-label={t("Previous month", "ያለፈው ወር")}
                    onClick={() => setView(shiftMonth(view.y, view.m, -1))}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-8 w-8"
                    aria-label={t("Next month", "ቀጣዩ ወር")}
                    onClick={() => setView(shiftMonth(view.y, view.m, 1))}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>

                <div className="mb-1.5 grid grid-cols-7 gap-1 text-[0.7rem] font-bold uppercase tracking-[0.08em] text-muted-foreground sm:gap-1.5 sm:text-[0.74rem]">
                  {WEEKDAYS.map((d) => (
                    <span key={d.en} className="px-1">
                      {t(d.en, d.am)}
                    </span>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
                  {cells.map((d, i) => {
                    if (d === null) return <span key={`blank-${i}`} aria-hidden />;
                    const key = toKey(view.y, view.m, d);
                    const list = byDate.get(key) ?? [];
                    const isSel = key === selected;
                    const isToday = key === today;
                    const chips = list.filter((e) => e.booking).slice(0, 3);
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setSelected(key)}
                        aria-pressed={isSel}
                        aria-label={formatDate(key)}
                        className={cn(
                          "relative flex min-h-[56px] flex-col items-stretch gap-[2px] rounded-[0.7rem] border bg-card p-1 text-left transition-[border-color,background-color,transform] hover:-translate-y-0.5 hover:border-pitch/45 motion-reduce:transform-none sm:min-h-[96px] sm:px-2 sm:py-1.5",
                          isSel
                            ? "border-dashed border-pitch bg-pitch/10"
                            : "border-border",
                          isToday &&
                            "border-pitch/55 bg-gradient-to-br from-[rgba(59,190,116,0.35)] to-[rgba(20,144,73,0.5)]",
                        )}
                      >
                        <span className="text-sm font-bold sm:text-base">{d}</span>
                        {chips.map((e) => (
                          <span
                            key={e.slot.id}
                            className={cn(
                              "hidden min-w-0 items-center gap-1 truncate text-[0.74rem] leading-[1.4] before:h-[10px] before:w-[3px] before:shrink-0 before:rounded-sm before:content-[''] sm:flex",
                              isToday ? "text-foreground" : "text-muted-foreground",
                              toneOf(e) === "held"
                                ? "before:bg-emerald-700 dark:before:bg-emerald-300"
                                : "before:bg-amber-600 dark:before:bg-amber-300",
                            )}
                          >
                            {e.booking?.group?.title ?? e.field.name}
                          </span>
                        ))}
                        {chips.length > 0 && (
                          <span
                            aria-hidden
                            className="absolute bottom-[5px] left-1/2 h-[5px] w-[5px] -translate-x-1/2 rounded-full bg-pitch sm:hidden"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
                <div className="mt-3 flex flex-wrap gap-4 text-[0.78rem] text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-[10px] w-[3px] rounded-sm bg-emerald-700 dark:bg-emerald-300" />
                    {t("Paid, slot held", "ተከፍሏል፣ ክፍተቱ ተይዟል")}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-[10px] w-[3px] rounded-sm bg-amber-600 dark:bg-amber-300" />
                    {t("Unpaid request", "ያልተከፈለ ጥያቄ")}
                  </span>
                </div>
              </section>

              {/* ---------------------------------------------------------- */}
              {/* Scheduled: the selected day                                */}
              {/* ---------------------------------------------------------- */}
              <aside className="min-w-0">
                <div className="mb-3 flex items-center gap-1.5">
                  <div className="min-w-0 flex-1">
                    <h2 className="text-[1.2rem] font-bold">{t("Scheduled", "የታቀደ")}</h2>
                    <p className="text-[0.82rem] text-muted-foreground">
                      {t(dayLabelEn, dayLabelAm)}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-8 w-8"
                    aria-label={t("Previous day", "ያለፈው ቀን")}
                    onClick={() => selectDay(addDays(selected, -1))}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-8 w-8"
                    aria-label={t("Next day", "ቀጣዩ ቀን")}
                    onClick={() => selectDay(addDays(selected, 1))}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>

                {dayEntries.length > 0 ? (
                  dayEntries.map((e, i) => (
                    <div
                      key={e.slot.id}
                      className="admin-row-in mb-3.5"
                      style={{ animationDelay: `${i * 40}ms` }}
                    >
                      <div className="mb-1.5 flex items-center gap-2.5">
                        <span className="text-[0.8rem] font-semibold text-muted-foreground">
                          {hhmm(e.slot.start_time)}
                        </span>
                        <span className="h-px flex-1 bg-border" />
                      </div>
                      <ScheduledCard entry={e} />
                    </div>
                  ))
                ) : (
                  <div className="mb-2 rounded-[0.7rem] border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                    {selected < today
                      ? t("Nothing was scheduled this day.", "በዚህ ቀን የታቀደ ነገር አልነበረም።")
                      : t("No bookings this day. Add one below.", "በዚህ ቀን ማስያዣ የለም። ከታች ያክሉ።")}
                  </div>
                )}

                {selected >= today && !showForm && (
                  <Button
                    type="button"
                    className="mt-1 w-full shadow-[0_10px_22px_-12px_rgba(22,163,74,0.7)]"
                    onClick={() => setShowForm(true)}
                  >
                    <Plus />
                    {t("Add booking", "ማስያዣ ያክሉ")}
                  </Button>
                )}
                {selected >= today && showForm && (
                  <AddBookingForm
                    fields={fields}
                    groups={groups}
                    date={selected}
                    labelEn={dayLabelEn}
                    labelAm={dayLabelAm}
                    onClose={() => setShowForm(false)}
                  />
                )}
              </aside>
            </div>
          </div>
        </Reveal>
      )}
    </>
  );
}

// --- One hour on the selected day --------------------------------------------

function ScheduledCard({ entry: e }: { entry: Entry }) {
  const t = useT();
  const [pending, startTransition] = useTransition();
  const tone = toneOf(e);
  const b = e.booking;
  const mins = minutesBetween(e.slot.start_time, e.slot.end_time);
  const duration =
    mins % 60 === 0
      ? t(`${mins / 60} hour${mins / 60 === 1 ? "" : "s"}`, `${mins / 60} ሰዓት`)
      : t(`${mins} min`, `${mins} ደቂቃ`);

  const badge =
    tone === "held" ? (
      <Badge variant="success">{t("Paid", "ተከፍሏል")}</Badge>
    ) : tone === "request" ? (
      <Badge variant="warning">{t("Unpaid", "አልተከፈለም")}</Badge>
    ) : tone === "blocked" ? (
      <Badge variant="muted">{t("Blocked", "ተዘግቷል")}</Badge>
    ) : (
      <Badge variant="outline">{t("Open", "ክፍት")}</Badge>
    );

  return (
    <div className="relative overflow-hidden rounded-[0.8rem] border border-border bg-card px-3.5 py-3">
      <span
        className={cn(
          "absolute inset-x-0 top-0 h-1",
          tone === "held" && "bg-emerald-700 dark:bg-emerald-300",
          tone === "request" && "bg-amber-600 dark:bg-amber-300",
          tone === "open" && "bg-pitch/40",
          tone === "blocked" && "bg-muted-foreground/40",
        )}
      />
      <div className="mt-0.5 flex items-center gap-2">
        <p className="flex-1 truncate text-base font-bold tracking-tight">{e.field.name}</p>
        {badge}
      </div>
      <div className="mt-2.5 flex items-center gap-1.5 border-t border-border pt-2.5 text-[0.84rem] text-muted-foreground">
        <Clock className="h-3.5 w-3.5 shrink-0" />
        <span className="flex-1 whitespace-nowrap">
          {formatTimeRange(e.slot.start_time, e.slot.end_time)}
        </span>
        <span className="whitespace-nowrap">{duration}</span>
      </div>
      {b ? (
        <div className="mt-2.5 flex items-center gap-2 border-t border-border pt-2.5">
          <span className="grid h-[30px] w-[30px] shrink-0 place-items-center rounded-full bg-[rgba(34,197,94,0.15)] text-[0.68rem] font-bold text-pitch">
            {initials(b.group?.title ?? "?") || "?"}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[0.84rem] font-semibold">
              {b.group?.title ?? t("Booking", "ቦታ ማስያዣ")}
            </span>
            <span className="block text-[0.7rem] text-muted-foreground">
              {t("team", "ቡድን")}
            </span>
          </span>
        </div>
      ) : (
        <p className="mt-2.5 border-t border-border pt-2.5 text-[0.78rem] text-muted-foreground">
          {formatBirr(e.slot.price)}
          {tone === "open" && ` · ${t("nobody has booked it yet", "እስካሁን ማንም አላስያዘም")}`}
        </p>
      )}

      {/* Controls */}
      {b && b.status !== "completed" && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {b.payment_status !== "paid" && (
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
      )}
      {!b && e.slot.status !== "booked" && (
        <div className="mt-2.5">
          <Button
            size="sm"
            variant="ghost"
            disabled={pending}
            className="text-muted-foreground hover:text-red-600"
            onClick={() => startTransition(() => deleteSlot(e.slot.id))}
          >
            <Trash2 className="h-4 w-4" /> {t("Delete slot", "ክፍተቱን ሰርዝ")}
          </Button>
        </div>
      )}
    </div>
  );
}

// --- Add a booking onto the selected day -------------------------------------

function AddBookingForm({
  fields,
  groups,
  date,
  labelEn,
  labelAm,
  onClose,
}: {
  fields: OperatorField[];
  groups: GroupOption[];
  date: string;
  labelEn: string;
  labelAm: string;
  onClose: () => void;
}) {
  const t = useT();
  const [state, formAction, pending] = useActionState(addBooking, INITIAL);
  const [fieldId, setFieldId] = useState(fields[0]?.id ?? "");
  const [groupId, setGroupId] = useState(
    () => groups.find((g) => g.fieldId === fields[0]?.id)?.id ?? "",
  );

  const onThisField = groups.filter((g) => g.fieldId === fieldId);
  const elsewhere = groups.filter((g) => g.fieldId !== fieldId);

  // Changing the field defaults the group to the first squad on that field.
  useEffect(() => {
    setGroupId(groups.find((g) => g.fieldId === fieldId)?.id ?? "");
  }, [fieldId, groups]);

  // A successful save closes the form; the revalidated page shows the hour.
  useEffect(() => {
    if (state.ok) onClose();
  }, [state, onClose]);

  return (
    <form
      action={formAction}
      className="mt-1 rounded-[0.8rem] border border-pitch/40 bg-card p-4"
    >
      <p className="text-[0.9rem] font-bold">{t("New booking", "አዲስ ማስያዣ")}</p>
      <p className="mb-3 text-[0.7rem] text-muted-foreground">
        {t(
          `${labelEn}. Unpaid until you mark it paid.`,
          `${labelAm}። እስኪከፈል ድረስ ያልተከፈለ ነው።`,
        )}
      </p>
      <input type="hidden" name="date" value={date} />

      <Label htmlFor="ab-field" className="text-xs">
        {t("Field", "ሜዳ")}
      </Label>
      <Select
        id="ab-field"
        name="field_id"
        value={fieldId}
        onChange={(e) => setFieldId(e.target.value)}
        className="mb-2.5"
      >
        {fields.map((f) => (
          <option key={f.id} value={f.id}>
            {f.name}
          </option>
        ))}
      </Select>

      <Label htmlFor="ab-hour" className="text-xs">
        {t("Hour", "ሰዓት")}
      </Label>
      <Select id="ab-hour" name="start_time" defaultValue="18:00" className="mb-2.5">
        {HOURS.map((h) => (
          <option key={h} value={h}>
            {formatTimeRange(h, hourAfter(h))}
          </option>
        ))}
      </Select>

      <Label htmlFor="ab-group" className="text-xs">
        {t("Group", "ቡድን")}
      </Label>
      <Select
        id="ab-group"
        name="group_id"
        value={groupId}
        onChange={(e) => setGroupId(e.target.value)}
        className="mb-3.5"
      >
        {onThisField.map((g) => (
          <option key={g.id} value={g.id}>
            {g.title}
          </option>
        ))}
        {elsewhere.map((g) => (
          <option key={g.id} value={g.id}>
            {g.title} · {t("plays elsewhere", "ሌላ ቦታ ይጫወታል")}
          </option>
        ))}
        <option value="">{t("No group yet: publish as an open slot", "ገና ቡድን የለም፡ እንደ ክፍት ክፍተት ያውጡ")}</option>
      </Select>

      {state.error && (
        <p className="mb-2 flex items-center gap-1.5 text-sm text-red-600 dark:text-red-400">
          <AlertCircle className="h-4 w-4" /> {state.error}
        </p>
      )}

      <div className="flex items-center gap-2">
        <Button type="submit" size="sm" className="flex-1" disabled={pending}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
          {groupId ? t("Save booking", "ማስያዣ ያስቀምጡ") : t("Publish slot", "ክፍተት ያውጡ")}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onClose}>
          {t("Close", "ዝጋ")}
        </Button>
      </div>
    </form>
  );
}
