"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, Loader2, X } from "lucide-react";
import { AvatarCropModal } from "@/components/avatar-crop";
import { ChangeEmailModal } from "@/components/player/change-email-modal";
import { useSession } from "@/lib/auth";
import { useT } from "@/lib/i18n";
import { cn, initials as toInitials } from "@/lib/utils";
import { USERNAME_COOLDOWN_DAYS } from "@/lib/auth/username-shared";
import { PHONE_COUNTRIES, normalizeLocalNumber, splitPhone } from "@/lib/phone-codes";
import { shrinkImage } from "@/lib/images";
import {
  changePassword,
  deleteOwnAccount,
  updateAvatar,
  updateCover,
  updateProfile,
} from "@/app/profile/actions";
import type { Profile } from "@/types/database";

const COOLDOWN_MS = USERNAME_COOLDOWN_DAYS * 24 * 60 * 60 * 1000;
/** How long the delete button stays armed after the first press. */
const ARMED_MS = 3500;

export function EditProfileModal({
  profile,
  onClose,
  section,
}: {
  profile: Profile;
  onClose?: () => void;
  /** Drawn inside Settings instead of a dialog: the profile fields, or the privacy switches alone. */
  section?: "profile" | "privacy";
}) {
  const [saved, setSaved] = useState(false);
  const t = useT();
  const router = useRouter();
  const phone = splitPhone(profile.phone_number);
  const { user: sessionUser } = useSession();

  const [name, setName] = useState(profile.full_name);
  const [username, setUsername] = useState(profile.username ?? "");
  const [code, setCode] = useState(phone.code);
  const [local, setLocal] = useState(phone.local);
  const [bio, setBio] = useState(profile.bio ?? "");
  const [isPrivate, setIsPrivate] = useState(profile.is_private ?? false);
  const [findable, setFindable] = useState(profile.find_by_contact ?? true);
  const [emailOpen, setEmailOpen] = useState(false);
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();

  const [avatarUrl, setAvatarUrl] = useState(profile.avatar_url ?? null);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [avatarBusy, startAvatar] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  const [coverUrl, setCoverUrl] = useState(profile.cover_url ?? null);
  const [coverBusy, startCover] = useTransition();
  const coverRef = useRef<HTMLInputElement>(null);

  const [armed, setArmed] = useState(false);
  const [deleting, startDelete] = useTransition();

  // The armed state disarms itself; clean it up so an unmount cannot set state.
  useEffect(() => {
    if (!armed) return;
    const id = window.setTimeout(() => setArmed(false), ARMED_MS);
    return () => window.clearTimeout(id);
  }, [armed]);

  const changedAt = profile.username_changed_at
    ? new Date(profile.username_changed_at).getTime()
    : null;
  const nextChange = changedAt ? changedAt + COOLDOWN_MS : null;
  const usernameLocked = !!profile.username && !!nextChange && Date.now() < nextChange;
  const pwMismatch = pw2.length > 0 && pw !== pw2;

  const save = () => {
    if (pwMismatch) return;
    setError(null);
    startSaving(async () => {
      const fd = new FormData();
      fd.set("full_name", name.trim());
      fd.set("username", username.trim());
      fd.set("phone_number", local ? `+${code}${local}` : "");
      fd.set("bio", bio.trim());
      if (isPrivate) fd.set("is_private", "on");
      fd.set("find_by_contact", findable ? "on" : "off");
      const res = await updateProfile({ ok: false }, fd);
      if (!res.ok) {
        setError(res.error ?? t("Could not save."));
        return;
      }
      if (pw) {
        const pf = new FormData();
        pf.set("password", pw);
        pf.set("confirm", pw2);
        const pres = await changePassword(pf);
        if (!pres.ok) {
          setError(pres.error ?? t("Could not change the password."));
          return;
        }
      }
      router.refresh();
      if (section) setSaved(true);
      else onClose?.();
    });
  };

  const uploadCover = (file: File | undefined) => {
    if (!file) return;
    setError(null);
    startCover(async () => {
      const fd = new FormData();
      fd.append("cover", await shrinkImage(file, 2400));
      const res = await updateCover(fd);
      if (res.ok && res.url) {
        setCoverUrl(res.url);
        router.refresh();
      } else {
        setError(res.error ?? t("Upload failed."));
      }
    });
  };

  const removeAccount = () => {
    if (!armed) {
      setArmed(true);
      return;
    }
    setArmed(false);
    setError(null);
    startDelete(async () => {
      const res = await deleteOwnAccount();
      if (res.ok) {
        router.replace("/");
        router.refresh();
      } else {
        setError(res.error ?? t("Could not close the account."));
      }
    });
  };

  const uploadCropped = (file: File) => {
    setCropFile(null);
    startAvatar(async () => {
      const fd = new FormData();
      fd.append("avatar", file);
      const res = await updateAvatar(fd);
      if (res.ok && res.url) {
        setAvatarUrl(res.url);
        router.refresh();
      } else {
        setError(res.error ?? t("Upload failed."));
      }
    });
  };

  return (
    <div className={section ? "pk-setform" : "pk-modal"} {...(section ? {} : { role: "dialog", "aria-modal": true })}>
      <div className={section ? "pk-setform__box" : "pk-modal__box"}>
        {!section && (
        <div className="pk-modal__head">
          <div>
            <h2 className="pk-modal__title">{t("Edit profile")}</h2>
            <p className="pk-modal__sub">
              {t("Changes apply to new applications right away.")}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label={t("Close")} className="pk-modal__close">
            <X className="h-[15px] w-[15px]" />
          </button>
        </div>
        )}

        {section !== "privacy" && (
        <div className="pk-modal__photo">
          <span className="pk-modal__avatar">
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatarUrl} alt="" />
            ) : (
              toInitials(name || profile.full_name)
            )}
          </span>
          <div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) setCropFile(f);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              disabled={avatarBusy}
              onClick={() => fileRef.current?.click()}
              className="pk-btn pk-btn--secondary pk-btn--sm"
            >
              {avatarBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {t("Change photo")}
            </button>
            <p className="pk-help">{t("JPG or PNG, up to 4 MB.")}</p>
          </div>
        </div>
        )}

        {error && <p className="pk-alert mb-3">{error}</p>}

        <div className="pk-form">
          {section !== "privacy" && (
          <>
          <div>
            <label className="pk-label">{t("Cover photo")}</label>
            <input
              ref={coverRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                uploadCover(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              disabled={coverBusy}
              onClick={() => coverRef.current?.click()}
              className="pk-coverslot"
              aria-label={t("Change cover photo")}
            >
              {coverUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={coverUrl} alt="" />
              )}
              <span className="pk-coverslot__cue">
                {coverBusy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ImagePlus className="h-3.5 w-3.5" />
                )}
                {coverUrl
                  ? t("Replace cover photo")
                  : t("Choose a cover photo")}
              </span>
            </button>
            <p className="pk-help">
              {t(
                "Shows on your profile and overview banners.",
              )}
            </p>
          </div>
          <div>
            <label className="pk-label" htmlFor="ed-name">
              {t("Full name")}
            </label>
            <input id="ed-name" className="pk-input" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <label className="pk-label" htmlFor="ed-user">
              {t("Username")}
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-[0.8rem] top-1/2 -translate-y-1/2 font-semibold text-[var(--pk-faint)]">
                @
              </span>
              <input
                id="ed-user"
                className="pk-input"
                style={{ paddingLeft: "2rem" }}
                value={username}
                disabled={usernameLocked}
                onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9._]/g, ""))}
              />
            </div>
            <p className="pk-help">
              {usernameLocked && nextChange
                ? t(
                    `Changed recently. You can change it again on ${new Date(nextChange).toLocaleDateString()}.`,
                  )
                : t(
                    `Unique to you. Changeable once every ${USERNAME_COOLDOWN_DAYS} days.`,
                  )}
            </p>
          </div>
          <div>
            <label className="pk-label" htmlFor="ed-phone">
              {t("Phone number")}
            </label>
            <div className="flex gap-2">
              <select
                aria-label={t("Country code")}
                className="pk-input pk-input--code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              >
                {PHONE_COUNTRIES.map((c) => (
                  <option key={`${c.code}-${c.name}`} value={c.code}>
                    {c.flag} +{c.code}
                  </option>
                ))}
              </select>
              <input
                id="ed-phone"
                className="pk-input"
                style={{ flex: 1 }}
                inputMode="numeric"
                value={local}
                onChange={(e) => setLocal(normalizeLocalNumber(e.target.value))}
                placeholder="966331110"
              />
            </div>
            <p className="pk-help">
              {t("Digits only. A leading 0 is dropped automatically.")}
            </p>
          </div>

          <div>
            <label className="pk-label" htmlFor="ed-bio">
              {t("Bio")}
            </label>
            <textarea
              id="ed-bio"
              className="pk-input pk-input--area"
              rows={3}
              maxLength={160}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder={t("Striker on Sundays, keeper when nobody else will.")}
            />
            <p className="pk-help">{t(`${bio.length} of 160`)}</p>
          </div>
          </>
          )}

          {section !== "profile" && (
          <div className="pk-form__section">
            <p className="pk-form__eyebrow">{t("Privacy")}</p>
            <div className="pk-switchrow">
              <span className="min-w-0">
                <span className="pk-switchrow__label" id="ed-private-label">{t("Private profile")}</span>
                <span className="pk-help">
                  {t(
                    "Only friends see your stories, games and stats. Your name, photo, skill and ratings stay visible where you appear.",
                  )}
                </span>
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={isPrivate}
                aria-labelledby="ed-private-label"
                className={cn("pk-switch", isPrivate && "is-on")}
                onClick={() => setIsPrivate((v) => !v)}
              >
                <span className="pk-switch__knob" />
              </button>
            </div>
            <div className="pk-switchrow">
              <span className="min-w-0">
                <span className="pk-switchrow__label" id="ed-findable-label">{t("Found by phone or email")}</span>
                <span className="pk-help">
                  {t("People who already have your exact number or email can find you in My network. Nobody can browse numbers.")}
                </span>
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={findable}
                aria-labelledby="ed-findable-label"
                className={cn("pk-switch", findable && "is-on")}
                onClick={() => setFindable((v) => !v)}
              >
                <span className="pk-switch__knob" />
              </button>
            </div>
          </div>
          )}

          {section !== "privacy" && (
          <div className="pk-form__section">
            <p className="pk-form__eyebrow">{t("Security")}</p>
            <div>
              <label className="pk-label" htmlFor="ed-email">
                {t("Email")}
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="ed-email"
                  className="pk-input"
                  style={{ flex: 1 }}
                  value={sessionUser?.email ?? ""}
                  disabled
                  readOnly
                />
                <button
                  type="button"
                  onClick={() => setEmailOpen(true)}
                  className="pk-btn pk-btn--secondary pk-btn--sm"
                  style={{ whiteSpace: "nowrap" }}
                >
                  {t("Change email")}
                </button>
              </div>
              <p className="pk-help">
                {t(
                  "Changing it confirms your password first, then a link from the new inbox.",
                )}
              </p>
            </div>
            <div>
              <label className="pk-label" htmlFor="ed-pw">
                {t("New password")}
              </label>
              <input
                id="ed-pw"
                className="pk-input"
                type="password"
                value={pw}
                onChange={(e) => setPw(e.target.value)}
                placeholder="••••••••"
                autoComplete="new-password"
              />
            </div>
            <div>
              <label className="pk-label" htmlFor="ed-pw2">
                {t("Confirm password")}
              </label>
              <input
                id="ed-pw2"
                className="pk-input"
                type="password"
                value={pw2}
                onChange={(e) => setPw2(e.target.value)}
                placeholder="••••••••"
                autoComplete="new-password"
              />
              {pwMismatch && (
                <p className="pk-help pk-help--error">{t("Passwords do not match.")}</p>
              )}
            </div>
          </div>
          )}
        </div>

        {section !== "privacy" && (
        <div className="pk-danger">
          <p className="pk-danger__eyebrow">{t("Danger zone")}</p>
          <div className="pk-danger__row">
            <button
              type="button"
              onClick={removeAccount}
              disabled={deleting}
              className={`pk-danger__btn ${armed ? "is-armed" : ""}`}
            >
              {deleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {armed
                ? t("Press again to confirm")
                : t("Delete account")}
            </button>
            <p className="pk-danger__hint">
              {t(
                "Permanently removes your profile, match history, and reliability record. Any due you still owe has to be settled first.",
              )}
            </p>
          </div>
        </div>
        )}

        <div className="pk-modal__foot">
          {section ? (
            <span className="pk-setform__saved" role="status">
              {saved ? t("Saved") : ""}
            </span>
          ) : (
            <button type="button" onClick={onClose} className="pk-btn pk-btn--secondary">
              {t("Cancel")}
            </button>
          )}
          <button
            type="button"
            onClick={save}
            disabled={saving || deleting || pwMismatch}
            className="pk-btn pk-btn--primary"
            style={{ boxShadow: "0 8px 24px -8px rgba(22,163,74,.6)" }}
          >
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {t("Save changes")}
          </button>
        </div>
      </div>

      {cropFile && (
        <AvatarCropModal file={cropFile} onCancel={() => setCropFile(null)} onApply={uploadCropped} />
      )}
      {emailOpen && (
        <ChangeEmailModal currentEmail={sessionUser?.email ?? ""} onClose={() => setEmailOpen(false)} />
      )}
    </div>
  );
}
