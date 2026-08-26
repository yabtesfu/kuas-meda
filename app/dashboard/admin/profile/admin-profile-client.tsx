"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AtSign,
  Building2,
  Camera,
  CheckCircle2,
  Clock3,
  KeyRound,
  Loader2,
  Mail,
  Pencil,
  Save,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { AvatarCropModal } from "@/components/avatar-crop";
import { PhoneInput } from "@/components/phone-input";
import { Reveal } from "@/components/reveal";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { AvatarLightbox } from "@/components/admin/profile-media";
import { useT } from "@/lib/i18n";
import { cn, formatShortDate, formatDateTime, initials } from "@/lib/utils";
import { USERNAME_COOLDOWN_DAYS } from "@/lib/auth/username-shared";
import { updateAvatar } from "@/app/profile/actions";
import type { AvailabilityStatus, Profile } from "@/types/database";
import {
  updateAdminProfile,
  updateAdminEmail,
  updateAdminPassword,
  type AccountState,
} from "./actions";

const INITIAL: AccountState = { ok: false };
const COOLDOWN_MS = USERNAME_COOLDOWN_DAYS * 24 * 60 * 60 * 1000;

export interface AdminScope {
  operators: number;
  fields: number;
  users: number;
  openDisputes: number;
}

export default function AdminProfileClient({
  profile,
  email,
  lastSignInAt,
  scope,
}: {
  profile: Profile;
  email: string;
  lastSignInAt: string | null;
  scope: AdminScope;
}) {
  const t = useT();
  const [editing, setEditing] = useState(false);
  const [avatarOpen, setAvatarOpen] = useState(false);

  const availability = profile.availability ?? "available";

  return (
    <>
      <header className="mb-6">
        <h1 className="text-2xl font-extrabold tracking-tight">
          {t("Profile", "መገለጫ")}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t(
            "View all your profile details here.",
            "ሁሉንም የመገለጫ ዝርዝሮችዎን እዚህ ይመልከቱ።",
          )}
        </p>
      </header>

      <div className="grid items-start gap-5 lg:grid-cols-[336px_minmax(0,1fr)]">
        {/* --------------------------------------------------------------- */}
        {/* Identity                                                         */}
        {/* --------------------------------------------------------------- */}
        <Reveal className="reveal-pop">
          <Card className="admin-card overflow-hidden">
            <CardContent className="p-6 text-center">
              <h2 className="text-2xl font-extrabold tracking-tight">
                {profile.full_name}
              </h2>
              <p className="mt-0.5 text-sm font-semibold text-pitch">
                {t("Administrator", "አስተዳዳሪ")}
              </p>

              <div className="mt-5">
                {profile.avatar_url ? (
                  <button
                    type="button"
                    onClick={() => setAvatarOpen(true)}
                    aria-label={t("View profile photo", "የመገለጫ ፎቶ ይመልከቱ")}
                    className="group mx-auto block rounded-full border-[6px] border-muted p-0 outline-none transition-colors hover:border-pitch/40 focus-visible:ring-2 focus-visible:ring-pitch"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={profile.avatar_url}
                      alt=""
                      className="h-44 w-44 rounded-full object-cover transition-transform group-hover:scale-[1.03]"
                    />
                  </button>
                ) : (
                  <span className="mx-auto grid h-44 w-44 place-items-center rounded-full border-[6px] border-muted bg-gradient-to-br from-[#3BBE74] to-[#149049] text-5xl font-bold text-white">
                    {initials(profile.full_name)}
                  </span>
                )}
              </div>

              {profile.username && (
                <p className="mt-4 text-sm text-muted-foreground">
                  @{profile.username}
                </p>
              )}

              <Button
                onClick={() => setEditing(true)}
                className="mt-5 w-full shadow-[0_10px_22px_-12px_rgba(22,163,74,0.7)]"
              >
                <Pencil />
                {t("Edit your profile", "መገለጫዎን ያስተካክሉ")}
              </Button>
            </CardContent>
          </Card>
        </Reveal>

        {/* --------------------------------------------------------------- */}
        {/* Details                                                          */}
        {/* --------------------------------------------------------------- */}
        <Reveal delay={70} className="reveal-pop">
          <Card className="admin-card overflow-hidden">
            <CardContent className="p-5 sm:p-6">
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold tracking-tight">
                  {t("Bio and other details", "መግለጫ እና ሌሎች ዝርዝሮች")}
                </h2>
                <AvailabilityDot status={availability} className="ml-auto" />
              </div>

              <dl className="mt-5 grid gap-x-8 sm:grid-cols-2">
                <Detail label={t("My Role", "የእኔ ሚና")}>
                  {t("Administrator", "አስተዳዳሪ")}
                </Detail>
                <Detail label={t("Availability", "ተገኝነት")}>
                  <AvailabilityPill status={availability} />
                </Detail>

                <Detail label={t("Sign in email", "የመግቢያ ኢሜይል")}>
                  {email || t("Not set", "አልተዘጋጀም")}
                </Detail>
                <Detail label={t("Username", "የተጠቃሚ ስም")}>
                  {profile.username ? `@${profile.username}` : t("Not set", "አልተዘጋጀም")}
                </Detail>

                <Detail label={t("Phone", "ስልክ")}>
                  {profile.phone_number ?? t("Not set", "አልተዘጋጀም")}
                </Detail>
                <Detail label={t("Area of responsibility", "የኃላፊነት ቦታ")}>
                  {t("All sub cities", "ሁሉም ክፍለ ከተሞች")}
                </Detail>

                <Detail label={t("Admin since", "ከመቼ ጀምሮ አስተዳዳሪ")}>
                  {formatShortDate(profile.created_at)}
                </Detail>
                <Detail label={t("Last sign in", "የመጨረሻ መግቢያ")}>
                  {lastSignInAt
                    ? formatDateTime(lastSignInAt)
                    : t("Unknown", "አይታወቅም")}
                </Detail>

                {/* What this account actually oversees. */}
                <Detail label={t("What I oversee", "የምቆጣጠራቸው")} full>
                  <span className="flex flex-wrap gap-x-5 gap-y-1.5">
                    <ScopeStat
                      icon={ShieldCheck}
                      value={scope.operators}
                      label={t("field operators", "የሜዳ አንቀሳቃሾች")}
                    />
                    <ScopeStat
                      icon={Building2}
                      value={scope.fields}
                      label={t("fields", "ሜዳዎች")}
                    />
                    <ScopeStat
                      icon={Users}
                      value={scope.users}
                      label={t("users", "ተጠቃሚዎች")}
                    />
                    <ScopeStat
                      icon={AlertCircle}
                      value={scope.openDisputes}
                      label={t("open disputes", "ክፍት አለመግባባቶች")}
                      tone={scope.openDisputes > 0 ? "warn" : undefined}
                    />
                  </span>
                </Detail>

                <Detail label={t("Session policy", "የክፍለ ጊዜ ደንብ")} full>
                  <span className="flex flex-wrap items-center gap-1.5">
                    <PolicyChip icon={Clock3}>
                      {t("15 minute idle lock", "የ15 ደቂቃ እንቅስቃሴ አልባ ቆልፍ")}
                    </PolicyChip>
                    <PolicyChip icon={Clock3}>
                      {t("8 hour maximum session", "ከፍተኛ የ8 ሰዓት ክፍለ ጊዜ")}
                    </PolicyChip>
                    <PolicyChip icon={KeyRound}>
                      {t("Two step verification", "ባለ ሁለት ደረጃ ማረጋገጫ")}
                    </PolicyChip>
                  </span>
                </Detail>

                <Detail label={t("Bio", "መግለጫ")} full last>
                  <span
                    className={cn(
                      "block leading-relaxed [text-wrap:pretty]",
                      !profile.bio?.trim() && "text-muted-foreground/70",
                    )}
                  >
                    {profile.bio?.trim() ||
                      t(
                        "No bio yet. Add one from Edit your profile.",
                        "እስካሁን መግለጫ የለም። ከመገለጫ ማስተካከያ ያክሉ።",
                      )}
                  </span>
                </Detail>
              </dl>
            </CardContent>
          </Card>
        </Reveal>
      </div>

      {editing && (
        <EditProfileDialog
          profile={profile}
          email={email}
          onClose={() => setEditing(false)}
        />
      )}
      {avatarOpen && profile.avatar_url && (
        <AvatarLightbox
          url={profile.avatar_url}
          name={profile.full_name}
          onClose={() => setAvatarOpen(false)}
        />
      )}
    </>
  );
}

// ===========================================================================
// Read-only bits
// ===========================================================================

function Detail({
  label,
  full,
  last,
  children,
}: {
  label: string;
  /** Span both columns (for wide values like the scope row). */
  full?: boolean;
  /** Drop the hairline under the final row. */
  last?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "min-w-0 py-3.5",
        !last && "border-b border-border",
        full && "sm:col-span-2",
      )}
    >
      <dt className="text-[0.82rem] text-muted-foreground">{label}</dt>
      <dd className="mt-1 break-words text-[0.95rem] font-medium">{children}</dd>
    </div>
  );
}

const AVAILABILITY_TONE: Record<AvailabilityStatus, string> = {
  available: "bg-pitch",
  busy: "bg-amber-500",
  away: "bg-muted-foreground",
};

function availabilityLabel(status: AvailabilityStatus, am: boolean) {
  if (status === "busy") return am ? "በስራ ላይ" : "Busy right now";
  if (status === "away") return am ? "የለሁም" : "Away";
  return am ? "ለስራ ዝግጁ" : "Available for duty";
}

function AvailabilityDot({
  status,
  className,
}: {
  status: AvailabilityStatus;
  className?: string;
}) {
  const t = useT();
  return (
    <span
      className={cn("grid h-3.5 w-3.5 place-items-center", className)}
      title={t(availabilityLabel(status, false), availabilityLabel(status, true))}
    >
      <span
        className={cn(
          "h-2.5 w-2.5 rounded-full ring-4",
          AVAILABILITY_TONE[status],
          status === "available" ? "ring-pitch/20" : "ring-transparent",
        )}
      />
    </span>
  );
}

function AvailabilityPill({ status }: { status: AvailabilityStatus }) {
  const t = useT();
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[0.82rem] font-semibold",
        status === "available" &&
          "bg-[rgba(34,197,94,0.14)] text-pitch-dark dark:text-[#4ade80]",
        status === "busy" &&
          "bg-amber-500/15 text-amber-700 dark:text-amber-300",
        status === "away" && "bg-muted text-muted-foreground",
      )}
    >
      <span className={cn("h-2 w-2 rounded-full", AVAILABILITY_TONE[status])} />
      {t(availabilityLabel(status, false), availabilityLabel(status, true))}
    </span>
  );
}

function ScopeStat({
  icon: Icon,
  value,
  label,
  tone,
}: {
  icon: typeof Users;
  value: number;
  label: string;
  tone?: "warn";
}) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <Icon
        className={cn(
          "h-4 w-4",
          tone === "warn" ? "text-amber-500" : "text-pitch",
        )}
      />
      <span className="font-bold">{value}</span>
      <span className="text-[0.82rem] font-normal text-muted-foreground">
        {label}
      </span>
    </span>
  );
}

function PolicyChip({
  icon: Icon,
  children,
}: {
  icon: typeof Clock3;
  children: React.ReactNode;
}) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-[0.75rem] font-medium text-muted-foreground">
      <Icon className="h-3.5 w-3.5" />
      {children}
    </span>
  );
}

// ===========================================================================
// Edit dialog
// ===========================================================================

type Tab = "details" | "email" | "password";

function EditProfileDialog({
  profile,
  email,
  onClose,
}: {
  profile: Profile;
  email: string;
  onClose: () => void;
}) {
  const t = useT();
  const [tab, setTab] = useState<Tab>("details");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const tabs: { key: Tab; label: string; icon: typeof AtSign }[] = [
    { key: "details", label: t("Details", "ዝርዝሮች"), icon: AtSign },
    { key: "email", label: t("Email", "ኢሜይል"), icon: Mail },
    { key: "password", label: t("Password", "የይለፍ ቃል"), icon: KeyRound },
  ];

  return (
    <div
      className="admin-overlay fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/70 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("Edit your profile", "መገለጫዎን ያስተካክሉ")}
        onClick={(e) => e.stopPropagation()}
        className="admin-overlay__panel my-auto w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-card shadow-[0_30px_70px_-30px_rgba(0,0,0,0.8)]"
      >
        <div className="flex items-center gap-2 border-b border-border px-5 py-4">
          <h2 className="text-base font-bold">
            {t("Edit your profile", "መገለጫዎን ያስተካክሉ")}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("Close", "ዝጋ")}
            className="ml-auto rounded-full p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex gap-1 border-b border-border px-3 py-2">
          {tabs.map((item) => {
            const Icon = item.icon;
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                aria-pressed={active}
                className={cn(
                  "flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-[0.8rem] font-semibold transition-colors",
                  active
                    ? "bg-[rgba(34,197,94,0.12)] text-pitch-dark dark:text-[#4ade80]"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="max-h-[70vh] overflow-y-auto px-5 py-5">
          {tab === "details" && <DetailsTab profile={profile} />}
          {tab === "email" && <EmailTab email={email} />}
          {tab === "password" && <PasswordTab />}
        </div>
      </div>
    </div>
  );
}

/** Shared success / failure line for every tab. */
function StateNote({ state }: { state: AccountState }) {
  if (state.error) {
    return (
      <p
        role="alert"
        className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
      >
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
        <span>{state.error}</span>
      </p>
    );
  }
  if (state.ok && state.message) {
    return (
      <p className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
        <span>{state.message}</span>
      </p>
    );
  }
  return null;
}

function DetailsTab({ profile }: { profile: Profile }) {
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
        setAvatarError(res.error ?? t("Upload failed.", "መጫን አልተሳካም።"));
      }
    } finally {
      setUploading(false);
    }
  }

  return (
    <form action={formAction} className="grid gap-4">
      <StateNote state={state} />

      {/* Photo */}
      <div className="flex items-center gap-4">
        {avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={avatarUrl}
            alt=""
            className="h-16 w-16 shrink-0 rounded-full object-cover"
          />
        ) : (
          <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#3BBE74] to-[#149049] text-lg font-bold text-white">
            {initials(profile.full_name)}
          </span>
        )}
        <div className="min-w-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
          >
            {uploading ? <Loader2 className="animate-spin" /> : <Camera />}
            {t("Change photo", "ፎቶ ይቀይሩ")}
          </Button>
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
          {avatarError && (
            <p className="mt-1 text-xs text-red-600 dark:text-red-400">
              {avatarError}
            </p>
          )}
        </div>
      </div>

      <div>
        <Label htmlFor="ap-name">{t("Full name", "ሙሉ ስም")}</Label>
        <Input
          id="ap-name"
          name="full_name"
          defaultValue={profile.full_name}
          required
        />
      </div>

      <div>
        <Label htmlFor="ap-username">{t("Username", "የተጠቃሚ ስም")}</Label>
        <div className="relative">
          <AtSign className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="ap-username"
            name="username"
            value={username}
            onChange={(e) => setUsername(e.target.value.toLowerCase())}
            disabled={usernameLocked}
            className="pl-9"
            placeholder="admin"
          />
        </div>
        {usernameLocked && nextChange && (
          <p className="mt-1 text-xs text-muted-foreground">
            {t(
              `Usernames change once every ${USERNAME_COOLDOWN_DAYS} days. Yours unlocks on ${formatShortDate(new Date(nextChange).toISOString())}.`,
              `የተጠቃሚ ስም በ${USERNAME_COOLDOWN_DAYS} ቀናት አንድ ጊዜ ይቀየራል። የእርስዎ ${formatShortDate(new Date(nextChange).toISOString())} ይከፈታል።`,
            )}
          </p>
        )}
      </div>

      <div>
        <Label htmlFor="ap-phone">{t("Phone number", "ስልክ ቁጥር")}</Label>
        <PhoneInput id="ap-phone" defaultValue={profile.phone_number} />
      </div>

      <div>
        <Label htmlFor="ap-availability">{t("Availability", "ተገኝነት")}</Label>
        <Select
          id="ap-availability"
          name="availability"
          defaultValue={profile.availability ?? "available"}
        >
          <option value="available">{t("Available for duty", "ለስራ ዝግጁ")}</option>
          <option value="busy">{t("Busy right now", "በስራ ላይ")}</option>
          <option value="away">{t("Away", "የለሁም")}</option>
        </Select>
      </div>

      <div>
        <Label htmlFor="ap-bio">{t("Bio", "መግለጫ")}</Label>
        <Textarea
          id="ap-bio"
          name="bio"
          rows={3}
          maxLength={600}
          defaultValue={profile.bio ?? ""}
          placeholder={t(
            "A line or two about how you run the console.",
            "ኮንሶሉን እንዴት እንደሚያንቀሳቅሱ አንድ ወይም ሁለት መስመር።",
          )}
        />
      </div>

      <Button type="submit" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" /> : <Save />}
        {t("Save changes", "ለውጦችን አስቀምጥ")}
      </Button>

      {pickedFile && (
        <AvatarCropModal
          file={pickedFile}
          onCancel={() => setPickedFile(null)}
          onApply={applyCrop}
        />
      )}
    </form>
  );
}

function EmailTab({ email }: { email: string }) {
  const t = useT();
  const [state, formAction, pending] = useActionState(updateAdminEmail, INITIAL);

  return (
    <form action={formAction} className="grid gap-4">
      <StateNote state={state} />

      <div>
        <Label htmlFor="ap-email">{t("Sign in email", "የመግቢያ ኢሜይል")}</Label>
        <Input
          id="ap-email"
          name="email"
          type="email"
          defaultValue={email}
          required
        />
        <p className="mt-1 text-xs text-muted-foreground">
          {t(
            "We email a confirmation link to the new address. The change only takes effect once you open it, so keep using your current address until then.",
            "ወደ አዲሱ አድራሻ የማረጋገጫ ማገናኛ እንልካለን። ለውጡ የሚሰራው ሲከፍቱት ብቻ ነው፣ እስከዚያ ድረስ አሁን ያለውን አድራሻ ይጠቀሙ።",
          )}
        </p>
      </div>

      <Button type="submit" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" /> : <Mail />}
        {t("Send confirmation", "ማረጋገጫ ላክ")}
      </Button>
    </form>
  );
}

function PasswordTab() {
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
    <form ref={formRef} action={formAction} className="grid gap-4">
      <StateNote state={state} />

      <div>
        <Label htmlFor="ap-current">
          {t("Current password", "አሁን ያለው የይለፍ ቃል")}
        </Label>
        <Input
          id="ap-current"
          name="current_password"
          type="password"
          autoComplete="current-password"
          required
        />
      </div>

      <div>
        <Label htmlFor="ap-new">{t("New password", "አዲስ የይለፍ ቃል")}</Label>
        <Input
          id="ap-new"
          name="new_password"
          type="password"
          minLength={8}
          autoComplete="new-password"
          required
        />
      </div>

      <div>
        <Label htmlFor="ap-confirm">
          {t("Confirm new password", "አዲሱን የይለፍ ቃል ያረጋግጡ")}
        </Label>
        <Input
          id="ap-confirm"
          name="confirm_password"
          type="password"
          minLength={8}
          autoComplete="new-password"
          required
        />
      </div>

      <p className="text-xs text-muted-foreground">
        {t(
          "We ask for the current password so a borrowed session cannot take over an admin account.",
          "የተወሰደ ክፍለ ጊዜ የአስተዳዳሪ መለያን እንዳይቆጣጠር አሁን ያለውን የይለፍ ቃል እንጠይቃለን።",
        )}
      </p>

      <Button type="submit" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" /> : <KeyRound />}
        {t("Change password", "የይለፍ ቃል ይቀይሩ")}
      </Button>
    </form>
  );
}
