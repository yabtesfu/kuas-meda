"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AtSign,
  Ban,
  Building2,
  CalendarClock,
  Camera,
  ChevronRight,
  Images,
  KeyRound,
  Loader2,
  Pencil,
  Save,
  ShieldAlert,
  ShieldCheck,
  UserRound,
  Users,
} from "lucide-react";
import { AvatarCropModal } from "@/components/avatar-crop";
import { PhoneInput } from "@/components/phone-input";
import { Input } from "@/components/ui/input";
import { CopyButton, GlintButton, HoldButton, StatusButton } from "@/components/ui/action-buttons";
import { DialogBody, DialogCancel, DialogFoot, FormDialog, FormField, FormNotice } from "@/components/ui/form-dialog";
import { SelectMenu } from "@/components/ui/select-menu";
import { Textarea } from "@/components/ui/textarea";
import { AvatarLightbox } from "@/components/admin/profile-media";
import { useT } from "@/lib/i18n";
import { cn, formatShortDate, formatDateTime, initials } from "@/lib/utils";
import { USERNAME_COOLDOWN_DAYS } from "@/lib/auth/username-shared";
import { updateAvatar } from "@/app/profile/actions";
import type { AdminActivity, AdminStats } from "@/lib/data/admin";
import type { AvailabilityStatus, Profile } from "@/types/database";
import {
  signOutOtherSessions,
  updateAdminProfile,
  updateAdminPassword,
  type AccountState,
} from "./actions";

const INITIAL: AccountState = { ok: false };
const COOLDOWN_MS = USERNAME_COOLDOWN_DAYS * 24 * 60 * 60 * 1000;
/** The console session policy, as enforced in lib/auth/require-role. */
const MAX_SESSION_MS = 8 * 60 * 60 * 1000;

const WEEKDAYS: [string][] = [
  ["Sun"],
  ["Mon"],
  ["Tue"],
  ["Wed"],
  ["Thu"],
  ["Fri"],
  ["Sat"],
];

type View = "overview" | "activity" | "permissions" | "security";
type EditTab = "details" | "password";

export default function AdminProfileClient({
  profile,
  email,
  lastSignInAt,
  stats,
  actions,
  week,
  security,
  openEditor = false,
}: {
  profile: Profile;
  email: string;
  lastSignInAt: string | null;
  stats: AdminStats;
  /** This admin's latest actions, newest first. */
  actions: AdminActivity[];
  /** The last seven days, oldest first, with this admin's action count. */
  week: { key: string; count: number }[];
  security: { twoStep: boolean; passkeys: number };
  /** Land with the edit dialog already up, from the Settings menu item. */
  openEditor?: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const [view, setView] = useState<View>("overview");
  const [editing, setEditing] = useState<EditTab | null>(openEditor ? "details" : null);
  const [avatarOpen, setAvatarOpen] = useState(false);

  useEffect(() => {
    if (!openEditor) return;
    setEditing("details");
    router.replace("/dashboard/admin/profile", { scroll: false });
  }, [openEditor, router]);

  const availability = profile.availability ?? "available";
  const waiting = stats.pendingOperators + stats.pendingReports + stats.unassignedFields;

  const views: { key: View; label: string; count?: number }[] = [
    { key: "overview", label: t("Overview") },
    { key: "activity", label: t("Activity"), count: actions.length },
    { key: "permissions", label: t("Permissions") },
    { key: "security", label: t("Security") },
  ];

  return (
    <div className="pf">
      <section className="pf-head" aria-labelledby="pf-name">
        <div className="pf-cover" aria-hidden>
          <svg viewBox="0 0 1200 160" preserveAspectRatio="xMidYMid slice">
            <g fill="none" stroke="currentColor" strokeWidth="1.5">
              <rect x="-2" y="18" width="1204" height="300" />
              <line x1="600" y1="18" x2="600" y2="320" />
              <circle cx="600" cy="170" r="92" />
              <rect x="-2" y="70" width="150" height="200" />
              <rect x="1052" y="70" width="150" height="200" />
            </g>
          </svg>
        </div>

        <div className="pf-id">
          <span className="pf-avatar">
            {profile.avatar_url ? (
              <button type="button" onClick={() => setAvatarOpen(true)} aria-label={t("View profile photo")}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={profile.avatar_url} alt="" />
              </button>
            ) : (
              <span className="pf-avatar__initials">{initials(profile.full_name)}</span>
            )}
            <span className={cn("pf-avatar__presence", `is-${availability}`)} aria-hidden />
          </span>

          <div className="pf-id__text">
            <h1 id="pf-name">{profile.full_name}</h1>
            <p className="pf-id__meta">
              <span className="pf-badge">
                <ShieldCheck aria-hidden />
                {t("Administrator")}
              </span>
              {profile.username && <span>@{profile.username}</span>}
              <span className={cn("pf-state", `is-${availability}`)}>{t(availabilityLabel(availability))}</span>
            </p>
          </div>

          <div className="pf-id__acts">
            <GlintButton onClick={() => setEditing("details")}>
              <Pencil className="h-4 w-4" aria-hidden />
              {t("Edit profile")}
            </GlintButton>
          </div>
        </div>

        <dl className="pf-facts">
          <div>
            <dt>{t("Email")}</dt>
            <dd>
              <span className="pf-facts__value">{email || t("No email")}</span>
              {email && <CopyButton value={email} label={t("Copy email")} />}
            </dd>
          </div>
          <div>
            <dt>{t("Phone")}</dt>
            <dd>
              <span className="pf-facts__value">{profile.phone_number ?? t("Not added")}</span>
              {profile.phone_number && <CopyButton value={profile.phone_number} label={t("Copy phone number")} />}
            </dd>
          </div>
          <div>
            <dt>{t("Admin since")}</dt>
            <dd>{formatShortDate(profile.created_at)}</dd>
          </div>
          <div>
            <dt>{t("Last sign in")}</dt>
            <dd>{lastSignInAt ? formatDateTime(lastSignInAt) : t("Unknown")}</dd>
          </div>
        </dl>
        {profile.bio?.trim() && <p className="pf-bio">{profile.bio.trim()}</p>}
      </section>

      <div role="tablist" aria-label={t("Profile sections")} className="pf-tabs">
        {views.map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={view === item.key}
            onClick={() => setView(item.key)}
          >
            {item.label}
            {item.count ? <span className="pf-tabs__count">{item.count}</span> : null}
          </button>
        ))}
      </div>

      {view === "overview" && (
        <OverviewView stats={stats} week={week} waiting={waiting} lastSignInAt={lastSignInAt} twoStep={security.twoStep} />
      )}
      {view === "activity" && <ActivityView actions={actions} />}
      {view === "permissions" && <PermissionsView />}
      {view === "security" && (
        <SecurityView email={email} lastSignInAt={lastSignInAt} security={security} onEdit={setEditing} />
      )}

      {editing && <EditProfileDialog profile={profile} initialTab={editing} onClose={() => setEditing(null)} />}
      {avatarOpen && profile.avatar_url && (
        <AvatarLightbox url={profile.avatar_url} name={profile.full_name} onClose={() => setAvatarOpen(false)} />
      )}
    </div>
  );
}

function availabilityLabel(status: AvailabilityStatus) {
  if (status === "busy") return "Busy right now";
  if (status === "away") return "Away";
  return "Available for duty";
}

function Panel({
  title,
  aside,
  className,
  children,
}: {
  title: string;
  aside?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={cn("pf-card", className)}>
      <header className="pf-card__head">
        <h2>{title}</h2>
        {aside}
      </header>
      {children}
    </section>
  );
}

// ===========================================================================
// Overview
// ===========================================================================

function OverviewView({
  stats,
  week,
  waiting,
  lastSignInAt,
  twoStep,
}: {
  stats: AdminStats;
  week: { key: string; count: number }[];
  waiting: number;
  lastSignInAt: string | null;
  twoStep: boolean;
}) {
  const t = useT();
  const peak = Math.max(1, ...week.map((d) => d.count));
  const total = week.reduce((sum, d) => sum + d.count, 0);
  const dayName = (key: string) => WEEKDAYS[new Date(`${key}T00:00:00Z`).getUTCDay()][0];
  const signedIn = lastSignInAt ? Date.parse(lastSignInAt) : NaN;

  const queue = [
    { label: t("Operators to approve"), count: stats.pendingOperators, href: "/dashboard/admin/operators", hue: "amber" },
    { label: t("Open disputes"), count: stats.pendingReports, href: "/dashboard/admin/reports", hue: "red" },
    { label: t("Fields without an operator"), count: stats.unassignedFields, href: "/dashboard/admin/fields", hue: "sky" },
  ];
  const platform = [
    { label: t("Fields"), count: stats.fields },
    { label: t("Operators"), count: stats.operators },
    { label: t("Bookings"), count: stats.bookings },
    { label: t("Disputes ruled"), count: stats.closedReports },
  ];

  return (
    <div className="pf-grid">
      <Panel title={t("Your week")} aside={<span className="pf-card__note">{t("Last 7 days")}</span>}>
        <p className="pf-big">
          {total}
          <span>{t(total === 1 ? "action" : "actions")}</span>
        </p>
        <ol className="pf-bars" aria-label={t("Actions per day")}>
          {week.map((day, i) => (
            <li key={day.key} className={cn(i === week.length - 1 && "is-today")}>
              <span className="pf-bars__n">{day.count}</span>
              <span className="pf-bars__col" style={{ height: `${Math.max(4, (day.count / peak) * 100)}%` }} />
              <span className="pf-bars__day">{t(dayName(day.key))}</span>
            </li>
          ))}
        </ol>
      </Panel>

      <Panel
        title={t("Waiting on you")}
        aside={<span className={cn("pf-pill", waiting > 0 ? "is-warn" : "is-ok")}>{waiting > 0 ? t(`${waiting} open`) : t("All clear")}</span>}
      >
        <ul className="pf-queue">
          {queue.map((item) => (
            <li key={item.href}>
              <Link href={item.href} className={cn("pf-queue__row", item.count === 0 && "is-zero")}>
                <span className={cn("pf-queue__n", `is-${item.hue}`)}>{item.count}</span>
                <span className="pf-queue__label">{item.label}</span>
                <ChevronRight className="pf-queue__go" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </Panel>

      <Panel title={t("Platform")}>
        <dl className="pf-numbers">
          {platform.map((item) => (
            <div key={item.label}>
              <dd>{item.count}</dd>
              <dt>{item.label}</dt>
            </div>
          ))}
        </dl>
      </Panel>

      <Panel title={t("This session")}>
        <dl className="pf-rows">
          <div>
            <dt>{t("Signed in")}</dt>
            <dd>{lastSignInAt ? formatDateTime(lastSignInAt) : t("Unknown")}</dd>
          </div>
          <div>
            <dt>{t("Session ends")}</dt>
            <dd>
              {Number.isFinite(signedIn)
                ? formatDateTime(new Date(signedIn + MAX_SESSION_MS).toISOString())
                : t("8 hours after sign in")}
            </dd>
          </div>
          <div>
            <dt>{t("Idle lock")}</dt>
            <dd>{t("After 15 minutes")}</dd>
          </div>
          <div>
            <dt>{t("Two step verification")}</dt>
            <dd className={twoStep ? "is-ok" : "is-warn"}>{twoStep ? t("On") : t("Not set up")}</dd>
          </div>
        </dl>
      </Panel>
    </div>
  );
}

// ===========================================================================
// Activity
// ===========================================================================

function ActivityView({ actions }: { actions: AdminActivity[] }) {
  const t = useT();
  const copy: Record<AdminActivity["kind"], { label: string; icon: typeof Users; hue: string }> = {
    field: { label: t("Registered a field"), icon: Building2, hue: "green" },
    report: { label: t("Ruled on a dispute"), icon: ShieldAlert, hue: "amber" },
    ban: { label: t("Banned an account"), icon: Ban, hue: "red" },
  };

  return (
    <Panel title={t("Activity")} aside={<span className="pf-card__note">{t("Newest first")}</span>}>
      {actions.length === 0 ? (
        <p className="pf-empty">
          {t("Nothing yet. Fields you register, disputes you rule on and accounts you ban show up here.")}
        </p>
      ) : (
        <ol className="pf-log">
          {actions.map((action, i) => {
            const c = copy[action.kind];
            return (
              <li key={`${action.kind}-${action.at}-${i}`}>
                <span className={cn("pf-log__icon", `is-${c.hue}`)} aria-hidden>
                  <c.icon />
                </span>
                <p className="pf-log__text">
                  <b>{c.label}</b>
                  {action.target && <span>{action.target}</span>}
                </p>
                <time dateTime={action.at}>{formatDateTime(action.at)}</time>
              </li>
            );
          })}
        </ol>
      )}
    </Panel>
  );
}

// ===========================================================================
// Permissions
// ===========================================================================

function PermissionsView() {
  const t = useT();
  const areas: { icon: typeof Users; area: string; level: string; limited?: boolean }[] = [
    { icon: Users, area: t("Users"), level: t("Full access") },
    { icon: Building2, area: t("Fields"), level: t("Full access") },
    { icon: ShieldCheck, area: t("Operators"), level: t("Full access") },
    { icon: ShieldAlert, area: t("Disputes"), level: t("Full access") },
    { icon: CalendarClock, area: t("Bookings and groups"), level: t("View only"), limited: true },
    { icon: Images, area: t("Stories"), level: t("Remove only"), limited: true },
  ];

  return (
    <Panel title={t("Permissions")} aside={<span className="pf-card__note">{t("Set in the database")}</span>}>
      <ul className="pf-perms">
        {areas.map((item) => (
          <li key={item.area}>
            <item.icon className="pf-perms__icon" aria-hidden />
            <span className="pf-perms__area">{item.area}</span>
            <span className={cn("pf-pill", item.limited ? "is-warn" : "is-ok")}>{item.level}</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

// ===========================================================================
// Security
// ===========================================================================

function SecurityView({
  email,
  lastSignInAt,
  security,
  onEdit,
}: {
  email: string;
  lastSignInAt: string | null;
  security: { twoStep: boolean; passkeys: number };
  onEdit: (tab: EditTab) => void;
}) {
  const t = useT();
  const [state, signOutOthers, pending] = useActionState(signOutOtherSessions, INITIAL);
  const formRef = useRef<HTMLFormElement>(null);

  return (
    <Panel title={t("Security")}>
      <FormNotice error={state.error} message={state.ok ? state.message : null} />
      <ul className="pf-settings">
        <li>
          <div>
            <b>{t("Password")}</b>
            <p>{t("We ask for the current one before it changes.")}</p>
          </div>
          <button type="button" className="pk-btn pk-btn--secondary" onClick={() => onEdit("password")}>
            {t("Change")}
          </button>
        </li>
        <li>
          <div>
            <b>{t("Two step verification")}</b>
            <p>{t("A code from your phone on top of the password.")}</p>
          </div>
          <span className={cn("pf-pill", security.twoStep ? "is-ok" : "is-warn")}>{security.twoStep ? t("On") : t("Off")}</span>
        </li>
        <li>
          <div>
            <b>{t("Passkeys")}</b>
            <p>{t("Sign in with this device instead of a password.")}</p>
          </div>
          <span className="pf-settings__value">{security.passkeys > 0 ? t(`${security.passkeys} registered`) : t("None yet")}</span>
        </li>
        <li>
          <div>
            <b>{t("Sign in email")}</b>
            <p>{t("Changed only from the Supabase dashboard, never from a signed in browser.")}</p>
          </div>
          <span className="pf-settings__value">{email || t("Not set")}</span>
        </li>
        <li>
          <div>
            <b>{t("Sessions")}</b>
            <p>
              {t(`Last sign in ${lastSignInAt ? formatDateTime(lastSignInAt) : "unknown"}. Locks after 15 idle minutes, ends after 8 hours.`)}
            </p>
          </div>
          <form ref={formRef} action={signOutOthers}>
            {pending ? (
              <button type="button" className="pk-btn pk-btn--secondary" disabled>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                {t("Signing out")}
              </button>
            ) : (
              <HoldButton label={t("Hold to sign out other devices")} onConfirm={() => formRef.current?.requestSubmit()} />
            )}
          </form>
        </li>
      </ul>
    </Panel>
  );
}

// ===========================================================================
// Edit dialog
// ===========================================================================

function EditProfileDialog({
  profile,
  initialTab,
  onClose,
}: {
  profile: Profile;
  initialTab: EditTab;
  onClose: () => void;
}) {
  const t = useT();
  const [tab, setTab] = useState<EditTab>(initialTab);

  const tabs: { key: EditTab; label: string; icon: typeof AtSign }[] = [
    { key: "details", label: t("Details"), icon: AtSign },
    { key: "password", label: t("Password"), icon: KeyRound },
  ];
  const switcher = (
    <div role="tablist" aria-label={t("Edit your profile")} className="kf-seg">
      {tabs.map((item) => {
        const Icon = item.icon;
        return (
          <button key={item.key} type="button" role="tab" aria-selected={tab === item.key} onClick={() => setTab(item.key)}>
            <Icon aria-hidden />
            {item.label}
          </button>
        );
      })}
    </div>
  );

  return (
    <FormDialog title={t("Edit your profile")} description={t("How you appear to operators and in the activity log.")} icon={UserRound} size="sm" onClose={onClose}>
      {tab === "details" ? <DetailsTab profile={profile} switcher={switcher} /> : <PasswordTab switcher={switcher} />}
    </FormDialog>
  );
}

function DetailsTab({ profile, switcher }: { profile: Profile; switcher: React.ReactNode }) {
  const t = useT();
  const router = useRouter();
  const [state, formAction, pending] = useActionState(updateAdminProfile, INITIAL);

  const [username, setUsername] = useState(profile.username ?? "");
  const [avatarUrl, setAvatarUrl] = useState(profile.avatar_url ?? null);
  const [pickedFile, setPickedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (state.ok) router.refresh();
  }, [state, router]);

  const nextChange = profile.username_changed_at
    ? new Date(profile.username_changed_at).getTime() + COOLDOWN_MS
    : null;
  const usernameLocked =
    !!profile.username && !!nextChange && Date.now() < nextChange;

  async function applyCrop(cropped: File) {
    setPickedFile(null);
    setUploading(true);
    setAvatarError(null);
    try {
      const data = new FormData();
      data.append("avatar", cropped);
      const res = await updateAvatar(data);
      if (res.ok && res.url) {
        setAvatarUrl(res.url);
        router.refresh();
      } else {
        setAvatarError(res.error ?? t("Upload failed."));
      }
    } finally {
      setUploading(false);
    }
  }

  return (
    <form action={formAction}>
      <DialogBody>
        {switcher}
        <FormNotice error={state.error} message={state.ok ? state.message : null} />
        <div className="kf-profile">
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatarUrl} alt="" className="kf-profile__photo" />
          ) : (
            <span className="kf-profile__photo">{initials(profile.full_name)}</span>
          )}
          <div className="min-w-0">
            <button type="button" className="pk-btn pk-btn--secondary pk-btn--sm" disabled={uploading} onClick={() => fileRef.current?.click()}>
              {uploading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Camera className="h-4 w-4" aria-hidden />}
              {t("Change photo")}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) setPickedFile(file);
                e.target.value = "";
              }}
            />
            {avatarError ? (
              <p className="kf-msg kf-msg--error" role="alert">
                {avatarError}
              </p>
            ) : (
              <p className="kf-msg">{t("Cropped to a circle. It saves as soon as you apply it.")}</p>
            )}
          </div>
        </div>

        <div className="kf-grid">
          <FormField label={t("Full name")} htmlFor="ap-name" wide>
            <Input id="ap-name" name="full_name" defaultValue={profile.full_name} required />
          </FormField>
          <FormField
            label={t("Username")}
            htmlFor="ap-username"
            wide
            help={
              usernameLocked && nextChange
                ? t(`Usernames change once every ${USERNAME_COOLDOWN_DAYS} days. Yours unlocks on ${formatShortDate(new Date(nextChange).toISOString())}.`)
                : undefined
            }
          >
            <div className="relative">
              <AtSign className="pointer-events-none absolute left-3.5 top-1/2 z-[1] h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input
                id="ap-username"
                name="username"
                value={username}
                onChange={(e) => setUsername(e.target.value.toLowerCase())}
                disabled={usernameLocked}
                className="pl-10"
                placeholder="admin"
              />
            </div>
          </FormField>
          <FormField label={t("Phone number")} htmlFor="ap-phone">
            <PhoneInput id="ap-phone" defaultValue={profile.phone_number} />
          </FormField>
          <FormField label={t("Availability")} htmlFor="ap-availability">
            <SelectMenu
              id="ap-availability"
              name="availability"
              defaultValue={profile.availability ?? "available"}
              options={[
                { value: "available", label: t("Available for duty") },
                { value: "busy", label: t("Busy right now") },
                { value: "away", label: t("Away") },
              ]}
            />
          </FormField>
          <FormField label={t("Bio")} htmlFor="ap-bio" optional wide>
            <Textarea
              id="ap-bio"
              name="bio"
              rows={3}
              maxLength={600}
              defaultValue={profile.bio ?? ""}
              placeholder={t("A line or two about how you run the console.")}
            />
          </FormField>
        </div>
      </DialogBody>
      <DialogFoot start={<DialogCancel />}>
        <StatusButton type="submit" pending={pending} saved={state.ok ? state : null} label={t("Save changes")} icon={<Save className="h-4 w-4" aria-hidden />} />
      </DialogFoot>

      {pickedFile && <AvatarCropModal file={pickedFile} onCancel={() => setPickedFile(null)} onApply={applyCrop} />}
    </form>
  );
}

function PasswordTab({ switcher }: { switcher: React.ReactNode }) {
  const t = useT();
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(
    updateAdminPassword,
    INITIAL,
  );

  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={formAction}>
      <DialogBody>
        {switcher}
        <FormNotice error={state.error} message={state.ok ? state.message : null} />
        <div className="kf-grid">
          <FormField label={t("Current password")} htmlFor="ap-current" wide>
            <Input id="ap-current" name="current_password" type="password" autoComplete="current-password" required />
          </FormField>
          <FormField label={t("New password")} htmlFor="ap-new" help={t("At least 8 characters.")}>
            <Input id="ap-new" name="new_password" type="password" minLength={8} autoComplete="new-password" required />
          </FormField>
          <FormField label={t("Confirm new password")} htmlFor="ap-confirm">
            <Input id="ap-confirm" name="confirm_password" type="password" minLength={8} autoComplete="new-password" required />
          </FormField>
        </div>
        <p className="kf-locked-note">
          <ShieldCheck aria-hidden />
          {t("We ask for the current password so a borrowed session cannot take over an admin account.")}
        </p>
      </DialogBody>
      <DialogFoot start={<DialogCancel />}>
        <StatusButton type="submit" pending={pending} saved={state.ok ? state : null} label={t("Change password")} doneLabel={t("Changed")} icon={<KeyRound className="h-4 w-4" aria-hidden />} />
      </DialogFoot>
    </form>
  );
}
