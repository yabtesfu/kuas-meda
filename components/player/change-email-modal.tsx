"use client";

// ---------------------------------------------------------------------------
// ChangeEmailModal - the "Change email" dialog off the Edit profile screen.
//
// Two beats: the new address plus proof it is really them (their password,
// and the authenticator code when the account has one enrolled), then a
// confirmation notice. Nothing switches here; Supabase mails a link and the
// sign in email moves only after it is clicked from the new inbox.
// ---------------------------------------------------------------------------

import { useEffect, useState, useTransition } from "react";
import { Loader2, MailCheck, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useT } from "@/lib/i18n";
import { changeEmail } from "@/app/profile/actions";

export function ChangeEmailModal({
  currentEmail,
  onClose,
}: {
  currentEmail: string;
  onClose: () => void;
}) {
  const t = useT();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [totpId, setTotpId] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, startSending] = useTransition();

  // Only accounts with a verified authenticator get the code field.
  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;
    supabase.auth.mfa.listFactors().then(({ data }) => {
      const factor = (data?.totp ?? []).find((f) => f.status === "verified");
      setTotpId(factor?.id ?? null);
    });
  }, []);

  const submit = () => {
    setError(null);
    const next = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next)) {
      setError(t("Enter a valid email address.", "ትክክለኛ ኢሜይል ያስገቡ።"));
      return;
    }
    if (next === currentEmail.toLowerCase()) {
      setError(
        t(
          "That is already the email on this account. Enter a different one.",
          "ያ አስቀድሞ የዚህ መለያ ኢሜይል ነው። ሌላ ያስገቡ።",
        ),
      );
      return;
    }
    if (!password) {
      setError(t("Enter your password to confirm it is you.", "እርስዎ መሆንዎን ለማረጋገጥ የይለፍ ቃልዎን ያስገቡ።"));
      return;
    }
    if (totpId && code.replace(/\D/g, "").length < 6) {
      setError(t("Enter the 6 digit code from your authenticator app.", "ከማረጋገጫ መተግበሪያዎ ያለውን ባለ 6 አሃዝ ኮድ ያስገቡ።"));
      return;
    }

    startSending(async () => {
      // The authenticator code is proven first; it raises this session to
      // AAL2, which the server action then checks before sending anything.
      if (totpId) {
        const supabase = createClient();
        const { error: mfaError } = supabase
          ? await supabase.auth.mfa.challengeAndVerify({
              factorId: totpId,
              code: code.replace(/\D/g, ""),
            })
          : { error: new Error("unavailable") };
        if (mfaError) {
          setError(
            t(
              "That code did not match. Use the current code from your authenticator app.",
              "ያ ኮድ አልተዛመደም። ከማረጋገጫ መተግበሪያዎ ያለውን የአሁኑን ኮድ ይጠቀሙ።",
            ),
          );
          return;
        }
      }

      const fd = new FormData();
      fd.set("email", next);
      fd.set("password", password);
      const res = await changeEmail(fd);
      if (!res.ok) {
        setError(res.error ?? t("Could not start the email change.", "የኢሜይል መቀየር መጀመር አልተቻለም።"));
        return;
      }
      setSentTo(next);
    });
  };

  return (
    <div className="pk-modal" role="dialog" aria-modal="true">
      <div className="pk-modal__box" style={{ maxWidth: "26rem" }}>
        <div className="pk-modal__head">
          <div>
            <h2 className="pk-modal__title">{t("Change email", "ኢሜይል ይቀይሩ")}</h2>
            <p className="pk-modal__sub">
              {sentTo
                ? t("One more step, from your new inbox.", "አንድ የቀረ እርምጃ፣ ከአዲሱ የገቢ ሳጥንዎ።")
                : t(`Signed in as ${currentEmail}`, `እንደ ${currentEmail} ገብተዋል`)}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label={t("Close", "ዝጋ")} className="pk-modal__close">
            <X className="h-[15px] w-[15px]" />
          </button>
        </div>

        {sentTo ? (
          <div className="pk-form">
            <div className="pk-mailwait">
              <MailCheck className="h-6 w-6 shrink-0" />
              <p className="m-0">
                {t(
                  `Confirmation sent to ${sentTo}. Open that inbox and tap the link; your sign in email switches only after that. Until then, keep using ${currentEmail}.`,
                  `ማረጋገጫ ወደ ${sentTo} ተልኳል። ያንን የገቢ ሳጥን ከፍተው አገናኙን ይንኩ፤ የመግቢያ ኢሜይልዎ ከዚያ በኋላ ብቻ ይቀየራል። እስከዚያው ${currentEmail} ን መጠቀም ይቀጥሉ።`,
                )}
              </p>
            </div>
            <div className="pk-modal__foot" style={{ marginTop: 0 }}>
              <button type="button" onClick={onClose} className="pk-btn pk-btn--primary" style={{ width: "100%" }}>
                {t("Done", "ጨርሻለሁ")}
              </button>
            </div>
          </div>
        ) : (
          <div className="pk-form">
            {error && <p className="pk-alert">{error}</p>}
            <div>
              <label className="pk-label" htmlFor="ce-email">
                {t("New email", "አዲስ ኢሜይል")}
              </label>
              <input
                id="ce-email"
                className="pk-input"
                type="email"
                autoComplete="email"
                autoFocus
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t("you@example.com", "you@example.com")}
              />
              <p className="pk-help">
                {t(
                  "A confirmation link goes there first. Nothing switches until you click it.",
                  "የማረጋገጫ አገናኝ በመጀመሪያ ወደዚያ ይላካል። እስኪጫኑት ድረስ ምንም አይቀየርም።",
                )}
              </p>
            </div>
            <div>
              <label className="pk-label" htmlFor="ce-pw">
                {t("Your password", "የይለፍ ቃልዎ")}
              </label>
              <input
                id="ce-pw"
                className="pk-input"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
              <p className="pk-help">{t("Just to confirm it is really you.", "እርስዎ መሆንዎን ለማረጋገጥ ብቻ።")}</p>
            </div>
            {totpId && (
              <div>
                <label className="pk-label" htmlFor="ce-code">
                  {t("Authenticator code", "የማረጋገጫ መተግበሪያ ኮድ")}
                </label>
                <input
                  id="ce-code"
                  className="pk-input"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                  placeholder="123456"
                />
                <p className="pk-help">
                  {t("This account has two step verification, so the code is needed too.", "ይህ መለያ ባለ ሁለት እርምጃ ማረጋገጫ አለው፣ ስለዚህ ኮዱም ያስፈልጋል።")}
                </p>
              </div>
            )}
            <div className="pk-modal__foot" style={{ marginTop: 0 }}>
              <button type="button" onClick={onClose} className="pk-btn pk-btn--secondary">
                {t("Cancel", "ይቅር")}
              </button>
              <button
                type="button"
                onClick={submit}
                disabled={sending}
                className="pk-btn pk-btn--primary"
              >
                {sending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {t("Send confirmation", "ማረጋገጫ ላክ")}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
