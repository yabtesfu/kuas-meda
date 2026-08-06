"use client";

import { useActionState, useState, useTransition } from "react";
import {
  Plus,
  MapPin,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Building2,
  UserCog,
  Pencil,
  Clock,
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
import { FieldStatusBadge } from "@/components/status-badges";
import { adminNav } from "@/lib/nav";
import { useT } from "@/lib/i18n";
import { formatBirr } from "@/lib/utils";
import { FIELD_STATUS_OPTIONS } from "@/lib/auth/roles";
import { SUB_CITIES, type FieldStatus, type Profile } from "@/types/database";
import type { AdminFieldRow } from "@/lib/data/admin";
import {
  createFieldAsAdmin,
  updateFieldAsAdmin,
  assignFieldOperator,
  setFieldStatusAsAdmin,
  type ActionState,
} from "../actions";

const INITIAL: ActionState = { ok: false };

/** Group key used for the "by operator" view. */
const UNASSIGNED = "__unassigned__";

export default function AdminFieldsClient({
  fields,
  operators,
}: {
  fields: AdminFieldRow[];
  operators: Profile[];
}) {
  const t = useT();
  const [showCreate, setShowCreate] = useState(false);
  const [groupBy, setGroupBy] = useState<"sub_city" | "operator">("sub_city");

  const available = fields.filter((f) => f.status === "available").length;
  const unassigned = fields.filter((f) => !f.operator_id).length;
  const down = fields.filter((f) =>
    ["out_of_service", "under_construction", "unavailable"].includes(f.status),
  ).length;

  // Bucket the fields for whichever grouping is selected.
  const groups = new Map<string, AdminFieldRow[]>();
  for (const f of fields) {
    const key =
      groupBy === "sub_city"
        ? f.sub_city
        : (f.operator?.full_name ?? UNASSIGNED);
    groups.set(key, [...(groups.get(key) ?? []), f]);
  }
  const groupKeys = [...groups.keys()].sort((a, b) => {
    if (a === UNASSIGNED) return 1;
    if (b === UNASSIGNED) return -1;
    return a.localeCompare(b);
  });

  return (
    <DashboardShell
      title={t("Fields", "ሜዳዎች")}
      description={t(
        "Register pitches and assign each one to the operator who runs it.",
        "ሜዳዎችን ያስመዝግቡ እና እያንዳንዱን ለሚያንቀሳቅሰው አንቀሳቃሽ ይመድቡ።",
      )}
      nav={adminNav}
      allow={["admin"]}
      actions={
        <Button onClick={() => setShowCreate((v) => !v)}>
          <Plus className="h-4 w-4" /> {t("Register field", "ሜዳ ያስመዝግቡ")}
        </Button>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={t("Fields", "ሜዳዎች")} value={fields.length} icon={Building2} />
        <StatCard label={t("Available", "ክፍት")} value={available} icon={CheckCircle2} />
        <StatCard label={t("Down", "ዝግ")} value={down} icon={AlertCircle} />
        <StatCard label={t("Unassigned", "ያልተመደበ")} value={unassigned} icon={UserCog} />
      </div>

      {showCreate && (
        <CreateFieldForm operators={operators} onDone={() => setShowCreate(false)} />
      )}

      <div className="mt-10 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">
          {t("All fields", "ሁሉም ሜዳዎች")} ({fields.length})
        </h2>
        <div className="flex gap-1 rounded-lg bg-muted p-1">
          <button
            type="button"
            onClick={() => setGroupBy("sub_city")}
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
              groupBy === "sub_city" ? "bg-background shadow-sm" : "text-muted-foreground"
            }`}
          >
            {t("By sub-city", "በክፍለ ከተማ")}
          </button>
          <button
            type="button"
            onClick={() => setGroupBy("operator")}
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
              groupBy === "operator" ? "bg-background shadow-sm" : "text-muted-foreground"
            }`}
          >
            {t("By operator", "በአንቀሳቃሽ")}
          </button>
        </div>
      </div>

      {fields.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-border p-10 text-center">
          <p className="font-semibold">{t("No fields yet", "እስካሁን ሜዳ የለም")}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {t(
              "Register the first pitch — operators can't create their own.",
              "የመጀመሪያውን ሜዳ ያስመዝግቡ — አንቀሳቃሾች የራሳቸውን መፍጠር አይችሉም።",
            )}
          </p>
          <Button className="mt-4" onClick={() => setShowCreate(true)}>
            <Plus className="h-4 w-4" /> {t("Register field", "ሜዳ ያስመዝግቡ")}
          </Button>
        </div>
      ) : (
        <div className="mt-4 space-y-8">
          {groupKeys.map((key) => (
            <section key={key}>
              <h3 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-muted-foreground">
                {groupBy === "sub_city" ? (
                  <MapPin className="h-4 w-4" />
                ) : (
                  <UserCog className="h-4 w-4" />
                )}
                {key === UNASSIGNED ? t("No operator assigned", "አንቀሳቃሽ አልተመደበም") : key}
                <span className="font-normal">({groups.get(key)!.length})</span>
              </h3>
              <div className="space-y-3">
                {groups.get(key)!.map((f) => (
                  <FieldRow key={f.id} field={f} operators={operators} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </DashboardShell>
  );
}

// --- One field -------------------------------------------------------------

function FieldRow({
  field,
  operators,
}: {
  field: AdminFieldRow;
  operators: Profile[];
}) {
  const t = useT();
  const [busy, startTransition] = useTransition();
  const [editing, setEditing] = useState(false);

  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="font-bold">{field.name}</h4>
              <Badge variant="outline">{field.field_type}</Badge>
              <FieldStatusBadge status={field.status} />
              {!field.operator_id && (
                <Badge variant="warning">{t("Unassigned", "ያልተመደበ")}</Badge>
              )}
            </div>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
              <MapPin className="h-3.5 w-3.5" />
              {field.sub_city} · {field.location_name}
            </p>
            <p className="mt-2 flex flex-wrap items-center gap-3 text-sm">
              <span className="font-semibold text-pitch">
                {formatBirr(field.price_per_hour)}
                <span className="font-normal text-muted-foreground">{t("/hr", "/ሰዓት")}</span>
              </span>
              <span className="text-muted-foreground">
                {t("Monthly per player", "ወርሃዊ በተጫዋች")}:{" "}
                {formatBirr(field.monthly_fee_per_player)}
              </span>
              <span className="flex items-center gap-1 text-muted-foreground">
                <Clock className="h-3.5 w-3.5" />
                {t(
                  `${field.open_slots} of ${field.total_slots} slots open`,
                  `ከ${field.total_slots} ውስጥ ${field.open_slots} ክፍት`,
                )}
              </span>
            </p>
          </div>

          <Button size="sm" variant="ghost" onClick={() => setEditing((v) => !v)}>
            <Pencil className="h-4 w-4" /> {t("Edit", "አርትዕ")}
          </Button>
        </div>

        {/* Operator + status controls */}
        <div className="mt-4 grid gap-3 border-t border-border pt-4 sm:grid-cols-2">
          <div>
            <Label htmlFor={`op-${field.id}`} className="text-xs">
              {t("Assigned operator", "የተመደበ አንቀሳቃሽ")}
            </Label>
            <Select
              id={`op-${field.id}`}
              disabled={busy}
              value={field.operator_id ?? ""}
              onChange={(e) => {
                const value = e.target.value || null;
                startTransition(() => assignFieldOperator(field.id, value));
              }}
            >
              <option value="">{t("— No operator —", "— አንቀሳቃሽ የለም —")}</option>
              {operators.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.full_name}
                  {o.operator_sub_city ? ` · ${o.operator_sub_city}` : ""}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor={`st-${field.id}`} className="text-xs">
              {t("Status (admin override)", "ሁኔታ (የአስተዳዳሪ ውሳኔ)")}
            </Label>
            <Select
              id={`st-${field.id}`}
              disabled={busy}
              value={field.status}
              onChange={(e) => {
                const value = e.target.value as FieldStatus;
                startTransition(() => setFieldStatusAsAdmin(field.id, value));
              }}
            >
              {FIELD_STATUS_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {t(o.label, o.labelAm)}
                </option>
              ))}
            </Select>
          </div>
        </div>

        {editing && <EditFieldForm field={field} onDone={() => setEditing(false)} />}
      </CardContent>
    </Card>
  );
}

// --- Forms -----------------------------------------------------------------

function CreateFieldForm({
  operators,
  onDone,
}: {
  operators: Profile[];
  onDone: () => void;
}) {
  const t = useT();
  const [state, formAction, pending] = useActionState(createFieldAsAdmin, INITIAL);

  return (
    <Card className="mt-6 border-pitch">
      <CardContent className="p-5">
        <h2 className="text-lg font-bold">{t("Register a field", "ሜዳ ያስመዝግቡ")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {t(
            "Only an admin registers fields. Assign the operator now or later.",
            "ሜዳዎችን የሚያስመዘግበው አስተዳዳሪ ብቻ ነው። አንቀሳቃሹን አሁን ወይም በኋላ ይመድቡ።",
          )}
        </p>

        <form action={formAction} className="mt-4 grid gap-4 sm:grid-cols-2">
          <FormFeedback state={state} />

          <div>
            <Label htmlFor="f-name">{t("Field name", "የሜዳ ስም")}</Label>
            <Input id="f-name" name="name" required />
          </div>
          <div>
            <Label htmlFor="f-loc">{t("Location / landmark", "አካባቢ / ምልክት")}</Label>
            <Input id="f-loc" name="location_name" required />
          </div>
          <div>
            <Label htmlFor="f-sub">{t("Sub-city", "ክፍለ ከተማ")}</Label>
            <Select id="f-sub" name="sub_city" defaultValue="Bole">
              {SUB_CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="f-op">{t("Operator", "አንቀሳቃሽ")}</Label>
            <Select id="f-op" name="operator_id" defaultValue="">
              <option value="">{t("— Assign later —", "— በኋላ ይመድቡ —")}</option>
              {operators.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.full_name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="f-type">{t("Type", "ዓይነት")}</Label>
            <Select id="f-type" name="field_type" defaultValue="5v5">
              <option value="5v5">5v5</option>
              <option value="7v7">7v7</option>
              <option value="11v11">11v11</option>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="f-price">{t("Price/hr", "ዋጋ/ሰዓት")}</Label>
              <Input id="f-price" name="price_per_hour" type="number" min={0} defaultValue={1200} />
            </div>
            <div>
              <Label htmlFor="f-fee">{t("Monthly/player", "ወርሃዊ/ተጫዋች")}</Label>
              <Input
                id="f-fee"
                name="monthly_fee_per_player"
                type="number"
                min={0}
                defaultValue={500}
              />
            </div>
          </div>
          <div>
            <Label htmlFor="f-lat">
              {t("Latitude", "ኬክሮስ")}{" "}
              <span className="font-normal text-muted-foreground">
                {t("(optional)", "(አማራጭ)")}
              </span>
            </Label>
            <Input id="f-lat" name="latitude" inputMode="decimal" placeholder="9.0192696" />
          </div>
          <div>
            <Label htmlFor="f-lng">
              {t("Longitude", "ኬንትሮስ")}{" "}
              <span className="font-normal text-muted-foreground">
                {t("(optional)", "(አማራጭ)")}
              </span>
            </Label>
            <Input id="f-lng" name="longitude" inputMode="decimal" placeholder="38.8514509" />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="f-img">
              {t("Card image path", "የካርድ ምስል መንገድ")}{" "}
              <span className="font-normal text-muted-foreground">
                {t("(optional)", "(አማራጭ)")}
              </span>
            </Label>
            <Input
              id="f-img"
              name="image_url"
              placeholder="/field-photos/your-field/card.webp"
            />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="f-desc">{t("Description", "መግለጫ")}</Label>
            <Textarea id="f-desc" name="description" />
          </div>
          <div className="flex gap-2 sm:col-span-2">
            <Button type="submit" disabled={pending}>
              {pending && <Loader2 className="h-4 w-4 animate-spin" />}
              {t("Register field", "ሜዳ ያስመዝግቡ")}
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

function EditFieldForm({
  field,
  onDone,
}: {
  field: AdminFieldRow;
  onDone: () => void;
}) {
  const t = useT();
  const [state, formAction, pending] = useActionState(updateFieldAsAdmin, INITIAL);

  return (
    <form
      action={formAction}
      className="mt-4 grid gap-4 rounded-xl border border-border bg-muted/40 p-4 sm:grid-cols-2"
    >
      <input type="hidden" name="field_id" value={field.id} />
      <FormFeedback state={state} />

      <div>
        <Label htmlFor={`e-name-${field.id}`}>{t("Field name", "የሜዳ ስም")}</Label>
        <Input id={`e-name-${field.id}`} name="name" defaultValue={field.name} required />
      </div>
      <div>
        <Label htmlFor={`e-loc-${field.id}`}>{t("Location", "አካባቢ")}</Label>
        <Input
          id={`e-loc-${field.id}`}
          name="location_name"
          defaultValue={field.location_name}
          required
        />
      </div>
      <div>
        <Label htmlFor={`e-sub-${field.id}`}>{t("Sub-city", "ክፍለ ከተማ")}</Label>
        <Select id={`e-sub-${field.id}`} name="sub_city" defaultValue={field.sub_city}>
          {SUB_CITIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </Select>
      </div>
      <div>
        <Label htmlFor={`e-type-${field.id}`}>{t("Type", "ዓይነት")}</Label>
        <Select id={`e-type-${field.id}`} name="field_type" defaultValue={field.field_type}>
          <option value="5v5">5v5</option>
          <option value="7v7">7v7</option>
          <option value="11v11">11v11</option>
        </Select>
      </div>
      <div>
        <Label htmlFor={`e-price-${field.id}`}>{t("Price/hr", "ዋጋ/ሰዓት")}</Label>
        <Input
          id={`e-price-${field.id}`}
          name="price_per_hour"
          type="number"
          min={0}
          defaultValue={field.price_per_hour}
        />
      </div>
      <div>
        <Label htmlFor={`e-fee-${field.id}`}>
          {t("Monthly fee per player", "ወርሃዊ ክፍያ በተጫዋች")}
        </Label>
        <Input
          id={`e-fee-${field.id}`}
          name="monthly_fee_per_player"
          type="number"
          min={0}
          defaultValue={field.monthly_fee_per_player}
        />
      </div>
      <div className="sm:col-span-2">
        <Label htmlFor={`e-desc-${field.id}`}>{t("Description", "መግለጫ")}</Label>
        <Textarea
          id={`e-desc-${field.id}`}
          name="description"
          defaultValue={field.description}
        />
      </div>
      <div className="flex gap-2 sm:col-span-2">
        <Button type="submit" size="sm" disabled={pending}>
          {pending && <Loader2 className="h-4 w-4 animate-spin" />}
          {t("Save", "አስቀምጥ")}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onDone}>
          {t("Cancel", "ይቅር")}
        </Button>
      </div>
    </form>
  );
}

function FormFeedback({ state }: { state: ActionState }) {
  if (state.error) {
    return (
      <div
        role="alert"
        className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300 sm:col-span-2"
      >
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
        <span>{state.error}</span>
      </div>
    );
  }
  if (state.ok && state.message) {
    return (
      <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300 sm:col-span-2">
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
        <span>{state.message}</span>
      </div>
    );
  }
  return null;
}
