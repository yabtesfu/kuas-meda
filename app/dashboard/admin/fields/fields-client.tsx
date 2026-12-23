"use client";

import {
  useActionState,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useTransition,
  type CSSProperties,
} from "react";
import {
  Plus,
  MapPin,
  CalendarDays,
  CalendarRange,
  Check,
  Clock,
  Sun,
  UserRound,
  Users,
  ImageIcon,
  ShieldAlert,
  type LucideIcon,
  Banknote,
  ClipboardCheck,
  LandPlot,
  NotebookPen,
  UserCog,
  Loader2,
  Building2,
  CalendarCheck,
  CalendarClock,
  Camera,
  CheckCircle2,
  LayoutGrid,
  List,
  Pencil,
  RotateCcw,
  Search,
  Trash2,
  UserX,
  X,
} from "lucide-react";
import { DisplayTitle } from "@/components/display-title";
import { PickMenu } from "@/components/player/pick-menu";
import { MapLinkInput } from "@/components/map-link-input";
import { AreaInput, type AreaPick } from "@/components/places/area-input";
import { AREA_PREFIX, PLACES, fieldInPlace, fieldPlace, neighbourhoodsIn, placeAt, placeText } from "@/lib/locations";
import type { MapPoint } from "@/lib/map-link";
import { FieldPhotosInput, type PhotoItem } from "@/components/field-photos-input";
import { PhotoLightbox } from "@/components/admin/photo-lightbox";
import { FilterMenu } from "@/components/admin/filter-menu";
import { Input } from "@/components/ui/input";
import { StatusButton } from "@/components/ui/action-buttons";
import {
  ConfirmDialog,
  DialogBody,
  DialogCancel,
  DialogFoot,
  FormDialog,
  FormField,
  FormNotice,
  FormSection,
} from "@/components/ui/form-dialog";
import { AboutInput, PriceBoard, SizePicker } from "@/components/admin/field-offer-inputs";
import { SelectMenu } from "@/components/ui/select-menu";
import { useT } from "@/lib/i18n";
import { nearestSubCity } from "@/lib/map-link";
import { cn, fieldPhoto, fieldSizes, formatBirr, sizeRange } from "@/lib/utils";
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

// Status tones as hues for the radio list; they label states, never a second accent.
const STATUS_HUE: Record<(typeof FIELD_STATUS_OPTIONS)[number]["tone"], string> = {
  success: "16, 185, 129",
  navy: "14, 116, 196",
  muted: "100, 116, 139",
  danger: "220, 38, 38",
  warning: "217, 119, 6",
};

/** The quick views above the toolbar. */
type Tab = "all" | "available" | "bookable" | "unassigned" | "down";

function inTab(field: AdminFieldRow, tab: Tab) {
  if (tab === "available") return field.status === "available";
  if (tab === "bookable") return bookable(field);
  if (tab === "unassigned") return !field.operator_id;
  if (tab === "down") return bucket(field.status) === "down";
  return true;
}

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
  const [tab, setTab] = useState<Tab>("all");
  const [sort, setSort] = useState<"price-asc" | "price-desc" | "slots" | "name">("price-asc");
  const [view, setView] = useState<"grid" | "list">("grid");

  // Selection + staged edits. Operator and status changes sit in a draft per
  // field until Save commits them, so two edits become one deliberate action.
  const [selId, setSelId] = useState<string | null>(initialFieldId ?? fields[0]?.id ?? null);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [saved, setSaved] = useState(false);
  const [busy, startTransition] = useTransition();
  const [detailOpen, setDetailOpen] = useState(Boolean(initialFieldId));
  /** The side panel was closed with its X; picking a field opens it again. */
  const [panelShut, setPanelShut] = useState(false);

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
  const bookableCount = fields.filter(bookable).length;
  const openSlots = fields.reduce((sum, f) => sum + f.open_slots, 0);
  const totalSlots = fields.reduce((sum, f) => sum + f.total_slots, 0);

  // Every sub city with its neighbourhoods under it, so a filter can be as wide as Lemi Kura or as
  // narrow as Ayat; counts say how many fields each holds.
  const placeOptions = useMemo(
    () =>
      [...SUB_CITIES]
        .map((c) => ({ c, n: fields.filter((f) => f.sub_city === c).length }))
        .sort((a, b) => b.n - a.n || a.c.localeCompare(b.c))
        .flatMap(({ c, n }) => [
          { value: c, label: c, count: n },
          ...neighbourhoodsIn(c)
            .map((a) => {
              const count = fields.filter((f) => fieldInPlace(f, `${AREA_PREFIX}${a.id}`)).length;
              return { value: `${AREA_PREFIX}${a.id}`, label: a.name, indent: true, count, searchOnly: count === 0 };
            })
            .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label)),
        ]),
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
        (subCities.length === 0 || subCities.some((v) => fieldInPlace(f, v))) &&
        (statuses.length === 0 || statuses.includes(bucket(f.status))) &&
        (types.length === 0 || fieldSizes(f).some((ty) => types.includes(ty))) &&
        inTab(f, tab) &&
        (!q ||
          f.name.toLowerCase().includes(q) ||
          f.location_name.toLowerCase().includes(q) ||
          placeText(f).toLowerCase().includes(q)),
    );
    return [...list].sort((a, b) =>
      sort === "price-asc"
        ? a.price_per_hour - b.price_per_hour
        : sort === "price-desc"
          ? b.price_per_hour - a.price_per_hour
          : sort === "slots"
            ? b.open_slots - a.open_slots
            : a.name.localeCompare(b.name),
    );
  }, [fields, subCities, statuses, types, tab, q, sort]);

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

  const activeFilters = subCities.length + statuses.length + types.length + (q ? 1 : 0);

  function resetFilters() {
    setSearch("");
    setSubCities([]);
    setStatuses([]);
    setTypes([]);
    setTab("all");
  }

  function openField(id: string) {
    setSelId(id);
    setDetailOpen(true);
    setPanelShut(false);
    setSaved(false);
  }

  function closeDetails() {
    setDetailOpen(false);
    setPanelShut(true);
  }

  const tabs: { key: Tab; label: string }[] = [
    { key: "all", label: t("All fields") },
    { key: "available", label: t("Available") },
    { key: "bookable", label: t("Bookable now") },
    { key: "unassigned", label: t("Unassigned") },
    { key: "down", label: t("Down") },
  ];

  const detailPanel = sel && (
    <>
      <div className="af-panel__head">
        <p>{t("Field details")}</p>
        <button type="button" className="af-icon" aria-label={t("Close details")} onClick={closeDetails}>
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="af-panel__body ax-scroll">
        <button
          type="button"
          onClick={() => sel.images.length > 0 && setShot(0)}
          aria-label={t("Open photos")}
          className="af-panel__hero"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={fieldPhoto(sel)} alt={sel.name} />
          {sel.images.length > 1 && (
            <span className="af-photo-count">
              <Camera className="h-3 w-3" />
              {sel.images.length}
            </span>
          )}
        </button>
        {sel.images.length > 1 && (
          <div className="af-panel__thumbs">
            {sel.images.map((url, i) => (
              <button key={url} type="button" onClick={() => setShot(i)} aria-label={t("Photo") + " " + String(i + 1)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt="" />
              </button>
            ))}
          </div>
        )}

        <div className="af-panel__tags">
          <span className={`af-state af-state--${bucket(sel.status)}`}>{t(fieldStatusMeta(sel.status).label)}</span>
          <span className="af-tag">{sizeRange(sel)}</span>
          {!sel.operator_id && <span className="af-tag af-tag--warn">{t("Unassigned")}</span>}
        </div>
        <h2 className="af-panel__name">{sel.name}</h2>
        <p className="af-loc">
          <MapPin className="h-3.5 w-3.5 shrink-0" />
          {fieldPlace(sel)}, {sel.location_name}
        </p>

        <section className="af-sheet" aria-labelledby="af-prices-h">
          <h3 id="af-prices-h" className="af-sheet__title">{t("Prices")}</h3>
          {PRICE_LABELS.some(([key]) => Number(sel[key] ?? 0) > 0) ? (
            <ul className="af-pricelist">
              {PRICE_LABELS.filter(([key]) => Number(sel[key] ?? 0) > 0).map(([key, label, Icon, hue]) => (
                <li key={key} style={{ "--row-hue": hue } as CSSProperties}>
                  <span className="af-pricelist__icon" aria-hidden>
                    <Icon />
                  </span>
                  <span className="af-pricelist__label">{t(label)}</span>
                  <b>{formatBirr(Number(sel[key]))}</b>
                </li>
              ))}
            </ul>
          ) : (
            <p className="af-sheet__empty">{t("No price yet. Edit details to pick how this field charges.")}</p>
          )}
        </section>

        <div className={cn("af-bookable", bookable(sel) && "is-on")}>
          <CalendarCheck className="h-4 w-4 shrink-0" aria-hidden />
          <span>{t(bookingLine(sel))}</span>
          <b className="af-bookable__count">{t(`${sel.open_slots} of ${sel.total_slots} open`)}</b>
        </div>

        <section className="af-sheet" aria-labelledby="af-manage-h">
          <h3 id="af-manage-h" className="af-sheet__title">{t("Management")}</h3>
          <div className="af-panel__control">
            <p className="af-panel__label">{t("Operator")}</p>
            <PickMenu
              label={t("Operator")}
              title={t("Who runs this field?")}
              className="af-pick"
              disabled={busy}
              value={operatorDraft}
              onChange={(v) => setDraft(sel.id, { operator: v })}
              options={[
                { value: "", label: t("No operator"), hint: t("The field waits in Unassigned"), icon: UserX, hue: "245, 158, 11" },
                ...operators.map((o) => ({
                  value: o.id,
                  label: o.full_name,
                  hint: o.operator_sub_city ?? undefined,
                  icon: UserRound,
                  hue: "22, 163, 74",
                })),
              ]}
            />
          </div>
          <StatusRadios value={statusDraft} disabled={busy} onChange={(v) => setDraft(sel.id, { status: v })} />
        </section>
      </div>

      <div className="af-panel__foot">
        <button type="button" className="pk-btn pk-btn--primary w-full" disabled={!dirty || busy} onClick={save}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          {saved ? t("Saved") : t("Save changes")}
        </button>
        <div className="af-panel__row">
          <button type="button" className="pk-btn pk-btn--secondary" onClick={() => setEditing(true)}>
            <Pencil className="h-4 w-4" />
            {t("Edit details")}
          </button>
          <button
            type="button"
            className="pk-btn af-danger"
            onClick={() => {
              setDeleteError(null);
              setConfirmingDelete(true);
            }}
          >
            <Trash2 className="h-4 w-4" />
            {t("Delete")}
          </button>
        </div>
      </div>
    </>
  );

  const showPanel = Boolean(sel) && !panelShut;

  return (
    <div className="af py-4">
      <div className="ax-head">
        <div className="min-w-0">
          <DisplayTitle as="h1" text={t("Fields")} className="ax-title" />
          <p className="ax-lead">{t("Manage football fields, availability and operator assignments.")}</p>
        </div>
        <button type="button" className="pk-btn pk-btn--primary" onClick={() => setShowCreate(true)}>
          <Plus className="h-4 w-4" /> {t("Register field")}
        </button>
      </div>

      {notice && (
        <div className="mt-5 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <dl className="af-stats">
        <div>
          <Building2 className="af-stats__icon" />
          <dt>{t("Total fields")}</dt>
          <dd>{fields.length}</dd>
        </div>
        <div>
          <CheckCircle2 className="af-stats__icon" />
          <dt>{t("Available")}</dt>
          <dd className="text-[var(--pk-pitch-ink)]">{available}</dd>
          <dd className="af-stats__sub">{t(`${bookableCount} bookable now`)}</dd>
        </div>
        <div>
          <UserX className="af-stats__icon" />
          <dt>{t("Unassigned")}</dt>
          <dd className={unassigned > 0 ? "text-[var(--pk-warn-ink)]" : undefined}>{unassigned}</dd>
        </div>
        <div>
          <CalendarClock className="af-stats__icon" />
          <dt>{t("Open slots")}</dt>
          <dd>{openSlots}</dd>
          <dd className="af-stats__sub">{t(`of ${totalSlots} upcoming`)}</dd>
        </div>
      </dl>

      <nav className="af-tabs" aria-label={t("Quick views")}>
        {tabs.map((x) => (
          <button key={x.key} type="button" aria-pressed={tab === x.key} className="af-tab" onClick={() => setTab(x.key)}>
            {x.label}
            <span>{fields.filter((f) => inTab(f, x.key)).length}</span>
          </button>
        ))}
      </nav>

      <div className="af-toolbar">
        <label className="af-search">
          <Search className="h-4 w-4 shrink-0" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("Search by field or location")}
            aria-label={t("Search fields")}
          />
        </label>
        <FilterMenu
          label={t("Location")}
          options={placeOptions}
          values={subCities}
          onChange={setSubCities}
        />
        <FilterMenu
          label={t("Status")}
          options={statusBuckets.map((s) => ({ value: s.key, label: s.label, count: fields.filter((f) => bucket(f.status) === s.key).length }))}
          values={statuses}
          onChange={(v) => setStatuses(v as StatusBucket[])}
        />
        <FilterMenu
          label={t("Field type")}
          options={FIELD_TYPES.map((ty) => ({ value: ty, label: ty, count: fields.filter((f) => fieldSizes(f).includes(ty)).length }))}
          values={types}
          onChange={(v) => setTypes(v as FieldType[])}
        />
        <div className="af-sort">
          <SelectMenu
            aria-label={t("Sort fields")}
            value={sort}
            onChange={(v) => setSort(v as typeof sort)}
            options={[
              { value: "price-asc", label: t("Price: low to high") },
              { value: "price-desc", label: t("Price: high to low") },
              { value: "slots", label: t("Most open slots") },
              { value: "name", label: t("Name") },
            ]}
          />
        </div>
        {(activeFilters > 0 || tab !== "all") && (
          <button type="button" className="af-reset" onClick={resetFilters}>
            <RotateCcw className="h-3.5 w-3.5" />
            {t("Reset")}
          </button>
        )}
        <div className="af-view" role="group" aria-label={t("Layout")}>
          <button type="button" aria-pressed={view === "grid"} aria-label={t("Grid view")} title={t("Grid view")} onClick={() => setView("grid")}>
            <LayoutGrid className="h-4 w-4" />
          </button>
          <button type="button" aria-pressed={view === "list"} aria-label={t("List view")} title={t("List view")} onClick={() => setView("list")}>
            <List className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="af-results">
        <span>{t(`Showing ${filtered.length} of ${fields.length} fields`)}</span>
        <span>{t("Prices in birr")}</span>
      </div>

      <div className={cn("af-work", showPanel && "has-panel")}>
        <div className="min-w-0">
          {fields.length === 0 ? (
            <div className="af-empty">
              <p className="font-semibold">{t("No fields yet")}</p>
              <p className="mt-1 text-sm text-[var(--pk-muted)]">
                {t("Register the first pitch: operators can't create their own.")}
              </p>
              <button type="button" className="pk-btn pk-btn--primary mt-4" onClick={() => setShowCreate(true)}>
                <Plus className="h-4 w-4" /> {t("Register field")}
              </button>
            </div>
          ) : filtered.length === 0 ? (
            <div className="af-empty">
              <p className="font-semibold">{t("No fields match these filters")}</p>
              <p className="mt-1 text-sm text-[var(--pk-muted)]">{t("Clear a filter or search differently.")}</p>
              <button type="button" className="pk-btn pk-btn--secondary mt-4" onClick={resetFilters}>
                {t("Reset filters")}
              </button>
            </div>
          ) : (
            <div className={cn("af-grid", view === "list" && "af-grid--list")}>
              {filtered.map((f) => (
                <FieldCard key={f.id} field={f} selected={showPanel && f.id === sel?.id} onSelect={() => openField(f.id)} />
              ))}
            </div>
          )}
        </div>

        {showPanel && (
          <aside className="af-panel af-panel--side" aria-label={t("Field details")}>
            {detailPanel}
          </aside>
        )}
      </div>

      {/* Below 1280px the same panel slides in from the right. */}
      {sel && detailOpen && (
        <div className="admin-overlay af-drawer" onClick={() => setDetailOpen(false)}>
          <aside
            role="dialog"
            aria-modal="true"
            aria-label={sel.name}
            className="af-panel af-panel--drawer"
            onClick={(e) => e.stopPropagation()}
          >
            {detailPanel}
          </aside>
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
        <EditFieldForm
          field={sel}
          onDone={() => setEditing(false)}
          onSaved={(message) => {
            setEditing(false);
            setNotice(message);
          }}
        />
      )}

      {confirmingDelete && sel && (
        <ConfirmDialog
          title={t("Delete this field?")}
          body={
            <div className="kd">
              <div className="kd-field">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={fieldPhoto(sel)} alt="" />
                <p>
                  <b>{sel.name}</b>
                  <small>{`${fieldPlace(sel)}, ${sizeRange(sel)}`}</small>
                </p>
              </div>
              <p className="kd-lead">{t("Goes away for good, and these go with it:")}</p>
              <ul className="kd-loses">
                <li>
                  <ImageIcon aria-hidden />
                  {sel.images.length ? t(`${sel.images.length} ${sel.images.length === 1 ? "photo" : "photos"}`) : t("No photos")}
                </li>
                <li>
                  <CalendarClock aria-hidden />
                  {sel.total_slots ? t(`${sel.total_slots} upcoming ${sel.total_slots === 1 ? "slot" : "slots"}`) : t("No upcoming slots")}
                </li>
                <li>
                  <Users aria-hidden />
                  {t("Its groups and their bookings")}
                </li>
              </ul>
              <p className="kd-warn">
                <ShieldAlert aria-hidden />
                {t("This cannot be undone.")}
              </p>
            </div>
          }
          confirmLabel={t("Hold to delete")}
          busyLabel={t("Deleting")}
          art={<TrashMark />}
          hold
          busy={deleting}
          error={deleteError}
          onConfirm={deleteField}
          onCancel={() => setConfirmingDelete(false)}
        />
      )}
    </div>
  );
}

// --- One field card --------------------------------------------------------

// Lucide's trash can with its lid drawn apart, so the lid can open while the admin holds and lift while it deletes.
function TrashMark() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="kd-trash" aria-hidden>
      <g className="kd-trash__lid">
        <path d="M3 6h18" />
        <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
      </g>
      <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
      <line x1="10" x2="10" y1="11" y2="17" />
      <line x1="14" x2="14" y1="11" y2="17" />
    </svg>
  );
}

// The detail panel renders twice (side panel and drawer), so each copy needs its own radio group name.
function StatusRadios({ value, disabled, onChange }: { value: FieldStatus; disabled: boolean; onChange: (v: FieldStatus) => void }) {
  const t = useT();
  const name = useId();
  return (
    <fieldset className="af-status" disabled={disabled}>
      <legend className="af-panel__label">{t("Status")}</legend>
      {FIELD_STATUS_OPTIONS.map((o) => (
        <label key={o.value} className="af-status__opt" style={{ "--row-hue": STATUS_HUE[o.tone] } as CSSProperties}>
          <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} />
          <span className="af-status__face">
            <span className="af-status__dot" aria-hidden />
            <span className="af-status__text">
              <b>{t(o.label)}</b>
              <small>{t(o.description)}</small>
            </span>
            <span className="af-status__mark" aria-hidden>
              <Check />
            </span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}

/** Players can book it right now: open for play and at least one free slot. */
function bookable(field: AdminFieldRow) {
  return field.status === "available" && field.open_slots > 0;
}

function bookingLine(field: AdminFieldRow) {
  if (field.status !== "available") return "Closed to bookings while its status is not Available.";
  if (field.total_slots === 0) return "Available, but no slots are set up, so players cannot book it yet.";
  if (field.open_slots === 0) return "Available, but every upcoming slot is taken.";
  return `Players can book ${field.open_slots} open ${field.open_slots === 1 ? "slot" : "slots"}.`;
}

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
  const slots =
    field.total_slots === 0
      ? t("No slots set up")
      : t(`${field.open_slots} of ${field.total_slots} slots open`);
  return (
    <button type="button" onClick={onSelect} aria-pressed={selected} className={cn("af-card", selected && "is-selected")}>
      <span className="af-card__photo">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={fieldPhoto(field)} alt="" loading="lazy" />
        <span className="af-card__type">{sizeRange(field)}</span>
        {field.images.length > 1 && (
          <span className="af-photo-count">
            <Camera className="h-3 w-3" />
            {field.images.length}
          </span>
        )}
      </span>
      <span className="af-card__body">
        <span className="af-card__id">
          <span className="af-card__name">{field.name}</span>
          <span className="af-loc">
            <MapPin className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{fieldPlace(field)}, {field.location_name}</span>
          </span>
        </span>
        <span className="af-card__price">
          {formatBirr(field.price_per_hour)}
          <small>{t("per hour")}</small>
        </span>
        <span className={cn("af-card__slots", bookable(field) && "is-on")}>
          <CalendarCheck className="h-3.5 w-3.5 shrink-0" />
          {slots}
        </span>
        <span className="af-card__meta">
          <span className={`af-state af-state--${bucket(field.status)}`}>{t(fieldStatusMeta(field.status).label)}</span>
          {field.operator_id ? (
            <span className="af-card__op">{field.operator?.full_name}</span>
          ) : (
            <span className="af-tag af-tag--warn">{t("Unassigned")}</span>
          )}
        </span>
      </span>
    </button>
  );
}

// --- Forms -----------------------------------------------------------------

/** Each sub city names its best known neighbourhoods (those with the most places inside). */
const SUB_CITY_OPTIONS = SUB_CITIES.map((c) => ({
  value: c,
  label: c,
  hint: neighbourhoodsIn(c)
    .map((a) => ({ name: a.name, kids: PLACES.areas.filter((x) => x.parent === a.id).length }))
    .filter((a) => a.name !== c)
    .sort((a, b) => b.kids - a.kids)
    .slice(0, 4)
    .map((a) => a.name)
    .join(", "),
}));

/** The largest ticked size, which cards show. */
const mainOf = (sizes: FieldType[]) => FIELD_TYPES.filter((ty) => sizes.includes(ty)).pop();

const PRICE_LABELS: [keyof AdminFieldRow & string, string, LucideIcon, string][] = [
  ["price_per_hour", "Per hour", Clock, "22, 163, 74"],
  ["price_per_player", "Per player", UserRound, "14, 165, 233"],
  ["price_per_day", "Per day", Sun, "217, 119, 6"],
  ["price_per_month", "Per month", CalendarDays, "13, 148, 136"],
  ["price_per_year", "Per year", CalendarRange, "225, 29, 72"],
  ["monthly_fee_per_player", "Monthly dues", Users, "37, 99, 235"],
];

/** Required text must hold more than spaces. */
const NOT_BLANK = ".*\\S.*";

/** Checks the named inputs inside `scope`; returns one message per invalid field. */
function invalidFields(scope: Element | null, required: string) {
  const found: Record<string, string> = {};
  scope?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input[name], textarea[name]").forEach((el) => {
    if (el.type === "hidden" || el.checkValidity()) return;
    found[el.name] = el.validity.valueMissing || el.validity.patternMismatch ? required : el.validationMessage;
  });
  return found;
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

const isFile = (p: PhotoItem): p is File => typeof p !== "string";

/**
 * Sends new photos straight from the browser to Storage and returns their
 * paths; only those short paths pass through the app. A batch that fails
 * part way is removed again before the error is thrown.
 */
async function uploadFieldPhotos(photos: File[], onProgress: (done: number) => void): Promise<string[]> {
  if (!photos.length) return [];
  const files = await Promise.all(photos.map(shrinkPhoto));
  const prepared = await prepareFieldPhotoUploads(files.map(({ name, size, type }) => ({ name, size, type })));
  if (!prepared.ok) throw new Error(prepared.error);

  const supabase = createBrowserSupabaseClient();
  if (!supabase) throw new Error("Supabase is not configured for photo uploads.");

  const paths: string[] = [];
  try {
    for (let i = 0; i < prepared.uploads.length; i++) {
      const upload = prepared.uploads[i];
      // Every upload gets a fresh folder, so a path never changes content.
      const { error } = await supabase.storage
        .from("field-photos")
        .uploadToSignedUrl(upload.path, upload.token, files[i], {
          contentType: files[i].type || "image/jpeg",
          cacheControl: "31536000",
        });
      if (error) throw new Error(`Photo upload failed: ${error.message}`);
      paths.push(upload.path);
      onProgress(i + 1);
    }
  } catch (error) {
    if (paths.length) await discardFieldPhotoUploads(paths).catch(() => undefined);
    throw error;
  }
  return paths;
}

// A pasted pin sets the sub city by its boundary, the neighbourhood and the landmark from the
// closest named place in it. A landmark typed by hand in this form is never overwritten.
function usePinPlace(initialSubCity: string, initialLandmark = "") {
  const [subCity, setSubCity] = useState(initialSubCity);
  const [pin, setPin] = useState<MapPoint | null>(null);
  const [landmark, setLandmark] = useState(initialLandmark);
  const [pick, setPick] = useState<AreaPick | null>(null);
  const typed = useRef(false);
  const seq = useRef(0);

  const onPoint = (p: MapPoint) => {
    setPin(p);
    const n = ++seq.current;
    placeAt(p)
      .then((r) => {
        if (n !== seq.current) return;
        setSubCity((s) => r.subCity?.name ?? nearestSubCity(p) ?? s);
        if (r.hood) setPick({ area: r.hood, seq: n });
        if (r.place && !typed.current) setLandmark(r.place.name);
      })
      .catch(() => setSubCity((s) => nearestSubCity(p) ?? s));
  };
  const onLandmark = (value: string) => {
    typed.current = true;
    setLandmark(value);
  };
  return { subCity, setSubCity, pin, onPoint, landmark, onLandmark, pick };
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
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [sizes, setSizes] = useState<FieldType[]>(["5v5"]);
  const { subCity, setSubCity, pin, onPoint, landmark, onLandmark, pick } = usePinPlace("Bole");
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [review, setReview] = useState<Record<string, string>>({});
  const formRef = useRef<HTMLFormElement>(null);
  const busy = submitting || uploading;
  const steps = [t("Pitch and place"), t("Prices and operator"), t("Photos and details")];

  // Each step is checked before the next one opens; the first problem gets the focus.
  function checkStep(at: number) {
    const found = invalidFields(formRef.current?.querySelector(`[data-step="${at}"]`) ?? null, t("This is required."));
    if (at === 0 && !sizes.length) found.field_sizes = t("Pick at least one pitch size.");
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
    return !first;
  }

  function next() {
    if (!checkStep(step)) return;
    if (step === 1 && formRef.current) {
      const data = new FormData(formRef.current);
      const operator = operators.find((o) => o.id === data.get("operator_id"));
      const main = mainOf(sizes);
      setReview({
        name: String(data.get("name") ?? "").trim(),
        type: main ? sizeRange({ field_type: main, field_sizes: sizes }) : "",
        place: [String(data.get("location_name") ?? "").trim(), String(data.get("sub_city") ?? "")].filter(Boolean).join(", "),
        pin: data.get("latitude") ? t("Pinned on the map") : t("No map pin"),
        prices:
          PRICE_LABELS.filter(([key]) => Number(data.get(key) || 0) > 0)
            .map(([key, label]) => `${t(label)} ${formatBirr(Number(data.get(key)))}`)
            .join(", ") || t("No price yet"),
        operator: operator?.full_name ?? t("Assign later"),
      });
    }
    setStep((n) => n + 1);
  }

  async function submit(formData: FormData) {
    setSubmitError(null);
    setState(INITIAL);
    setUploading(photos.length > 0);
    setSubmitting(photos.length === 0);
    setUploadProgress(0);

    try {
      const paths = await uploadFieldPhotos(photos.filter(isFile), setUploadProgress);
      if (paths.length) formData.set("photo_paths", JSON.stringify(paths));

      // From here the server action owns cleanup, so photos are never deleted
      // from a field that may already have been created.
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
    <FormDialog
      title={t("Register a field")}
      description={t("Only an admin registers fields. The operator can be assigned now or later.")}
      icon={MapPin}
      size="lg"
      steps={steps}
      step={step}
      dirty={photos.length > 0 || pin !== null}
      busy={busy}
      onClose={onDone}
    >
      <form
        ref={formRef}
        action={submit}
        noValidate
        onSubmit={(e) => {
          // Enter in a field moves on a step instead of registering early.
          if (step < steps.length - 1) {
            e.preventDefault();
            next();
          }
        }}
        onChange={(e) => {
          const name = (e.target as unknown as HTMLInputElement).name;
          if (errors[name]) setErrors(({ [name]: _gone, ...rest }) => rest);
        }}
      >
        <DialogBody>
          <FormNotice error={submitError ?? state.error} />

          <div data-step="0" hidden={step !== 0}>
            <FormSection icon={LandPlot} title={t("The pitch")} description={t("Its name on every card, and every size it can be marked out for.")}>
              <FormField label={t("Field name")} htmlFor="f-name" error={errors.name} wide>
                <Input id="f-name" name="name" required pattern={NOT_BLANK} placeholder={t("Bole Arena")} aria-invalid={!!errors.name} />
              </FormField>
              <SizePicker value={sizes} onChange={(next) => { setSizes(next); setErrors(({ field_sizes: _gone, ...rest }) => rest); }} error={errors.field_sizes} />
            </FormSection>
            <FormSection icon={MapPin} title={t("Location")} description={t("Paste a map link and the sub city, neighbourhood and landmark fill themselves in.")}>
              <MapLinkInput onPoint={onPoint} />
              <FormField label={t("Landmark")} htmlFor="f-loc" error={errors.location_name} help={t("Where players say it is, like behind Edna Mall.")}>
                <Input
                  id="f-loc"
                  name="location_name"
                  value={landmark}
                  onChange={(e) => onLandmark(e.target.value)}
                  required
                  pattern={NOT_BLANK}
                  aria-invalid={!!errors.location_name}
                />
              </FormField>
              <FormField label={t("Sub city")} htmlFor="f-sub">
                <SelectMenu id="f-sub" name="sub_city" value={subCity} onChange={setSubCity} options={SUB_CITY_OPTIONS} hintInTrigger={false} menuMinWidth={300} />
              </FormField>
              <AreaInput id="f-area" subCity={subCity} onSubCity={setSubCity} point={pin} pick={pick} />
            </FormSection>
          </div>

          <div data-step="1" hidden={step !== 1}>
            <FormSection icon={Banknote} title={t("Prices")} description={t("Pick how this field charges, then set each price.")}>
              <PriceBoard idPrefix="f" initial={{ price_per_hour: 1200 }} mainSize={mainOf(sizes)} errors={errors} />
            </FormSection>
            <FormSection icon={UserCog} title={t("Operator")} description={t("The operator runs bookings and slots for this field.")}>
              <FormField label={t("Field operator")} htmlFor="f-op" help={t("Leave it for later and the field waits in Unassigned.")} wide>
                <SelectMenu
                  id="f-op"
                  name="operator_id"
                  defaultValue=""
                  options={[
                    { value: "", label: t("Assign later") },
                    ...operators.map((o) => ({ value: o.id, label: o.full_name, hint: o.operator_sub_city ?? undefined })),
                  ]}
                />
              </FormField>
            </FormSection>
          </div>

          <div data-step="2" hidden={step !== 2}>
            <FormSection icon={Camera} title={t("Photos")} description={t("Up to eight photos. The first one is the cover.")}>
              <FieldPhotosInput photos={photos} onChange={setPhotos} />
            </FormSection>
            <FormSection icon={NotebookPen} title={t("About the pitch")} description={t("Tap what the field has, then add anything players should know.")}>
              <AboutInput id="f-desc" />
            </FormSection>
            <FormSection icon={ClipboardCheck} title={t("Review")}>
              <dl className="kf-review kf-wide">
                <div><dt>{t("Field")}</dt><dd>{review.name}</dd></div>
                <div><dt>{t("Pitch sizes")}</dt><dd>{review.type}</dd></div>
                <div><dt>{t("Location")}</dt><dd>{review.place}</dd></div>
                <div><dt>{t("Map")}</dt><dd>{review.pin}</dd></div>
                <div><dt>{t("Prices")}</dt><dd>{review.prices}</dd></div>
                <div><dt>{t("Operator")}</dt><dd>{review.operator}</dd></div>
                <div><dt>{t("Photos")}</dt><dd>{photos.length ? t(`${photos.length} selected`) : t("None yet")}</dd></div>
              </dl>
            </FormSection>
          </div>
        </DialogBody>
        <DialogFoot start={<DialogCancel />}>
          {step > 0 && (
            <button type="button" className="pk-btn pk-btn--secondary" disabled={busy} onClick={() => setStep((n) => n - 1)}>
              {t("Back")}
            </button>
          )}
          {step < steps.length - 1 ? (
            <button key="next" type="button" className="pk-btn pk-btn--primary" onClick={next}>
              {t("Continue")}
            </button>
          ) : (
            <button key="register" type="submit" className="pk-btn pk-btn--primary" disabled={busy}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
              {uploading
                ? t(`Uploading photos ${uploadProgress}/${photos.length}`)
                : submitting
                  ? t("Registering field")
                  : t("Register field")}
            </button>
          )}
        </DialogFoot>
      </form>
    </FormDialog>
  );
}

function EditFieldForm({
  field,
  onDone,
  onSaved,
}: {
  field: AdminFieldRow;
  onDone: () => void;
  /** A saved edit closes the dialog and hands its message to the page. */
  onSaved: (message: string) => void;
}) {
  const t = useT();
  const [photos, setPhotos] = useState<PhotoItem[]>(field.images);
  const { subCity, setSubCity, pin, onPoint, landmark, onLandmark, pick } = usePinPlace(field.sub_city, field.location_name);
  const [progress, setProgress] = useState<{ done: number; of: number } | null>(null);
  const [sizes, setSizes] = useState<FieldType[]>(() => fieldSizes(field));
  const sizesChanged = sizes.join() !== fieldSizes(field).join();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const formRef = useRef<HTMLFormElement>(null);
  const photosRef = useRef(photos);
  useEffect(() => {
    photosRef.current = photos;
  });
  const id = field.id;
  const saved = field.latitude != null && field.longitude != null ? { lat: field.latitude, lng: field.longitude } : null;

  // Once a save lands, the list restarts from the saved photos, so a new file is never sent twice.
  const savedKey = field.images.join("\n");
  const [seenKey, setSeenKey] = useState(savedKey);
  if (seenKey !== savedKey) {
    setSeenKey(savedKey);
    setPhotos(field.images);
  }
  const photosChanged = photos.length !== field.images.length || photos.some((p, i) => p !== field.images[i]);

  const [state, formAction, pending] = useActionState(async (prev: ActionState, formData: FormData): Promise<ActionState> => {
    const list = photosRef.current;
    const fresh = list.filter(isFile);
    try {
      setProgress(fresh.length ? { done: 0, of: fresh.length } : null);
      const paths = await uploadFieldPhotos(fresh, (done) => setProgress({ done, of: fresh.length }));
      formData.set("photo_paths", JSON.stringify(paths));
      formData.set("photo_order", JSON.stringify(list.map((p) => (isFile(p) ? `new:${fresh.indexOf(p)}` : p))));
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : t("The photos did not upload. Try again.") };
    } finally {
      setProgress(null);
    }
    return updateFieldAsAdmin(prev, formData);
  }, INITIAL);
  const savedRef = useRef(onSaved);
  useEffect(() => {
    savedRef.current = onSaved;
  });
  useEffect(() => {
    if (state.ok) savedRef.current(state.message ?? t("Field updated."));
  }, [state, t]);

  return (
    <FormDialog
      title={t("Edit field details")}
      description={t("Changes show on the field's page as soon as you save.")}
      icon={Pencil}
      size="lg"
      dirty={photosChanged || sizesChanged || pin !== null}
      busy={pending}
      onClose={onDone}
    >
      <form
        ref={formRef}
        action={formAction}
        noValidate
        onSubmit={(e) => {
          const found = invalidFields(formRef.current, t("This is required."));
          if (!sizes.length) found.field_sizes = t("Pick at least one pitch size.");
          setErrors(found);
          const first = Object.keys(found)[0];
          if (first) {
            e.preventDefault();
            formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
          }
        }}
      >
        <input type="hidden" name="field_id" value={id} />
        <DialogBody>
          <FormNotice error={state.error} message={state.ok ? state.message : null} />
          <div className="kf-context">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={fieldPhoto(field)} alt="" />
            <p>
              <b>{field.name}</b>
              <small>{[field.location_name, field.sub_city].filter(Boolean).join(", ")}</small>
            </p>
            <span className="kf-context__size">{sizeRange(field)}</span>
          </div>
          <FormSection icon={LandPlot} title={t("The pitch")} description={t("Its name on every card, and every size it can be marked out for.")}>
            <FormField label={t("Field name")} htmlFor={`e-name-${id}`} error={errors.name} wide>
              <Input id={`e-name-${id}`} name="name" defaultValue={field.name} required pattern={NOT_BLANK} aria-invalid={!!errors.name} />
            </FormField>
            <SizePicker value={sizes} onChange={(next) => { setSizes(next); setErrors(({ field_sizes: _gone, ...rest }) => rest); }} error={errors.field_sizes} />
          </FormSection>
          <FormSection icon={MapPin} title={t("Location")} description={t("Paste a map link to move the pin, and the sub city, neighbourhood and landmark fill themselves in.")}>
            <MapLinkInput id={`e-maplink-${id}`} current={saved} onPoint={onPoint} />
            <FormField label={t("Landmark")} htmlFor={`e-loc-${id}`} error={errors.location_name}>
              <Input
                id={`e-loc-${id}`}
                name="location_name"
                value={landmark}
                onChange={(e) => onLandmark(e.target.value)}
                required
                pattern={NOT_BLANK}
                aria-invalid={!!errors.location_name}
              />
            </FormField>
            <FormField label={t("Sub city")} htmlFor={`e-sub-${id}`}>
              <SelectMenu id={`e-sub-${id}`} name="sub_city" value={subCity} onChange={setSubCity} options={SUB_CITY_OPTIONS} hintInTrigger={false} menuMinWidth={300} />
            </FormField>
            <AreaInput
              id={`e-area-${id}`}
              defaultArea={field.area}
              subCity={subCity}
              onSubCity={setSubCity}
              point={pin ?? saved}
              pick={pick}
            />
          </FormSection>
          <FormSection icon={Camera} title={t("Photos")} description={t("Up to eight photos. The first one is the cover.")}>
            <FieldPhotosInput photos={photos} onChange={setPhotos} />
          </FormSection>
          <FormSection icon={Banknote} title={t("Prices")} description={t("Pick how this field charges, then set each price.")}>
            <PriceBoard idPrefix={`e-${id}`} initial={field} mainSize={mainOf(sizes)} errors={errors} />
          </FormSection>
          <FormSection icon={NotebookPen} title={t("About the pitch")} description={t("Tap what the field has, then add anything players should know.")}>
            <AboutInput id={`e-desc-${id}`} initial={field.description} />
          </FormSection>
        </DialogBody>
        <DialogFoot start={<DialogCancel />}>
          <StatusButton
            type="submit"
            pending={pending}
            saved={state.ok ? state : null}
            label={t("Save changes")}
            busyLabel={progress ? t(`Uploading photos ${progress.done}/${progress.of}`) : undefined}
          />
        </DialogFoot>
      </form>
    </FormDialog>
  );
}
