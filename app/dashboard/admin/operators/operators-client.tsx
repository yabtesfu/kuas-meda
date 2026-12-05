"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import {
  AlertCircle,
  ArrowUpRight,
  Building2,
  CalendarCheck,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Mail,
  MapPin,
  MoreHorizontal,
  Pause,
  Plus,
  Play,
  RefreshCw,
  Search,
  ShieldAlert,
  UserCheck,
  UserMinus,
  UserPlus,
  X,
  KeyRound,
} from "lucide-react";
import { DisplayTitle } from "@/components/display-title";
import { PhoneInput } from "@/components/phone-input";
import { Input } from "@/components/ui/input";
import { ConfirmDialog, DialogBody, DialogCancel, DialogFoot, FormDialog, FormField, FormNotice } from "@/components/ui/form-dialog";
import { SelectMenu } from "@/components/ui/select-menu";
import { Stars } from "@/components/admin/profile-media";
import { FilterMenu } from "@/components/admin/filter-menu";
import { useT } from "@/lib/i18n";
import { cn, formatShortDate, initials } from "@/lib/utils";
import { SUB_CITIES } from "@/types/database";
import type { FieldCoverage, OperatorRow } from "@/lib/data/admin";
import {
  createOperator,
  promoteToOperator,
  setOperatorStatus,
  demoteOperator,
  type OperatorAddedState,
} from "../actions";

const INITIAL: OperatorAddedState = { ok: false };

/** "Waiting for approval" is a status, not a place, but it filters like one. */
const PENDING_KEY = "__pending__";

/** A player who could be promoted, with where the note about it would go. */
type Promotable = { id: string; name: string; email: string | null };

export default function OperatorsClient({
  operators,
  promotable,
  coverage,
  adminApiReady,
  initialCreate = false,
}: {
  operators: OperatorRow[];
  promotable: Promotable[];
  coverage: FieldCoverage;
  adminApiReady: boolean;
  /** From ?new=1: open the create form on arrival. */
  initialCreate?: boolean;
}) {
  const t = useT();
  const [showCreate, setShowCreate] = useState(initialCreate);
  const [query, setQuery] = useState("");
  const [areas, setAreas] = useState<string[]>([]);

  // Only sub cities that actually have an operator get a filter option:
  // an empty one teaches the admin nothing.
  const subCities = useMemo(() => {
    const seen = new Map<string, number>();
    for (const o of operators) {
      const key = o.profile.operator_sub_city;
      if (!key) continue;
      seen.set(key, (seen.get(key) ?? 0) + 1);
    }
    return [...seen.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [operators]);

  const q = query.trim().toLowerCase();
  const shown = operators.filter(
    (o) =>
      (areas.length === 0 || areas.includes(o.profile.operator_sub_city ?? "")) &&
      (!q ||
        o.profile.full_name.toLowerCase().includes(q) ||
        (o.profile.operator_sub_city ?? "").toLowerCase().includes(q) ||
        (o.profile.phone_number ?? "").includes(q) ||
        o.fields.some((f) => f.name.toLowerCase().includes(q))),
  );
  const lanes = [
    { key: "pending", title: t("Waiting for approval"), rows: shown.filter((o) => o.profile.operator_status === "pending") },
    { key: "approved", title: t("Active"), rows: shown.filter((o) => o.profile.operator_status === "approved") },
    {
      key: "paused",
      title: t("Suspended or rejected"),
      rows: shown.filter((o) => o.profile.operator_status === "suspended" || o.profile.operator_status === "rejected"),
    },
  ].filter((lane) => lane.rows.length > 0);

  return (
    <div className="op py-6">
      <div className="ax-head">
        <div className="min-w-0">
          <DisplayTitle as="h1" text={t("Field operators")} className="ax-title" />
          <p className="ax-lead max-w-[52ch]">
            {t("Operators never sign up: you create their login here, approve them, then assign their fields.")}
          </p>
        </div>
      </div>

      <div className="op-layout">
        <div className="min-w-0">
          <div className="op-toolbar">
            <label className="af-search op-search">
              <Search className="h-4 w-4 shrink-0" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("Search operators, fields or phone")}
                aria-label={t("Search operators")}
              />
            </label>
            {subCities.length > 0 && (
              <FilterMenu
                label={t("Sub city")}
                options={subCities.map(([city, n]) => ({ value: city, label: city, count: n }))}
                values={areas}
                onChange={setAreas}
              />
            )}
            <button type="button" onClick={() => setShowCreate(true)} className="pk-btn uo-dark op-add">
              <Plus className="h-4 w-4" /> {t("Create operator")}
            </button>
          </div>

          {lanes.length > 0 ? (
            lanes.map((lane) => (
              <section key={lane.key} className="op-lane" aria-label={lane.title}>
                <h2 className="op-lane__title">
                  {lane.title}
                  <span>{lane.rows.length}</span>
                </h2>
                <div className="op-grid">
                  {lane.rows.map((row) => (
                    <OperatorCard key={row.profile.id} row={row} />
                  ))}
                </div>
              </section>
            ))
          ) : (
            <div className="af-empty mt-6">
              <p className="font-semibold">
                {operators.length === 0 ? t("No field operators yet") : t("No operators match")}
              </p>
              <p className="mt-1 text-sm text-[var(--pk-muted)]">
                {operators.length === 0
                  ? t("Create the first operator login, then assign a field to them.")
                  : t("Clear the search or the sub city filter.")}
              </p>
            </div>
          )}
        </div>

        <aside className="op-side">
          <CoverageDonut coverage={coverage} />
          <SlotBars operators={operators} />
        </aside>
      </div>

      {showCreate && (
        <AddOperatorDialog
          adminApiReady={adminApiReady}
          promotable={promotable}
          onClose={() => setShowCreate(false)}
        />
      )}
    </div>
  );
}

// --- Charts ----------------------------------------------------------------

/** Registered fields split into those with an operator and those without. */
function CoverageDonut({ coverage }: { coverage: FieldCoverage }) {
  const t = useT();
  const total = coverage.operated + coverage.unassigned;
  const share = total > 0 ? coverage.operated / total : 0;
  // Two arcs on one ring. With both present each is trimmed at its ends so
  // the round caps leave a gap instead of overlapping.
  const r = 70;
  const c = 2 * Math.PI * r;
  const trim = coverage.operated > 0 && coverage.unassigned > 0 ? 17 : 0;
  const opLen = Math.max(0.1, share * c - trim * 2);
  const unLen = Math.max(0.1, (1 - share) * c - trim * 2);
  return (
    <section className="op-donut" aria-labelledby="op-donut-title">
      <div className="op-card__head">
        <h2 id="op-donut-title">{t("Field coverage")}</h2>
        <span>{t(`${Math.round(share * 100)}% operated`)}</span>
      </div>
      <div className="op-donut__ring">
        <svg viewBox="0 0 180 180" aria-hidden>
          <circle cx="90" cy="90" r={r} className="op-donut__track" />
          {coverage.operated > 0 && (
            <circle cx="90" cy="90" r={r} className="op-donut__arc op-donut__arc--on" strokeDasharray={`${opLen} ${c}`} strokeDashoffset={-trim} transform="rotate(-90 90 90)" />
          )}
          {coverage.unassigned > 0 && (
            <circle
              cx="90"
              cy="90"
              r={r}
              className="op-donut__arc op-donut__arc--off"
              strokeDasharray={`${unLen} ${c}`}
              strokeDashoffset={-(share * c + trim)}
              transform="rotate(-90 90 90)"
            />
          )}
        </svg>
        <p>
          <b>{total}</b>
          <span>{t("Fields")}</span>
        </p>
      </div>
      <ul className="op-legend">
        <li>
          <i className="op-legend__on" aria-hidden />
          {t("With an operator")}
          <b>{coverage.operated}</b>
        </li>
        <li>
          <i className="op-legend__off" aria-hidden />
          {t("Unassigned")}
          <b>{coverage.unassigned}</b>
        </li>
      </ul>
      {coverage.unassigned > 0 && (
        <Link href="/dashboard/admin/fields" className="op-donut__link">
          {t("Assign operators")} <ArrowUpRight className="h-4 w-4" />
        </Link>
      )}
    </section>
  );
}

/** Upcoming slots each operator has published, the busiest one called out. */
function SlotBars({ operators }: { operators: OperatorRow[] }) {
  const t = useT();
  const rows = operators
    .filter((o) => o.profile.operator_status === "approved")
    .map((o) => ({ id: o.profile.id, name: o.profile.full_name.split(/\s+/)[0], total: o.totalSlots, open: o.openSlots }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 7);
  const sum = operators.reduce((s, o) => s + o.totalSlots, 0);
  const max = Math.max(1, ...rows.map((r) => r.total));
  const top = rows[0];
  return (
    <section className="op-bars" aria-labelledby="op-bars-title">
      <div className="op-card__head">
        <div>
          <p className="op-bars__n">{sum}</p>
          <h2 id="op-bars-title">{t("Upcoming slots published")}</h2>
        </div>
        <CalendarDays className="h-5 w-5 text-[var(--pk-faint)]" />
      </div>
      {rows.length === 0 ? (
        <p className="op-bars__empty">{t("No approved operators yet.")}</p>
      ) : (
        <ul className="op-bars__plot">
          {rows.map((r) => {
            const lead = top && top.total > 0 && r.id === top.id;
            const height = Math.max(4, (r.total / max) * 100);
            return (
              <li key={r.id} className={cn(lead && "is-lead")}>
                <span className="op-bars__track">
                  {lead && (
                    <span className="op-bars__tip" style={{ bottom: `calc(${height}% + 8px)` }}>
                      <small>{t(`${r.total - r.open} booked`)}</small>
                      {r.total}
                    </span>
                  )}
                  <span className="op-bars__bar" style={{ height: `${height}%` }}>
                    <span className="sr-only">{t(`${r.name}: ${r.total} slots, ${r.open} open`)}</span>
                  </span>
                </span>
                <span className="op-bars__label">{r.name}</span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function OperatorCard({ row }: { row: OperatorRow }) {
  const t = useT();
  const [busy, startTransition] = useTransition();
  const [showActions, setShowActions] = useState(false);
  const [demoting, setDemoting] = useState(false);
  const { profile, fields, avgScore, reviewCount, openReports, openSlots, totalSlots } = row;

  // "if the field operator gets a bad review every single time, the admin will
  // take charge and investigate", surface that instead of burying it.
  const needsReview = reviewCount >= 3 && avgScore > 0 && avgScore < 3;
  const runs =
    fields.length === 0
      ? t("No field assigned yet.")
      : fields.length === 1
        ? t(`Runs ${fields[0].name}.`)
        : t(`Runs ${fields.length} fields: ${fields.map((f) => f.name).join(", ")}.`);

  return (
    <article className={cn("op-card", needsReview && "is-flagged")}>
      <div className="op-card__top">
        <span className="op-tag">
          <MapPin className="h-3.5 w-3.5" />
          {profile.operator_sub_city ?? t("No sub city")}
        </span>
        <span className="op-date">
          <CalendarDays className="h-4 w-4" />
          {formatShortDate(profile.created_at)}
        </span>
      </div>
      <Link href={`/dashboard/admin/operators/${profile.id}`} className="op-card__name">
        {profile.full_name}
      </Link>
      <p className="op-card__runs">{runs}</p>
      <p className="op-card__rep">
        <Stars score={avgScore} />
        {reviewCount > 0
          ? t(`${avgScore.toFixed(1)} from ${reviewCount} review${reviewCount > 1 ? "s" : ""}`)
          : t("No reviews yet")}
      </p>

      {needsReview && (
        <p className="op-card__flag">
          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {t("Consistently rated below 3. Worth investigating.")}
        </p>
      )}

      <div className="op-card__foot">
        <span className="op-face" aria-hidden>
          {profile.avatar_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={profile.avatar_url} alt="" />
          ) : (
            initials(profile.full_name)
          )}
        </span>
        <span className="op-counts">
          <span title={t("Fields")}>
            <Building2 className="h-4 w-4" />
            {fields.length}
          </span>
          <span title={t("Open slots")}>
            <CalendarCheck className="h-4 w-4" />
            {totalSlots > 0 ? `${openSlots}/${totalSlots}` : 0}
          </span>
          <span title={t("Open disputes")} className={cn(openReports > 0 && "is-bad")}>
            <ShieldAlert className="h-4 w-4" />
            {openReports}
          </span>
        </span>
        <button
          type="button"
          className="af-icon"
          onClick={() => setShowActions((v) => !v)}
          aria-expanded={showActions}
          aria-label={t(`Actions for ${profile.full_name}`)}
        >
          <MoreHorizontal className="h-4 w-4" />
        </button>
      </div>

      {showActions && (
        <div className="op-card__actions">
          {profile.operator_status !== "approved" && (
            <button type="button" className="pk-btn pk-btn--primary pk-btn--sm" disabled={busy} onClick={() => startTransition(() => setOperatorStatus(profile.id, "approved"))}>
              <Check className="h-4 w-4" /> {t("Approve")}
            </button>
          )}
          {profile.operator_status === "pending" && (
            <button type="button" className="pk-btn pk-btn--secondary pk-btn--sm" disabled={busy} onClick={() => startTransition(() => setOperatorStatus(profile.id, "rejected"))}>
              <X className="h-4 w-4" /> {t("Reject")}
            </button>
          )}
          {profile.operator_status === "approved" && (
            <button type="button" className="pk-btn pk-btn--secondary pk-btn--sm" disabled={busy} onClick={() => startTransition(() => setOperatorStatus(profile.id, "suspended"))}>
              <Pause className="h-4 w-4" /> {t("Suspend")}
            </button>
          )}
          {profile.operator_status === "suspended" && (
            <button type="button" className="pk-btn pk-btn--secondary pk-btn--sm" disabled={busy} onClick={() => startTransition(() => setOperatorStatus(profile.id, "approved"))}>
              <Play className="h-4 w-4" /> {t("Reinstate")}
            </button>
          )}
          <button type="button" className="af-reset" disabled={busy} onClick={() => setDemoting(true)}>
            {t("Demote")}
          </button>
          {busy && <Loader2 className="h-4 w-4 animate-spin self-center" />}
        </div>
      )}
      {demoting && (
        <ConfirmDialog
          title={t(`Demote ${profile.full_name}?`)}
          body={t("They become a player again and their fields are left unassigned until you give them to another operator.")}
          confirmLabel={t("Demote to player")}
          icon={UserMinus}
          busy={busy}
          onCancel={() => setDemoting(false)}
          onConfirm={() =>
            startTransition(async () => {
              await demoteOperator(profile.id);
              setDemoting(false);
            })
          }
        />
      )}
    </article>
  );
}

// --- Add a field operator ---------------------------------------------------

/** Ten characters, leaving out the ones that read alike (0 O, 1 l I). */
function temporaryPassword() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  const picks = crypto.getRandomValues(new Uint32Array(10));
  return Array.from(picks, (n) => chars[n % chars.length]).join("");
}

function AddOperatorDialog({
  adminApiReady,
  promotable,
  onClose,
}: {
  adminApiReady: boolean;
  promotable: Promotable[];
  onClose: () => void;
}) {
  const t = useT();
  const [mode, setMode] = useState<"create" | "promote">(
    adminApiReady ? "create" : "promote",
  );
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState(temporaryPassword);
  const [userId, setUserId] = useState("");
  const [subCity, setSubCity] = useState<string>("Bole");
  const [result, setResult] = useState<OperatorAddedState>(INITIAL);
  const [pending, startTransition] = useTransition();

  const creating = mode === "create";
  const player = promotable.find((p) => p.id === userId);

  const steps = [
    t("Operator"),
    creating ? t("Login") : t("Account"),
    t("Coverage"),
    t("Complete"),
  ];

  const canNext =
    step === 0
      ? creating
        ? adminApiReady && name.trim() !== ""
        : userId !== ""
      : step === 1 && creating
        ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) && password.length >= 8
        : true;

  function submit() {
    const data = new FormData();
    data.set("operator_sub_city", subCity);
    if (creating) {
      data.set("full_name", name);
      data.set("phone_number", phone);
      data.set("email", email);
      data.set("password", password);
    } else {
      data.set("user_id", userId);
    }
    setResult(INITIAL);
    startTransition(async () => {
      const next = await (creating ? createOperator : promoteToOperator)(INITIAL, data);
      setResult(next);
      if (next.ok) setStep(3);
    });
  }

  return (
    <FormDialog
      title={t("Add a field operator")}
      description={t("A new login, or a player you promote. Either way you approve them before they run a field.")}
      icon={UserPlus}
      steps={steps}
      step={step}
      busy={pending}
      confirmClose={step < 3}
      onClose={onClose}
    >
      <DialogBody>
        <FormNotice error={result.error} />

        {step === 0 && (
          <>
            <div role="tablist" aria-label={t("How to add them")} className="kf-seg">
              {(
                [
                  ["create", t("New login"), KeyRound],
                  ["promote", t("Promote a user"), UserCheck],
                ] as const
              ).map(([key, text, Icon]) => (
                <button key={key} type="button" role="tab" aria-selected={mode === key} onClick={() => setMode(key)}>
                  <Icon aria-hidden />
                  {text}
                </button>
              ))}
            </div>

            {creating ? (
              <>
                {!adminApiReady && (
                  <p className="kf-notice kf-notice--warn">
                    <AlertCircle aria-hidden />
                    <span>
                      {t("Creating a login needs SUPABASE_SERVICE_ROLE_KEY in .env.local. Until that's set, use Promote a user instead.")}
                    </span>
                  </p>
                )}
                <div className="kf-grid">
                  <FormField label={t("Full name")} htmlFor="op-name" help={t("They get their own login. You set the email and a temporary password next.")}>
                    <Input id="op-name" value={name} onChange={(e) => setName(e.target.value)} />
                  </FormField>
                  <FormField label={t("Phone number")} htmlFor="op-phone" optional>
                    <PhoneInput id="op-phone" defaultValue={phone} onChange={setPhone} />
                  </FormField>
                </div>
              </>
            ) : (
              <div className="kf-grid">
                <FormField label={t("Existing user")} htmlFor="promote-user" wide help={t("They keep the same login. Their role changes to field operator, pending your approval.")}>
                  <SelectMenu
                    id="promote-user"
                    value={userId}
                    onChange={setUserId}
                    options={[
                      { value: "", label: t("Choose a player") },
                      ...promotable.map((p) => ({ value: p.id, label: p.name, hint: p.email ?? undefined })),
                    ]}
                  />
                </FormField>
              </div>
            )}
          </>
        )}

        {step === 1 &&
          (creating ? (
            <div className="kf-grid">
              <FormField label={t("Email")} htmlFor="op-email" wide help={t("This is their login.")}>
                <Input id="op-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </FormField>
              <FormField
                label={t("Temporary password")}
                htmlFor="op-pass"
                wide
                help={t("At least 8 characters. We email it to them with their login, and they change it from their profile.")}
              >
                <div className="kf-inline">
                  <Input id="op-pass" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="off" spellCheck={false} />
                  <button type="button" className="pk-btn pk-btn--secondary" onClick={() => setPassword(temporaryPassword())}>
                    <RefreshCw className="h-4 w-4" aria-hidden />
                    {t("Generate")}
                  </button>
                </div>
              </FormField>
            </div>
          ) : (
            <div className="kf-locked-note kf-locked-note--block">
              <UserCheck aria-hidden />
              <p>
                <b>{t("They keep the same login")}</b>
                {t("No new password needed. Their role changes to field operator, pending your approval.")}
                <span className="kf-locked-note__mail">
                  <Mail aria-hidden />
                  {player?.email ?? t("No email on file")}
                </span>
              </p>
            </div>
          ))}

        {step === 2 && (
          <div className="kf-grid">
            <FormField label={t("Sub city they cover")} htmlFor="op-sub" wide help={t("Players in this sub city see their fields first.")}>
              <SelectMenu id="op-sub" value={subCity} onChange={setSubCity} disabled={pending} options={SUB_CITIES.map((c) => ({ value: c, label: c }))} />
            </FormField>
            <dl className="kf-review kf-wide">
              <div><dt>{t("Full name")}</dt><dd>{creating ? name : player?.name}</dd></div>
              <div><dt>{t("Email")}</dt><dd>{(creating ? email : player?.email) ?? t("No email on file")}</dd></div>
              <div><dt>{t("Phone")}</dt><dd>{creating ? phone || t("Not set") : t("On file")}</dd></div>
              <div><dt>{t("Sub city")}</dt><dd>{subCity}</dd></div>
            </dl>
          </div>
        )}

        {step === 3 && (
          <div className="kf-done">
            <span className="kf-done__icon" aria-hidden>
              <Check />
            </span>
            <h3>{creating ? t("Operator created") : t("Player promoted")}</h3>
            <p>
              {creating ? t("They can log in now.") : t("Their role is now field operator, pending your approval.")}{" "}
              {result.emailed && (creating ? t("Their temporary login was sent to") : t("A note was sent to"))}{" "}
              {result.emailed && <strong>{result.email}</strong>}
            </p>
            {!result.emailed && (
              <div className="kf-notice kf-notice--warn kf-done__note">
                <AlertCircle aria-hidden />
                <div>
                  <p>{creating ? t("The email could not be sent. Pass this login on yourself.") : t("No note could be emailed. Tell them yourself.")}</p>
                  {creating && (
                    <dl className="kf-review">
                      <div><dt>{t("Email")}</dt><dd>{email}</dd></div>
                      <div><dt>{t("Password")}</dt><dd>{password}</dd></div>
                    </dl>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </DialogBody>
      <DialogFoot start={step === 0 ? <DialogCancel /> : undefined}>
        {(step === 1 || step === 2) && (
          <button type="button" className="pk-btn pk-btn--secondary" disabled={pending} onClick={() => setStep(step - 1)}>
            <ChevronLeft className="h-4 w-4" aria-hidden />
            {t("Back")}
          </button>
        )}
        {step < 3 ? (
          <button type="button" className="pk-btn pk-btn--primary" disabled={!canNext || pending} onClick={() => (step === 2 ? submit() : setStep(step + 1))}>
            {pending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            {step < 2 ? t("Continue") : creating ? t("Create operator") : t("Promote to operator")}
            {!pending && <ChevronRight className="h-4 w-4" aria-hidden />}
          </button>
        ) : (
          <button type="button" className="pk-btn pk-btn--primary" onClick={onClose}>
            {t("Done")}
          </button>
        )}
      </DialogFoot>
    </FormDialog>
  );
}
