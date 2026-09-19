"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Star,
  ShieldCheck,
  Trophy,
  Save,
  Loader2,
  AlertCircle,
  Camera,
  AtSign,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard-shell";
import { StatCard } from "@/components/stat-card";
import { ProfileStories } from "@/components/profile-stories";
import { AvatarCropModal } from "@/components/avatar-crop";
import { PhoneInput } from "@/components/phone-input";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useSession } from "@/lib/auth";
import { useT } from "@/lib/i18n";
import { navForRole } from "@/lib/nav";
import { OperatorStatusBadge } from "@/components/status-badges";
import { initials as toInitials } from "@/lib/utils";
import { USERNAME_COOLDOWN_DAYS } from "@/lib/auth/username-shared";
import type { Profile, Story } from "@/types/database";
import { updateProfile, updateAvatar, type UpdateProfileState } from "./actions";

const INITIAL: UpdateProfileState = { ok: false };
const COOLDOWN_MS = USERNAME_COOLDOWN_DAYS * 24 * 60 * 60 * 1000;

export function ProfileForm({
  profile,
  stories,
}: {
  profile: Profile;
  stories: Story[];
}) {
  const t = useT();
  const { user: sessionUser } = useSession();
  const router = useRouter();
  const role = profile.role;
  const nav = navForRole(role);
  const roleLabel =
    role === "field_operator"
      ? t("Field operator", "የሜዳ አንቀሳቃሽ")
      : role === "admin"
        ? t("Admin", "አስተዳዳሪ")
        : t("Player", "ተጫዋች");

  const [state, formAction, pending] = useActionState(updateProfile, INITIAL);

  // Controlled only for the avatar initials + so the fields keep the user's
  // edits across a re-render; seeded from the real profile row.
  const [fullName, setFullName] = useState(profile.full_name);
  const [username, setUsername] = useState(profile.username ?? "");

  // --- Avatar: pick -> crop the part you want -> apply uploads it ----------
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [avatarUrl, setAvatarUrl] = useState(profile.avatar_url ?? null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [avatarBusy, startAvatar] = useTransition();

  const uploadCropped = (file: File) => {
    setCropFile(null);
    setAvatarError(null);
    startAvatar(async () => {
      const fd = new FormData();
      fd.append("avatar", file);
      const res = await updateAvatar(fd);
      if (res.ok && res.url) {
        setAvatarUrl(res.url);
        router.refresh();
      } else {
        setAvatarError(res.error ?? t("Upload failed.", "መጫን አልተሳካም።"));
      }
    });
  };

  // --- Username cooldown ---------------------------------------------------
  const changedAt = profile.username_changed_at
    ? new Date(profile.username_changed_at).getTime()
    : null;
  const nextChange = changedAt ? changedAt + COOLDOWN_MS : null;
  const usernameLocked = !!profile.username && !!nextChange && Date.now() < nextChange;

  const [showSaved, setShowSaved] = useState(false);
  useEffect(() => {
    if (state.ok) {
      setShowSaved(true);
      const id = setTimeout(() => setShowSaved(false), 2500);
      return () => clearTimeout(id);
    }
  }, [state]);

  const initials = toInitials(fullName);

  return (
    <DashboardShell
      title={t("My profile", "የእኔ መገለጫ")}
      description={t(
        "Your public football profile and reliability record.",
        "የእርስዎ ይፋዊ የእግር ኳስ መገለጫ እና የታማኝነት መዝገብ",
      )}
      nav={nav}
    >
      <div className="grid gap-8 lg:grid-cols-[1fr_1.4fr]">
        {/* Summary card */}
        <div className="space-y-4">
          <Card>
            <CardContent className="p-6 text-center">
              <div className="relative mx-auto h-20 w-20">
                {avatarUrl ? (
                  // Object-fit cover; supabase host is allowed but a plain img
                  // avoids next/image churn on freshly-uploaded URLs.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={avatarUrl}
                    alt={fullName}
                    className="h-20 w-20 rounded-full border-2 border-pitch/40 object-cover"
                  />
                ) : (
                  <div className="grid h-20 w-20 place-items-center rounded-full bg-pitch text-2xl font-extrabold text-white">
                    {initials}
                  </div>
                )}

                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) setCropFile(file);
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  disabled={avatarBusy}
                  onClick={() => avatarInputRef.current?.click()}
                  title={t("Change profile picture", "የመገለጫ ፎቶ ይቀይሩ")}
                  className="absolute -bottom-1 -right-1 grid h-8 w-8 place-items-center rounded-full border-2 border-background bg-pitch text-white shadow-md transition-transform hover:scale-105"
                >
                  {avatarBusy ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Camera className="h-4 w-4" />
                  )}
                </button>
              </div>

              {avatarError && (
                <p role="alert" className="mt-2 text-xs text-red-600 dark:text-red-400">
                  {avatarError}
                </p>
              )}

              <h2 className="mt-3 text-lg font-bold">{fullName}</h2>
              {profile.username && (
                <p className="mt-0.5 text-sm font-medium text-pitch">@{profile.username}</p>
              )}
              <div className="mt-2 flex flex-wrap justify-center gap-1.5">
                <Badge variant="muted">{roleLabel}</Badge>
                {role === "field_operator" && (
                  <OperatorStatusBadge status={profile.operator_status} />
                )}
              </div>
              {role === "field_operator" && profile.operator_sub_city && (
                <p className="mt-2 text-sm text-muted-foreground">
                  {t("Covers", "የሚሸፍኑት")} {profile.operator_sub_city}
                </p>
              )}
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 gap-4">
            <StatCard
              label={t("Rating", "ደረጃ")}
              value={profile.rating.toFixed(1)}
              icon={Star}
              hint={
                profile.rating_count > 0
                  ? t(
                      `From ${profile.rating_count} review${profile.rating_count > 1 ? "s" : ""}`,
                      `ከ${profile.rating_count} ግምገማ`,
                    )
                  : t("No reviews yet", "እስካሁን ግምገማ የለም")
              }
            />
            <StatCard
              label={t("Reliability score", "የታማኝነት ውጤት")}
              value={`${profile.reliability_score}%`}
              icon={ShieldCheck}
              hint={t("On-time attendance & payments", "በሰዓቱ መገኘት እና ክፍያዎች")}
            />
          </div>
        </div>

        {/* Edit form */}
        <Card>
          <CardContent className="p-6">
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <Trophy className="h-5 w-5 text-pitch" /> {t("Profile details", "የመገለጫ ዝርዝሮች")}
            </h2>

            <form action={formAction} className="mt-5 space-y-4">
              {state.error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{state.error}</span>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="name">{t("Full name", "ሙሉ ስም")}</Label>
                  <Input
                    id="name"
                    name="full_name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="phone">{t("Phone number", "ስልክ ቁጥር")}</Label>
                  <PhoneInput id="phone" defaultValue={profile.phone_number} />
                </div>
              </div>

              <div>
                <Label htmlFor="op-email">{t("Sign in email", "የመግቢያ ኢሜይል")}</Label>
                <Input id="op-email" value={sessionUser?.email ?? ""} disabled readOnly />
                <p className="mt-1 text-xs text-muted-foreground">
                  {t(
                    "Managed by the admin who registered you. Ask for a change from",
                    "ያስመዘገበዎት አስተዳዳሪ ያስተዳድረዋል። ለውጥ ለመጠየቅ",
                  )}{" "}
                  <Link
                    href="/dashboard/operator/reach-admin"
                    className="font-semibold text-pitch hover:underline"
                  >
                    {t("Reach admin", "አስተዳዳሪውን ያግኙ")}
                  </Link>
                  .
                </p>
              </div>

              <div>
                <Label htmlFor="username">{t("Username", "የተጠቃሚ ስም")}</Label>
                <div className="relative">
                  <AtSign className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="username"
                    name="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value.toLowerCase())}
                    disabled={usernameLocked}
                    className="pl-9"
                    autoComplete="off"
                    spellCheck={false}
                    placeholder={t("your.handle", "your.handle")}
                  />
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {usernameLocked && nextChange
                    ? t(
                        `Changed recently. You can change it again on ${new Date(nextChange).toLocaleDateString()}.`,
                        `በቅርቡ ተቀይሯል። በ${new Date(nextChange).toLocaleDateString()} እንደገና መቀየር ይችላሉ።`,
                      )
                    : t(
                        `Unique to you, and changeable once every ${USERNAME_COOLDOWN_DAYS} days.`,
                        `የእርስዎ ብቻ ነው፣ እና በየ${USERNAME_COOLDOWN_DAYS} ቀኑ አንዴ ብቻ ይቀየራል።`,
                      )}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <Button type="submit" disabled={pending}>
                  {pending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  {t("Save changes", "ለውጦችን አስቀምጥ")}
                </Button>
                {showSaved && (
                  <span className="text-sm font-medium text-pitch">
                    {t("Saved!", "ተቀምጧል!")}
                  </span>
                )}
              </div>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Stories: 24h, Instagram and Telegram style, owner only */}
      <div className="mt-8">
        <ProfileStories stories={stories} />
      </div>

      {cropFile && (
        <AvatarCropModal
          file={cropFile}
          onCancel={() => setCropFile(null)}
          onApply={uploadCropped}
        />
      )}
    </DashboardShell>
  );
}
