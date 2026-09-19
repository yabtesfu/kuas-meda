"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AlertCircle, AtSign, Check, Loader2, MailCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { GoogleSignIn } from "@/components/google-sign-in";
import { PasswordInput } from "@/components/password-input";
import { createClient } from "@/lib/supabase/client";
import { dashboardPathForRole, PUBLIC_SIGNUP_ROLE } from "@/lib/auth/roles";
import { checkUsernameAvailable } from "@/lib/auth/username";
import {
  normalizeUsername,
  usernameFormatError,
  USERNAME_MAX,
} from "@/lib/auth/username-shared";
import { passwordPolicyOk } from "@/lib/auth/password-policy";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type UsernameState = "idle" | "checking" | "free" | "taken" | "invalid";

/**
 * Public signup: players only.
 *
 * Field operator and admin accounts are never self-served: an admin creates the
 * operator's login from the admin dashboard and approves it. The database
 * agrees (the profiles_enforce_role trigger forces any self-created profile to
 * 'player'), so there is nothing to hide-but-still-reachable here.
 */
export default function SignupPage() {
  const t = useT();
  const role = PUBLIC_SIGNUP_ROLE;
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [usernameState, setUsernameState] = useState<UsernameState>("idle");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
  const [resent, setResent] = useState(false);
  const checkSeq = useRef(0);

  // Live availability: debounce while typing, then ask the server. A stale
  // response (user kept typing) is ignored via the sequence counter.
  useEffect(() => {
    const raw = username.trim();
    if (!raw) {
      setUsernameState("idle");
      return;
    }
    if (usernameFormatError(raw)) {
      setUsernameState("invalid");
      return;
    }
    setUsernameState("checking");
    const seq = ++checkSeq.current;
    const timer = setTimeout(async () => {
      const result = await checkUsernameAvailable(raw);
      if (checkSeq.current !== seq) return;
      setUsernameState(result.ok ? "free" : result.reason === "taken" ? "taken" : "invalid");
    }, 450);
    return () => clearTimeout(timer);
  }, [username]);

  async function handleResend() {
    const supabase = createClient();
    if (!supabase || !submittedEmail) return;
    const next = dashboardPathForRole(role);
    await supabase.auth.resend({
      type: "signup",
      email: submittedEmail,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
      },
    });
    setResent(true);
  }

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const cleanUsername = normalizeUsername(username);
    if (usernameFormatError(cleanUsername)) {
      setError(
        t(
          "Pick a username of 3-20 characters: letters, numbers, dots or underscores.",
          "ከ3-20 ቁምፊዎች ያለው የተጠቃሚ ስም ይምረጡ፦ ፊደላት፣ ቁጥሮች፣ ነጥቦች ወይም ከስር መስመሮች።",
        ),
      );
      return;
    }

    if (!passwordPolicyOk(password)) {
      setError(
        t(
          "Your password doesn't meet all the requirements below yet.",
          "የይለፍ ቃልዎ ከታች ያሉትን መስፈርቶች በሙሉ ገና አላሟላም።",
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
    if (!supabase) {
      setError(
        t(
          "Authentication isn't configured yet. Add your Supabase keys to continue.",
          "ማረጋገጫ ገና አልተዋቀረም። ለመቀጠል የ Supabase ቁልፎችዎን ያክሉ።",
        ),
      );
      return;
    }

    setLoading(true);

    // Final authoritative availability check right before creating the account.
    const availability = await checkUsernameAvailable(cleanUsername);
    if (!availability.ok) {
      setLoading(false);
      setUsernameState(availability.reason === "taken" ? "taken" : "invalid");
      setError(
        availability.reason === "taken"
          ? t("This username exists. Change it.", "ይህ የተጠቃሚ ስም አለ። ይቀይሩት።")
          : t("That username can't be used.", "ያ የተጠቃሚ ስም መጠቀም አይቻልም።"),
      );
      return;
    }

    const trimmedEmail = email.trim();
    const next = dashboardPathForRole(role);
    const emailRedirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

    const { data, error: signUpError } = await supabase.auth.signUp({
      email: trimmedEmail,
      password,
      options: {
        emailRedirectTo,
        // Read back in /auth/callback to create the profile row (explicit
        // insert, see supabase/schema.sql; the DB trigger was removed).
        data: {
          full_name: fullName.trim(),
          username: cleanUsername,
          role,
          skill_level: "intermediate",
        },
      },
    });

    setLoading(false);

    if (signUpError) {
      setError(
        signUpError.message ||
          t("Could not create your account.", "መለያዎን መፍጠር አልተቻለም።"),
      );
      return;
    }

    // Already-registered email: Supabase returns an obfuscated user with no
    // identities and sends NO email. Say so instead of a false "check inbox".
    if (data.user && data.user.identities && data.user.identities.length === 0) {
      setError(
        t(
          "This email already has an account. Try logging in, or reset your password.",
          "ይህ ኢሜይል አስቀድሞ መለያ አለው። ይግቡ ወይም የይለፍ ቃልዎን ዳግም ያስጀምሩ።",
        ),
      );
      return;
    }

    // A session here means Supabase's "Confirm email" setting is OFF, signUp
    // logged the user in WITHOUT verifying they own this address. Refuse it:
    // sign back out immediately so nobody gets into an account on an email that
    // may not be theirs. Fix: enable Authentication → Providers → Email →
    // "Confirm email" in the Supabase dashboard.
    if (data.session) {
      await supabase.auth.signOut();
      setError(
        t(
          "Email confirmation is turned off on the server, so we can't verify this address. Please contact the Kuas Meda team before continuing.",
          "በአገልጋዩ ላይ የኢሜይል ማረጋገጫ ጠፍቷል፣ ስለዚህ ይህን አድራሻ ማረጋገጥ አልቻልንም። ከመቀጠልዎ በፊት እባክዎ የ Kuas Meda ቡድንን ያነጋግሩ።",
        ),
      );
      return;
    }

    // Confirmation is on, the confirmation email/link is on its way.
    setSubmittedEmail(trimmedEmail);
  }

  if (submittedEmail) {
    return (
      <div className="kx-canvas-light">
        <div className="container flex min-h-[72vh] max-w-md flex-col justify-center py-16 sm:py-24">
          <div className="mb-8 text-center">
            <span className="kx-eyebrow">
              {t("Almost there", "ተቃርበዋል")}
            </span>
            <h1 className="kx-display mt-5">
              {t("Check your email", "ኢሜይልዎን ያረጋግጡ")}
            </h1>
          </div>

          <Card className="p-6 text-center sm:p-8">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-pitch-100 text-pitch-dark dark:bg-pitch/15 dark:text-pitch-light">
              <MailCheck className="h-7 w-7" />
            </span>
            <p className="mt-5 text-sm text-muted-foreground">
              {t(
                `We sent a confirmation link to ${submittedEmail}. Click it to activate your account and finish signing in.`,
                `የማረጋገጫ አገናኝ ወደ ${submittedEmail} ልከናል። መለያዎን ለማንቃት እና መግባትዎን ለማጠናቀቅ ይጫኑት።`,
              )}
            </p>
            <p className="mt-6 text-sm text-muted-foreground">
              {t("Didn't get it? Check spam, or", "አልደረሰዎትም? ስፓም ይመልከቱ ወይም")}{" "}
              <button
                type="button"
                onClick={handleResend}
                disabled={resent}
                className="font-semibold text-pitch hover:underline active:underline disabled:opacity-60 disabled:no-underline"
              >
                {resent
                  ? t("email resent ✓", "ኢሜይል እንደገና ተልኳል ✓")
                  : t("resend the email", "ኢሜይሉን እንደገና ላክ")}
              </button>
            </p>
          </Card>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            {t("Already confirmed?", "አረጋግጠዋል?")}{" "}
            <Link
              href="/login"
              className="font-semibold text-pitch hover:underline active:underline"
            >
              {t("Log in", "ይግቡ")}
            </Link>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="kx-canvas-light">
      <div className="container flex min-h-[72vh] max-w-lg flex-col justify-center py-16 sm:py-24">
        <div className="mb-8 text-center">
          <span className="kx-eyebrow">{t("Players", "ተጫዋቾች")}</span>
          <h1 className="kx-display mt-5">
            {t("Create your player account", "የተጫዋች መለያዎን ይፍጠሩ")}
          </h1>
          <p className="kx-lead mx-auto mt-4 max-w-md">
            {t(
              "Find pitches near you, join open groups, and keep your games running.",
              "በአቅራቢያዎ ያሉ ሜዳዎችን ያግኙ፣ ክፍት ቡድኖችን ይቀላቀሉ፣ ጨዋታዎችዎንም ይቀጥሉ።",
            )}
          </p>
        </div>

        <Card className="p-6 sm:p-8">
        <form onSubmit={handleSignup} className="space-y-5" noValidate>
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <GoogleSignIn disabled={loading} onError={setError} />
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            {t("or", "ወይም")}
            <span className="h-px flex-1 bg-border" />
          </div>

          <div>
            <Label htmlFor="name">{t("Full name", "ሙሉ ስም")}</Label>
            <Input
              id="name"
              name="name"
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder={t("e.g. Abel Tesfaye", "ለምሳሌ አቤል ተስፋዬ")}
              required
            />
          </div>

          <div>
            <Label htmlFor="username">{t("Username", "የተጠቃሚ ስም")}</Label>
            <div className="relative">
              <AtSign className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="username"
                name="username"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={USERNAME_MAX}
                value={username}
                onChange={(e) => setUsername(e.target.value.toLowerCase())}
                placeholder={t("your unique handle", "የእርስዎ ልዩ መለያ ስም")}
                required
                className="pl-9 pr-9"
                aria-describedby="username-status"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2">
                {usernameState === "checking" && (
                  <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                )}
                {usernameState === "free" && (
                  <Check className="h-4 w-4 text-pitch" />
                )}
                {(usernameState === "taken" || usernameState === "invalid") && (
                  <X className="h-4 w-4 text-red-500" />
                )}
              </span>
            </div>
            <p
              id="username-status"
              aria-live="polite"
              className={cn(
                "mt-1.5 text-xs",
                usernameState === "taken" || usernameState === "invalid"
                  ? "font-semibold text-red-600 dark:text-red-400"
                  : usernameState === "free"
                    ? "font-semibold text-pitch-dark dark:text-pitch-light"
                    : "text-muted-foreground",
              )}
            >
              {usernameState === "taken"
                ? t("This username exists. Change it.", "ይህ የተጠቃሚ ስም አለ። ይቀይሩት።")
                : usernameState === "invalid"
                  ? t(
                      "3-20 characters: letters, numbers, dots or underscores.",
                      "ከ3-20 ቁምፊዎች፦ ፊደላት፣ ቁጥሮች፣ ነጥቦች ወይም ከስር መስመሮች።",
                    )
                  : usernameState === "free"
                    ? t("This username is available.", "ይህ የተጠቃሚ ስም ክፍት ነው።")
                    : t(
                        "Yours alone, like on Instagram or Telegram. You can log in with it.",
                        "እንደ Instagram ወይም Telegram የእርስዎ ብቻ። በእሱ መግባት ይችላሉ።",
                      )}
            </p>
          </div>

          <div>
            <Label htmlFor="email">{t("Email", "ኢሜይል")}</Label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="username email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
            />
          </div>

          <PasswordInput
            id="password"
            label={t("Password", "የይለፍ ቃል")}
            value={password}
            onChange={setPassword}
            autoComplete="new-password"
            placeholder={t("At least 8 characters", "ቢያንስ 8 ቁምፊዎች")}
            showPolicy
          />

          <PasswordInput
            id="confirm-password"
            label={t("Confirm password", "የይለፍ ቃል ያረጋግጡ")}
            value={confirmPassword}
            onChange={setConfirmPassword}
            autoComplete="new-password"
            placeholder={t("Type it again", "እንደገና ይጻፉት")}
          />

          <Button type="submit" size="lg" className="w-full" disabled={loading}>
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {loading
              ? t("Creating account…", "መለያ በመፍጠር ላይ…")
              : t("Create account", "መለያ ይፍጠሩ")}
          </Button>

        </form>
        </Card>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          {t("Already have an account?", "መለያ አለዎት?")}{" "}
          <Link
            href="/login"
            className="font-semibold text-pitch hover:underline active:underline"
          >
            {t("Log in", "ይግቡ")}
          </Link>
        </p>

        <p className="mt-3 text-center text-xs leading-5 text-muted-foreground">
          {t("By creating an account you agree to the", "መለያ ሲፈጥሩ በዚህ ይስማማሉ፦")}{" "}
          <Link href="/terms" className="font-semibold text-pitch hover:underline active:underline">
            {t("Terms", "የአገልግሎት ውል")}
          </Link>{" "}
          {t("and the", "እና")}{" "}
          <Link href="/privacy" className="font-semibold text-pitch hover:underline active:underline">
            {t("Privacy policy", "የግላዊነት መመሪያ")}
          </Link>
          .
        </p>

        <p className="mt-3 text-center text-xs leading-5 text-muted-foreground">
          {t(
            "Run a football field? Operator accounts are opened by the Kuas Meda team, not from this page.",
            "የእግር ኳስ ሜዳ ያንቀሳቅሳሉ? የአንቀሳቃሽ መለያዎች በ Kuas Meda ቡድን ይከፈታሉ እንጂ ከዚህ ገጽ አይደለም።",
          )}{" "}
          <Link
            href="/support"
            className="font-semibold text-pitch hover:underline active:underline"
          >
            {t("Talk to us", "ያነጋግሩን")}
          </Link>
        </p>
      </div>
    </div>
  );
}
