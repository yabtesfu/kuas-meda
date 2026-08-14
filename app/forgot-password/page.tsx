"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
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
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  // Live countdown for the resend cooldown (self-rescheduling; stops at 0).
  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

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
    setInfo(null);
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

    const res = await sendCode();
    setLoading(false);

    if (res.ok) {
      setCooldown(60);
      setStep("verify");
      setInfo(
        t(
          "Code sent. Check your inbox — and your spam / Promotions folder.",
          "ኮድ ተልኳል። የገቢ መልእክት ሳጥንዎን — እና አይፈለጌ / ማስተዋወቂያ አቃፊዎን ይመልከቱ።",
        ),
      );
      return;
    }
    if (res.rateLimited) {
      // A code was almost certainly just sent; move to the verify step so the
      // user can enter it instead of being stuck retrying a rate-limited send.
      setCooldown(res.seconds && res.seconds > 0 ? res.seconds : 60);
      setStep("verify");
      setInfo(
        t(
          "You requested a code recently. Check your inbox and spam, then enter it below — you can resend once the timer ends.",
          "በቅርቡ ኮድ ጠይቀዋል። የገቢ መልእክት ሳጥንዎን እና አይፈለጌዎን ይመልከቱ፣ ከዚያ ከታች ያስገቡ — ሰዓቱ ሲያልቅ እንደገና መላክ ይችላሉ።",
        ),
      );
      return;
    }
    setError(
      res.message ||
        t(
          "We couldn't send the code. Please try again.",
          "ኮዱን መላክ አልቻልንም። እባክዎ እንደገና ይሞክሩ።",
        ),
    );
  }

  // Shared sender for the initial request and the "Resend code" action.
  async function sendCode(): Promise<{
    ok: boolean;
    rateLimited?: boolean;
    seconds?: number;
    message?: string;
  }> {
    const supabase = createClient();
    if (!supabase) {
      notConfigured();
      return { ok: false };
    }
    const { error: reqError } = await supabase.auth.resetPasswordForEmail(
      email.trim(),
    );
    if (!reqError) return { ok: true };

    const status = (reqError as { status?: number }).status;
    const message = reqError.message || "";
    const secMatch = message.match(/(\d+)\s*second/i);
    const rateLimited =
      status === 429 || /you can only request|rate limit/i.test(message);
    return {
      ok: false,
      rateLimited,
      seconds: secMatch ? Number(secMatch[1]) : undefined,
      message,
    };
  }

  async function handleResend() {
    if (cooldown > 0 || loading) return;
    setError(null);
    setInfo(null);
    setLoading(true);
    const res = await sendCode();
    setLoading(false);

    if (res.ok) {
      setCooldown(60);
      setInfo(
        t(
          "New code sent. Check your inbox and spam.",
          "አዲስ ኮድ ተልኳል። የገቢ መልእክት ሳጥንዎን እና አይፈለጌዎን ይመልከቱ።",
        ),
      );
      return;
    }
    if (res.rateLimited) {
      setCooldown(res.seconds && res.seconds > 0 ? res.seconds : 60);
      setInfo(
        t(
          "Please wait for the timer before requesting another code.",
          "ሌላ ኮድ ከመጠየቅዎ በፊት ሰዓቱን ይጠብቁ።",
        ),
      );
      return;
    }
    setError(
      res.message ||
        t(
          "We couldn't resend the code. Please try again.",
          "ኮዱን እንደገና መላክ አልቻልንም። እባክዎ እንደገና ይሞክሩ።",
        ),
    );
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

        {info && !error && (
          <div className="mb-5 flex items-start gap-2 rounded-lg border border-sky-200 bg-sky-50 p-3 text-sm text-sky-800 dark:border-sky-900/50 dark:bg-sky-950/40 dark:text-sky-200">
            <MailCheck className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{info}</span>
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
            <Button
              type="submit"
              size="lg"
              className="w-full"
              disabled={loading || cooldown > 0}
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {loading
                ? t("Sending…", "በመላክ ላይ…")
                : cooldown > 0
                  ? t(`Wait ${cooldown}s to resend`, `ለመላክ ${cooldown} ሰከንድ ይጠብቁ`)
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
            <div className="flex items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={handleResend}
                disabled={loading || cooldown > 0}
                className="text-sm font-semibold text-pitch hover:underline disabled:cursor-not-allowed disabled:text-muted-foreground disabled:no-underline"
              >
                {cooldown > 0
                  ? t(`Resend in ${cooldown}s`, `በ${cooldown} ሰከንድ እንደገና ላክ`)
                  : t("Resend code", "ኮዱን እንደገና ላክ")}
              </button>
              <button
                type="button"
                onClick={() => {
                  setStep("request");
                  setCode("");
                  setPassword("");
                  setConfirmPassword("");
                  setError(null);
                  setInfo(null);
                }}
                className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="h-4 w-4" />
                {t("Use a different email", "የተለየ ኢሜይል ይጠቀሙ")}
              </button>
            </div>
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
