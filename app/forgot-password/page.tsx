"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertCircle, Loader2, MailCheck, KeyRound, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/client";
import { accountExistsForEmail } from "@/lib/auth/account-actions";
import { useT } from "@/lib/i18n";

type Step = "request" | "verify";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const t = useT();

  const [step, setStep] = useState<Step>("request");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [notRegistered, setNotRegistered] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function notConfigured() {
    setError(
      t(
        "Authentication isn't configured yet. Add your Supabase keys to continue.",
        "ማረጋገጫ ገና አልተዋቀረም። ለመቀጠል የ Supabase ቁልፎችዎን ያክሉ።",
      ),
    );
  }

  // Step 1: email the 6-digit recovery code.
  async function handleRequest(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotRegistered(false);

    const supabase = createClient();
    if (!supabase) return notConfigured();

    setLoading(true);

    // Never promise a code to an address that has no account: the visitor
    // would sit waiting for an email that is never coming.
    const lookup = await accountExistsForEmail(email);
    if (lookup.known && !lookup.exists) {
      setLoading(false);
      setNotRegistered(true);
      setError(
        t(
          "There is no Kuas Meda account for this email, so there is nothing to reset. Create an account first.",
          "ለዚህ ኢሜይል የ Kuas Meda መለያ የለም፣ ስለዚህ የሚስተካከል ነገር የለም። መጀመሪያ መለያ ይፍጠሩ።",
        ),
      );
      return;
    }

    const { error: reqError } = await supabase.auth.resetPasswordForEmail(
      email.trim(),
    );
    setLoading(false);

    if (reqError) {
      setError(reqError.message);
      return;
    }
    setStep("verify");
  }

  // Step 2: verify the code, then set the new password.
  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (password.length < 6) {
      setError(
        t(
          "Password must be at least 6 characters.",
          "የይለፍ ቃል ቢያንስ 6 ቁምፊዎች መሆን አለበት።",
        ),
      );
      return;
    }

    if (password !== confirmPassword) {
      setError(
        t(
          "The two passwords don't match. Type the same one in both boxes.",
          "ሁለቱ የይለፍ ቃላት አይመሳሰሉም። በሁለቱም ሳጥኖች ውስጥ አንድ አይነት ይጻፉ።",
        ),
      );
      return;
    }

    const supabase = createClient();
    if (!supabase) return notConfigured();

    setLoading(true);

    const { error: verifyError } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token: code.trim(),
      type: "recovery",
    });

    if (verifyError) {
      setLoading(false);
      setError(
        t(
          "That code is invalid or has expired. Request a new one.",
          "ኮዱ ልክ ያልሆነ ወይም ጊዜው ያለፈበት ነው። አዲስ ይጠይቁ።",
        ),
      );
      return;
    }

    // The OTP created a recovery session, so now set the new password.
    const { error: updateError } = await supabase.auth.updateUser({
      password,
    });

    setLoading(false);

    if (updateError) {
      setError(updateError.message);
      return;
    }

    // Signed in with the new password, so route to the right dashboard.
    router.replace("/dashboard");
    router.refresh();
  }

  return (
    <div className="container flex max-w-md flex-col justify-center py-16">
      <div className="mb-8 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-pitch-100 text-pitch-dark dark:bg-pitch/15 dark:text-pitch-light">
          {step === "request" ? (
            <KeyRound className="h-7 w-7" />
          ) : (
            <MailCheck className="h-7 w-7" />
          )}
        </span>
        <h1 className="mt-5 text-3xl font-extrabold tracking-tight">
          {step === "request"
            ? t("Reset your password", "የይለፍ ቃልዎን ዳግም ያስጀምሩ")
            : t("Enter the code", "ኮዱን ያስገቡ")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {step === "request"
            ? t(
                "Enter your email and we'll send you a 6-digit code to reset it.",
                "ኢሜይልዎን ያስገቡ እና ለማስጀመር የ6 አሃዝ ኮድ እንልክልዎታለን።",
              )
            : t(
                `We sent a 6-digit code to ${email}. Enter it below with your new password.`,
                `የ6 አሃዝ ኮድ ወደ ${email} ልከናል። ከአዲስ የይለፍ ቃልዎ ጋር ከታች ያስገቡ።`,
              )}
        </p>
      </div>

      <Card className="p-6">
        {error && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <span>{error}</span>
              {notRegistered && (
                <Link href="/signup" className="mt-1 block font-semibold underline">
                  {t("Create an account", "መለያ ይፍጠሩ")}
                </Link>
              )}
            </div>
          </div>
        )}

        {step === "request" ? (
          <form onSubmit={handleRequest} className="space-y-5" noValidate>
            <div>
              <Label htmlFor="email">{t("Email", "ኢሜይል")}</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </div>
            <Button type="submit" size="lg" className="w-full" disabled={loading}>
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {loading
                ? t("Sending…", "በመላክ ላይ…")
                : t("Send reset code", "የማስጀመሪያ ኮድ ላክ")}
            </Button>
          </form>
        ) : (
          <form onSubmit={handleVerify} className="space-y-5" noValidate>
            <div>
              <Label htmlFor="code">{t("6-digit code", "የ6 አሃዝ ኮድ")}</Label>
              <Input
                id="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="123456"
                className="tracking-[0.4em]"
              />
            </div>
            <div>
              <Label htmlFor="password">{t("New password", "አዲስ የይለፍ ቃል")}</Label>
              <Input
                id="password"
                type="password"
                autoComplete="new-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t("At least 6 characters", "ቢያንስ 6 ቁምፊዎች")}
              />
            </div>
            <div>
              <Label htmlFor="confirm-password">
                {t("Confirm new password", "አዲሱን የይለፍ ቃል ያረጋግጡ")}
              </Label>
              <Input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder={t("Type it again", "እንደገና ይጻፉት")}
              />
            </div>
            <Button type="submit" size="lg" className="w-full" disabled={loading}>
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {loading
                ? t("Updating…", "በማዘመን ላይ…")
                : t("Set new password", "አዲስ የይለፍ ቃል አዘጋጅ")}
            </Button>
            <button
              type="button"
              onClick={() => {
                setStep("request");
                setCode("");
                setPassword("");
                setConfirmPassword("");
                setError(null);
              }}
              className="flex w-full items-center justify-center gap-1 text-sm text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="h-4 w-4" />
              {t("Use a different email", "የተለየ ኢሜይል ይጠቀሙ")}
            </button>
          </form>
        )}
      </Card>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        {t("Remembered it?", "አስታወሱት?")}{" "}
        <Link
          href="/login"
          className="font-semibold text-pitch hover:underline active:underline"
        >
          {t("Back to log in", "ወደ መግቢያ ተመለስ")}
        </Link>
      </p>
    </div>
  );
}
