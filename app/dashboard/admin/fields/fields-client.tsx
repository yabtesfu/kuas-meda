"use client";

import {
  useActionState,
  useEffect,
  useMemo,
  useState,
  useTransition,
} from "react";
import {
  Plus,
  MapPin,
  Loader2,
  AlertCircle,
  Camera,
  CheckCircle2,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import { DisplayTitle } from "@/components/display-title";
import { MapLinkInput } from "@/components/map-link-input";
import { AreaInput } from "@/components/places/area-input";
import { placeAt } from "@/lib/locations";
import type { MapPoint } from "@/lib/map-link";
import { FieldPhotosInput } from "@/components/field-photos-input";
import { PhotoLightbox } from "@/components/admin/photo-lightbox";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectMenu } from "@/components/ui/select-menu";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { FieldStatusBadge } from "@/components/status-badges";
import { useT } from "@/lib/i18n";
import { nearestSubCity } from "@/lib/map-link";
import { cn, formatBirr } from "@/lib/utils";
import { FIELD_STATUS_OPTIONS, fieldStatusMeta } from "@/lib/auth/roles";
import { createClient as createBrowserSupabaseClient } from "@/lib/supabase/client";
import {
  FIELD_TYPES,
  SUB_CITIES,
  type FieldStatus,
  type FieldType,
  type Profile,
} from "@/types/database";
import type { AdminFieldRow } from "@/lib/data/admin";
import {
  createFieldAsAdmin,
  deleteFieldAsAdmin,
  discardFieldPhotoUploads,
  prepareFieldPhotoUploads,
  updateFieldAsAdmin,
  assignFieldOperator,
  setFieldStatusAsAdmin,
  type ActionState,
} from "../actions";

const INITIAL: ActionState = { ok: false };

/** The rail's status filter folds every non bookable state into one bucket. */
type StatusBucket = "available" | "booked" | "down";

function bucket(status: FieldStatus): StatusBucket {
  if (status === "available") return "available";
  if (status === "booked") return "booked";
  return "down";
}

type Draft = { operator?: string; status?: FieldStatus };

export default function AdminFieldsClient({
  fields,
  operators,
  initialFieldId,
  initialCreate = false,
}: {
  fields: AdminFieldRow[];
  operators: Profile[];
  /** From ?field=, when the overview links straight to one field. */
  initialFieldId?: string;
  /** From ?new=1: open the register form on arrival. */
  initialCreate?: boolean;
}) {
  const t = useT();

  // Filters
  const [search, setSearch] = useState("");
  const [subCities, setSubCities] = useState<string[]>([]);
  const [statuses, setStatuses] = useState<StatusBucket[]>([]);
  const [types, setTypes] = useState<FieldType[]>([]);
  const [unassignedOnly, setUnassignedOnly] = useState(false);
  const [sort, setSort] = useState<"price-asc" | "price-desc" | "name">("price-asc");
  const [showFilters, setShowFilters] = useState(false);

  // Selection + staged edits. Operator and status changes sit in a draft per
  // field until Save commits them, so two edits become one deliberate action.
  const [selId, setSelId] = useState<string | null>(initialFieldId ?? fields[0]?.id ?? null);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [saved, setSaved] = useState(false);
  const [busy, startTransition] = useTransition();
  const [detailOpen, setDetailOpen] = useState(Boolean(initialFieldId));

  const [showCreate, setShowCreate] = useState(initialCreate);
  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  /** Which gallery photo the lightbox shows; null keeps it closed. */
  const [shot, setShot] = useState<number | null>(null);
  useEffect(() => setShot(null), [selId]);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, startDelete] = useTransition();
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!saved) return;
    const id = setTimeout(() => setSaved(false), 1800);
    return () => clearTimeout(id);
  }, [saved]);

  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(id);
  }, [notice]);

  const available = fields.filter((f) => f.status === "available").length;
  const unassigned = fields.filter((f) => !f.operator_id).length;

  const subCityList = useMemo(
    () => [...new Set(fields.map((f) => f.sub_city))].sort((a, b) => a.localeCompare(b)),
    [fields],
  );

  const statusBuckets: { key: StatusBucket; label: string }[] = [
    { key: "available", label: t("Available") },
    { key: "booked", label: t("Booked") },
    { key: "down", label: t("Down") },
  ];

  const q = search.trim().toLowerCase();
  const filtered = useMemo(() => {
    const list = fields.filter(
      (f) =>
        (subCities.length === 0 || subCities.includes(f.sub_city)) &&
        (statuses.length === 0 || statuses.includes(bucket(f.status))) &&
        (types.length === 0 || types.includes(f.field_type)) &&
        (!unassignedOnly || !f.operator_id) &&
        (!q ||
          f.name.toLowerCase().includes(q) ||
          f.location_name.toLowerCase().includes(q) ||
          f.sub_city.toLowerCase().includes(q)),
    );
    return [...list].sort((a, b) =>
      sort === "price-asc"
        ? a.price_per_hour - b.price_per_hour
        : sort === "price-desc"
          ? b.price_per_hour - a.price_per_hour
          : a.name.localeCompare(b.name),
    );
  }, [fields, subCities, statuses, types, unassignedOnly, q, sort]);

  const sel = fields.find((f) => f.id === selId) ?? fields[0] ?? null;
  const draft: Draft = sel ? (drafts[sel.id] ?? {}) : {};
  const operatorDraft = draft.operator ?? sel?.operator_id ?? "";
  const statusDraft = draft.status ?? sel?.status ?? "available";
  const dirty =
    !!sel && (operatorDraft !== (sel.operator_id ?? "") || statusDraft !== sel.status);

  function setDraft(fieldId: string, patch: Draft) {
    setDrafts((prev) => ({ ...prev, [fieldId]: { ...prev[fieldId], ...patch } }));
    setSaved(false);
  }

  function toggle<T>(list: T[], set: (next: T[]) => void, value: T) {
    set(list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);
  }

  function save() {
    if (!sel || !dirty) return;
    const field = sel;
    const op = operatorDraft;
    const st = statusDraft;
    startTransition(async () => {
      if (op !== (field.operator_id ?? "")) {
        await assignFieldOperator(field.id, op || null);
      }
      if (st !== field.status) {
        await setFieldStatusAsAdmin(field.id, st);
      }
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[field.id];
        return next;
      });
      setSaved(true);
    });
  }

  function deleteField() {
    if (!sel) return;
    const field = sel;
    startDelete(async () => {
      const result = await deleteFieldAsAdmin(field.id);
      if (!result.ok) {
        setDeleteError(result.error ?? "Could not delete the field.");
        return;
      }
      setConfirmingDelete(false);
      setDetailOpen(false);
      setSelId(null);
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[field.id];
        return next;
      });
    });
  }

  const activeFilters =
    subCities.length + statuses.length + types.length + (unassignedOnly ? 1 : 0);

  const filterRail = (
    <div className="flex h-full flex-col gap-6">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t("Search fields")}
          className="pl-9"
          aria-label={t("Search fields")}
        />
      </div>

      <div>
        <p className="mb-2 text-[0.68rem] font-bold uppercase tracking-[0.14em] text-muted-foreground">
          {t("Sort")}
        </p>
        <SelectMenu
          aria-label={t("Sort fields")}
          value={sort}
          onChange={(v) => setSort(v as typeof sort)}
          options={[
            { value: "price-asc", label: t("Price: low to high") },
            { value: "price-desc", label: t("Price: high to low") },
            { value: "name", label: t("Name") },
          ]}
          className="h-9 text-[0.8rem]"
        />
      </div>

      <div>
        <p className="mb-2 text-[0.68rem] font-bold uppercase tracking-[0.14em] text-muted-foreground">
          {t("Sub city")}
        </p>
        {subCityList.map((c) => (
          <CheckRow
            key={c}
            label={c}
            count={fields.filter((f) => f.sub_city === c).length}
            checked={subCities.includes(c)}
            onToggle={() => toggle(subCities, setSubCities, c)}
          />
        ))}
      </div>

      <div>
        <p className="mb-2 text-[0.68rem] font-bold uppercase tracking-[0.14em] text-muted-foreground">
          {t("Status")}
        </p>
        {statusBuckets.map((st) => (
          <CheckRow
            key={st.key}
            label={st.label}
            count={fields.filter((f) => bucket(f.status) === st.key).length}
            checked={statuses.includes(st.key)}
            onToggle={() => toggle(statuses, setStatuses, st.key)}
          />
        ))}
      </div>

      <div>
        <p className="mb-2.5 text-[0.68rem] font-bold uppercase tracking-[0.14em] text-muted-foreground">
          {t("Field type")}
        </p>
        <div className="flex flex-wrap gap-2">
          {FIELD_TYPES.map((ty) => {
            const on = types.includes(ty);
            return (
              <button
                key={ty}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(types, setTypes, ty)}
                className={cn(
                  "rounded-[0.6rem] px-3.5 py-1.5 text-[0.8rem] font-semibold transition-colors",
                  on
                    ? "bg-[rgba(34,197,94,0.14)] text-pitch-dark shadow-[inset_0_0_0_1px_rgba(34,197,94,0.4)] dark:text-pitch-light"
                    : "bg-card text-foreground shadow-[inset_0_0_0_1px_hsl(var(--border))] hover:bg-muted",
                )}
              >
                {ty}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <p className="mb-2 text-[0.68rem] font-bold uppercase tracking-[0.14em] text-muted-foreground">
          {t("Assignment")}
        </p>
        <CheckRow
          label={t("Unassigned only")}
          count={unassigned}
          checked={unassignedOnly}
          onToggle={() => setUnassignedOnly((v) => !v)}
        />
      </div>
    </div>
  );

  const detailPanel = sel && (
    <div className="flex h-full flex-col gap-4">
      <div className="space-y-2">
        <button
          type="button"
          onClick={() => sel.images.length > 0 && setShot(0)}
          aria-label={t("Open photos")}
          className="relative block aspect-[16/10] w-full overflow-hidden rounded-xl bg-muted"
        >
          {sel.image_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={sel.image_url}
              alt={sel.name}
              className="h-full w-full object-cover"
            />
          )}
          {sel.images.length > 1 && (
            <span className="absolute bottom-2 right-2 z-[1] flex items-center gap-1 rounded-full bg-black/60 px-2 py-0.5 text-[0.7rem] font-semibold text-white">
              <Camera className="h-3 w-3" />
              {sel.images.length}
            </span>
          )}
        </button>
        {sel.images.length > 1 && (
          <div className="flex flex-wrap gap-1.5">
            {sel.images.map((url, i) => (
              <button
                key={url}
                type="button"
                onClick={() => setShot(i)}
                aria-label={t("Photo") + " " + String(i + 1)}
                className="h-12 w-16 shrink-0 overflow-hidden rounded-lg border border-border"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt="" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>

      <div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="navy">{sel.field_type}</Badge>
          <FieldStatusBadge status={sel.status} />
          {!sel.operator_id && (
            <Badge variant="warning">{t("Unassigned")}</Badge>
          )}
        </div>
        <h2 className="mt-2.5 text-lg font-bold tracking-tight">{sel.name}</h2>
        <p className="mt-1 flex items-center gap-1.5 text-[0.82rem] text-muted-foreground">
          <MapPin className="h-3.5 w-3.5 shrink-0" />
          {sel.sub_city} · {sel.location_name}
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-[0.6rem] border border-border bg-card px-1 py-2.5 text-center">
          <p className="text-[0.86rem] font-extrabold text-pitch">
            {formatBirr(sel.price_per_hour)}
          </p>
          <p className="mt-1 text-[0.58rem] font-bold uppercase tracking-[0.1em] text-muted-foreground">
            {t("Per hour")}
          </p>
        </div>
        <div className="rounded-[0.6rem] border border-border bg-card px-1 py-2.5 text-center">
          <p className="text-[0.86rem] font-extrabold">
            {formatBirr(sel.monthly_fee_per_player)}
          </p>
          <p className="mt-1 text-[0.58rem] font-bold uppercase tracking-[0.1em] text-muted-foreground">
            {t("Monthly / player")}
          </p>
        </div>
        <div className="rounded-[0.6rem] border border-border bg-card px-1 py-2.5 text-center">
          <p className="text-[0.86rem] font-extrabold">
            {sel.open_slots}/{sel.total_slots}
          </p>
          <p className="mt-1 text-[0.58rem] font-bold uppercase tracking-[0.1em] text-muted-foreground">
            {t("Open slots")}
          </p>
        </div>
      </div>

      <div>
        <Label htmlFor="sel-op" className="text-[0.8rem]">
          {t("Assigned operator")}
        </Label>
        <SelectMenu
          id="sel-op"
          disabled={busy}
          value={operatorDraft}
          onChange={(v) => setDraft(sel.id, { operator: v })}
          options={[
            { value: "", label: t("No operator") },
            ...operators.map((o) => ({
              value: o.id,
              label: o.full_name,
              hint: o.operator_sub_city ?? undefined,
            })),
          ]}
        />
      </div>

      <div>
        <Label htmlFor="sel-st" className="text-[0.8rem]">
          {t("Status (admin override)")}
        </Label>
        <SelectMenu
          id="sel-st"
          disabled={busy}
          value={statusDraft}
          onChange={(v) => setDraft(sel.id, { status: v as FieldStatus })}
          options={FIELD_STATUS_OPTIONS.map((o) => ({
            value: o.value,
            label: t(o.label),
          }))}
        />
        <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
          {t(fieldStatusMeta(statusDraft).description)}
        </p>
      </div>

      <div className="mt-auto grid gap-2 pt-2">
        <Button
          variant="secondary"
          className="w-full"
          disabled={!dirty || busy}
          onClick={save}
        >
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          {saved ? t("Saved") : t("Save changes")}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="w-full"
          onClick={() => setEditing(true)}
        >
          {t("Edit field details")}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="w-full text-red-600 hover:bg-red-50 hover:text-red-700 dark:text-red-400 dark:hover:bg-red-500/10 dark:hover:text-red-300"
          onClick={() => {
            setDeleteError(null);
            setConfirmingDelete(true);
          }}
        >
          <Trash2 className="h-4 w-4" /> {t("Delete field")}
        </Button>
      </div>
    </div>
  );

  return (
    <div className="py-4 lg:grid lg:grid-cols-[190px_minmax(0,1fr)] lg:gap-6 xl:grid-cols-[190px_minmax(0,1fr)_380px] 2xl:grid-cols-[200px_minmax(0,1fr)_420px]">
      <aside className="hidden lg:block lg:self-start lg:sticky lg:top-6">
        {filterRail}
      </aside>

      <main className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <DisplayTitle as="h1" text={t("Fields")} className="ax-title" />
            <p className="ax-lead">
              {t(
                `${fields.length} fields · ${available} available · ${unassigned} unassigned`,
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="lg:hidden"
              onClick={() => setShowFilters((v) => !v)}
            >
              <SlidersHorizontal className="h-4 w-4" />
              {t("Filters")}
              {activeFilters > 0 && (
                <span className="grid h-5 min-w-5 place-items-center rounded-full bg-pitch px-1 text-[0.68rem] font-bold text-white">
                  {activeFilters}
                </span>
              )}
            </Button>
            <Button onClick={() => setShowCreate(true)}>
              <Plus className="h-4 w-4" /> {t("Register field")}
            </Button>
          </div>
        </div>

        {notice && (
          <div className="mt-4 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        {showFilters && (
          <div className="mt-4 rounded-2xl border border-border bg-card p-4 lg:hidden">
            {filterRail}
          </div>
        )}

        {fields.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-border p-10 text-center">
            <p className="font-semibold">{t("No fields yet")}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {t(
                "Register the first pitch: operators can't create their own.",
              )}
            </p>
            <Button className="mt-4" onClick={() => setShowCreate(true)}>
              <Plus className="h-4 w-4" /> {t("Register field")}
            </Button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-border p-10 text-center">
            <p className="font-semibold">
              {t("No fields match these filters")}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {t("Clear a filter or search differently.")}
            </p>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-4">
            {filtered.map((f) => (
              <FieldCard
                key={f.id}
                field={f}
                selected={f.id === (sel?.id ?? null)}
                onSelect={() => {
                  setSelId(f.id);
                  setDetailOpen(true);
                  setSaved(false);
                }}
              />
            ))}
          </div>
        )}
      </main>

      {/* Desktop detail column */}
      {sel && (
        <aside className="hidden xl:block xl:self-start xl:sticky xl:top-6">
          <div className="ax-scroll flex max-h-[calc(100vh-3rem)] min-h-[calc(100vh-6rem)] flex-col overflow-y-auto rounded-2xl border border-border bg-card p-5">
            {detailPanel}
          </div>
        </aside>
      )}

      {/* Below xl the same panel opens as a dialog when a card is tapped. */}
      {sel && detailOpen && (
        <div
          className="admin-overlay fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/70 p-4 xl:hidden"
          onClick={() => setDetailOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={sel.name}
            onClick={(e) => e.stopPropagation()}
            className="admin-overlay__panel relative my-auto w-full max-w-sm rounded-2xl border border-border bg-card p-4 shadow-[0_30px_70px_-30px_rgba(0,0,0,0.8)]"
          >
            <button
              type="button"
              onClick={() => setDetailOpen(false)}
              aria-label={t("Close")}
              className="absolute right-3 top-3 z-10 grid h-8 w-8 place-items-center rounded-full bg-black/40 text-white transition-colors hover:bg-black/60"
            >
              <X className="h-4 w-4" />
            </button>
            {detailPanel}
          </div>
        </div>
      )}

      {sel && shot != null && sel.images.length > 0 && (
        <PhotoLightbox
          photos={sel.images}
          index={Math.min(shot, sel.images.length - 1)}
          title={sel.name}
          onIndex={setShot}
          onClose={() => setShot(null)}
        />
      )}

      {showCreate && (
        <CreateFieldForm
          operators={operators}
          onDone={() => setShowCreate(false)}
          onCreated={(id, message) => {
            setShowCreate(false);
            setNotice(message);
            if (id) {
              setSelId(id);
              setDetailOpen(true);
            }
          }}
        />
      )}
      {editing && sel && (
        <EditFieldForm field={sel} onDone={() => setEditing(false)} />
      )}

      {confirmingDelete && sel && (
        <div
          className="admin-overlay fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/70 p-4"
          onClick={() => !deleting && setConfirmingDelete(false)}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-label={t("Delete this field?")}
            onClick={(e) => e.stopPropagation()}
            className="admin-overlay__panel my-auto w-full max-w-sm rounded-2xl border border-border bg-card p-5 shadow-[0_30px_70px_-30px_rgba(0,0,0,0.8)]"
          >
            <h2 className="text-lg font-bold">
              {t("Delete this field?")}
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {t(
                `${sel.name} goes away for good, and its photos, time slots, groups and their bookings go with it. This cannot be undone.`,
              )}
            </p>
            {deleteError && (
              <div
                role="alert"
                className="mt-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{deleteError}</span>
              </div>
            )}
            <div className="mt-4 flex gap-2">
              <Button variant="destructive" disabled={deleting} onClick={deleteField}>
                {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
                {t("Delete field")}
              </Button>
              <Button
                variant="ghost"
                disabled={deleting}
                onClick={() => setConfirmingDelete(false)}
              >
                {t("Cancel")}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// --- Filter checkbox row ---------------------------------------------------

function CheckRow({
  label,
  count,
  checked,
  onToggle,
}: {
  label: string;
  count: number;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={onToggle}
      className="flex w-full items-center gap-2.5 py-1.5 text-left text-sm text-foreground"
    >
      <span
        className={cn(
          "h-4 w-4 shrink-0 rounded border transition-all",
          checked
            ? "border-pitch bg-pitch shadow-[inset_0_0_0_3px_hsl(var(--card))]"
            : "border-border bg-card",
        )}
      />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      <span className="text-xs text-muted-foreground">{count}</span>
    </button>
  );
}

// --- One field card --------------------------------------------------------

function FieldCard({
  field,
  selected,
  onSelect,
}: {
  field: AdminFieldRow;
  selected: boolean;
  onSelect: () => void;
}) {
  const t = useT();
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className="hover-lift relative overflow-hidden rounded-2xl border border-border bg-card text-left shadow-sm"
    >
      <div className="relative aspect-[16/10] overflow-hidden bg-muted">
        {field.image_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={field.image_url}
            alt={field.name}
            className="h-full w-full object-cover"
          />
        )}
        <span className="absolute left-2.5 top-2.5">
          <Badge variant="navy">{field.field_type}</Badge>
        </span>
        <span className="absolute right-2.5 top-2.5">
          <FieldStatusBadge status={field.status} />
        </span>
      </div>
      <div className="px-4 pb-4 pt-3.5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="min-w-0 text-[0.95rem] font-bold leading-snug">{field.name}</h3>
          <span className="whitespace-nowrap text-[0.85rem] font-bold text-pitch">
            {formatBirr(field.price_per_hour)}
            <span className="text-[0.72rem] font-normal text-muted-foreground">
              {t("/hr")}
            </span>
          </span>
        </div>
        <p className="mt-1 truncate text-[0.8rem] text-muted-foreground">
          {field.sub_city} · {field.location_name}
        </p>
        <div className="mt-3 flex items-center justify-between gap-2 text-xs">
          <span className="font-medium text-pitch-dark dark:text-pitch-light">
            {t(
              `${field.open_slots} of ${field.total_slots} slots open`,
            )}
          </span>
          {field.operator_id ? (
            <span className="truncate text-muted-foreground">
              {field.operator?.full_name}
            </span>
          ) : (
            <Badge variant="warning">{t("Unassigned")}</Badge>
          )}
        </div>
      </div>
      {selected && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-2xl border-2 border-pitch"
        />
      )}
    </button>
  );
}

// --- Forms -----------------------------------------------------------------

/** Field type as a chip row; the picked value rides along as a hidden input. */
function TypePicker({
  value,
  onChange,
}: {
  value: FieldType;
  onChange: (type: FieldType) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {FIELD_TYPES.map((ty) => (
        <button
          key={ty}
          type="button"
          aria-pressed={value === ty}
          onClick={() => onChange(ty)}
          className={cn(
            "rounded-[0.6rem] px-3.5 py-1.5 text-[0.8rem] font-semibold transition-colors",
            value === ty
              ? "bg-[rgba(34,197,94,0.14)] text-pitch-dark shadow-[inset_0_0_0_1px_rgba(34,197,94,0.4)] dark:text-pitch-light"
              : "bg-card text-foreground shadow-[inset_0_0_0_1px_hsl(var(--border))] hover:bg-muted",
          )}
        >
          {ty}
        </button>
      ))}
      <input type="hidden" name="field_type" value={value} />
    </div>
  );
}

// Cards and the field page show photos at most about 1,100px wide, and an
// untouched camera PNG of several MB made the Worker pull the whole file from
// Storage for every resize.
async function shrinkPhoto(file: File): Promise<File> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return file;
  }
  const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const encode = (type: string) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.85));
  // A browser that cannot encode WebP hands back a PNG instead.
  let blob = await encode("image/webp");
  if (blob?.type !== "image/webp") blob = await encode("image/jpeg");
  if (!blob || blob.size >= file.size) return file;
  const ext = blob.type === "image/webp" ? "webp" : "jpg";
  return new File([blob], `${file.name.replace(/\.[^.]+$/, "")}.${ext}`, { type: blob.type });
}

function CreateFieldForm({
  operators,
  onDone,
  onCreated,
}: {
  operators: Profile[];
  onDone: () => void;
  onCreated: (id: string | null, message: string) => void;
}) {
  const t = useT();
  const [state, setState] = useState<ActionState>(INITIAL);
  const [photos, setPhotos] = useState<File[]>([]);
  const [fieldType, setFieldType] = useState<FieldType>("5v5");
  const [subCity, setSubCity] = useState<string>("Bole");
  const [pin, setPin] = useState<MapPoint | null>(null);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const busy = submitting || uploading;

  async function submit(formData: FormData) {
    setSubmitError(null);
    setState(INITIAL);
    setUploading(photos.length > 0);
    setSubmitting(photos.length === 0);
    setUploadProgress(0);
    const uploadedPaths: string[] = [];
    let registrationStarted = false;

    try {
      if (photos.length) {
        const files = await Promise.all(photos.map(shrinkPhoto));
        const prepared = await prepareFieldPhotoUploads(
          files.map(({ name, size, type }) => ({ name, size, type })),
        );
        if (!prepared.ok) throw new Error(prepared.error);

        const supabase = createBrowserSupabaseClient();
        if (!supabase) throw new Error("Supabase is not configured for photo uploads.");

        for (let i = 0; i < prepared.uploads.length; i++) {
          const upload = prepared.uploads[i];
          const photo = files[i];
          // Every upload gets a fresh folder, so a path never changes content.
          const { error } = await supabase.storage
            .from("field-photos")
            .uploadToSignedUrl(upload.path, upload.token, photo, {
              contentType: photo.type || "image/jpeg",
              cacheControl: "31536000",
            });
          if (error) throw new Error(`Photo upload failed: ${error.message}`);
          uploadedPaths.push(upload.path);
          setUploadProgress(i + 1);
        }

        // Only these short paths pass through the app. The photo bytes have
        // already travelled directly from the browser to Supabase Storage.
        formData.set("photo_paths", JSON.stringify(uploadedPaths));
      }

      registrationStarted = true;
      setUploading(false);
      setSubmitting(true);
      const result = await createFieldAsAdmin(INITIAL, formData);
      setState(result);
      if (result.ok) {
        setPhotos([]);
        const name = String(formData.get("name") ?? "").trim();
        onCreated(result.id ?? null, t(`${name} registered.`));
        return;
      }
    } catch (error) {
      // A failed Storage upload is safe to roll back. Once registration has
      // started, the server action owns cleanup so we never delete photos from
      // a field that may already have been created.
      if (!registrationStarted && uploadedPaths.length) {
        try {
          await discardFieldPhotoUploads(uploadedPaths);
        } catch {
          /* best-effort cleanup; preserve the useful original error below */
        }
      }
      setSubmitError(
        error instanceof Error
          ? error.message
          : "Could not register the field. Please try again.",
      );
    } finally {
      setUploading(false);
      setSubmitting(false);
    }
  }

  return (
    <div
      className="admin-overlay fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/70 p-4"
      onClick={onDone}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("Register a field")}
        onClick={(e) => e.stopPropagation()}
        className="admin-overlay__panel my-auto w-full max-w-2xl rounded-2xl border border-border bg-card p-5 shadow-[0_30px_70px_-30px_rgba(0,0,0,0.8)]"
      >
        <h2 className="text-lg font-bold">{t("Register a field")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {t(
            "Only an admin registers fields. Assign the operator now or later.",
          )}
        </p>

        <form action={submit} className="mt-4 grid gap-4 sm:grid-cols-2">
          <FormFeedback state={submitError ? { ok: false, error: submitError } : state} />

          <div>
            <Label htmlFor="f-name">{t("Field name")}</Label>
            <Input id="f-name" name="name" required />
          </div>
          <div>
            <Label htmlFor="f-loc">{t("Location / landmark")}</Label>
            <Input id="f-loc" name="location_name" required />
          </div>
          <div>
            <Label htmlFor="f-sub">{t("Sub city")}</Label>
            <SelectMenu
              id="f-sub"
              name="sub_city"
              value={subCity}
              onChange={setSubCity}
              options={SUB_CITIES.map((c) => ({ value: c, label: c }))}
            />
          </div>
          <div>
            <Label htmlFor="f-op">{t("Operator")}</Label>
            <SelectMenu
              id="f-op"
              name="operator_id"
              defaultValue=""
              options={[
                { value: "", label: t("Assign later") },
                ...operators.map((o) => ({
                  value: o.id,
                  label: o.full_name,
                  hint: o.operator_sub_city ?? undefined,
                })),
              ]}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="f-price">{t("Price/hr")}</Label>
              <Input id="f-price" name="price_per_hour" type="number" min={0} defaultValue={1200} />
            </div>
            <div>
              <Label htmlFor="f-fee">{t("Monthly/player")}</Label>
              <Input
                id="f-fee"
                name="monthly_fee_per_player"
                type="number"
                min={0}
                defaultValue={500}
              />
            </div>
          </div>
          <div className="sm:col-span-2">
            <Label>{t("Type")}</Label>
            <TypePicker value={fieldType} onChange={setFieldType} />
          </div>
          <MapLinkInput
            onPoint={(p) => {
              setPin(p);
              placeAt(p)
                .then((r) => setSubCity(r.subCity?.name ?? nearestSubCity(p) ?? subCity))
                .catch(() => setSubCity(nearestSubCity(p) ?? subCity));
            }}
          />
          <AreaInput id="f-area" subCity={subCity} onSubCity={setSubCity} point={pin} />
          <FieldPhotosInput photos={photos} onChange={setPhotos} />
          <div className="sm:col-span-2">
            <Label htmlFor="f-desc">{t("Description")}</Label>
            <Textarea id="f-desc" name="description" />
          </div>
          <div className="flex gap-2 sm:col-span-2">
            <Button type="submit" disabled={busy}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              {uploading
                ? t(
                    `Uploading photos ${uploadProgress}/${photos.length}…`,
                  )
                : submitting
                  ? t("Registering field…")
                  : t("Register field")}
            </Button>
            <Button type="button" variant="ghost" onClick={onDone} disabled={busy}>
              {t("Cancel")}
            </Button>
          </div>
        </form>
      </div>
    </div>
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
  const [fieldType, setFieldType] = useState<FieldType>(field.field_type);
  const [subCity, setSubCity] = useState<string>(field.sub_city);

  return (
    <div
      className="admin-overlay fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/70 p-4"
      onClick={onDone}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("Edit field details")}
        onClick={(e) => e.stopPropagation()}
        className="admin-overlay__panel my-auto w-full max-w-2xl rounded-2xl border border-border bg-card p-5 shadow-[0_30px_70px_-30px_rgba(0,0,0,0.8)]"
      >
        <h2 className="text-lg font-bold">{t("Edit field details")}</h2>
        <form action={formAction} className="mt-4 grid gap-4 sm:grid-cols-2">
          <input type="hidden" name="field_id" value={field.id} />
          <FormFeedback state={state} />

          <div>
            <Label htmlFor={`e-name-${field.id}`}>{t("Field name")}</Label>
            <Input id={`e-name-${field.id}`} name="name" defaultValue={field.name} required />
          </div>
          <div>
            <Label htmlFor={`e-loc-${field.id}`}>{t("Location")}</Label>
            <Input
              id={`e-loc-${field.id}`}
              name="location_name"
              defaultValue={field.location_name}
              required
            />
          </div>
          <div>
            <Label htmlFor={`e-sub-${field.id}`}>{t("Sub city")}</Label>
            <SelectMenu
              id={`e-sub-${field.id}`}
              name="sub_city"
              value={subCity}
              onChange={setSubCity}
              options={SUB_CITIES.map((c) => ({ value: c, label: c }))}
            />
          </div>
          <AreaInput
            id={`e-area-${field.id}`}
            defaultArea={field.area}
            subCity={subCity}
            onSubCity={setSubCity}
            point={field.latitude != null && field.longitude != null ? { lat: field.latitude, lng: field.longitude } : null}
          />
          <div className="sm:col-span-2">
            <Label>{t("Type")}</Label>
            <TypePicker value={fieldType} onChange={setFieldType} />
          </div>
          <div>
            <Label htmlFor={`e-price-${field.id}`}>{t("Price/hr")}</Label>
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
              {t("Monthly fee per player")}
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
            <Label htmlFor={`e-desc-${field.id}`}>{t("Description")}</Label>
            <Textarea
              id={`e-desc-${field.id}`}
              name="description"
              defaultValue={field.description}
            />
          </div>
          <div className="flex gap-2 sm:col-span-2">
            <Button type="submit" size="sm" disabled={pending}>
              {pending && <Loader2 className="h-4 w-4 animate-spin" />}
              {t("Save")}
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={onDone}>
              {t("Cancel")}
            </Button>
          </div>
        </form>
      </div>
    </div>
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
