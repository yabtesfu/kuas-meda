"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AlertCircle, Fingerprint, Loader2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { PasswordInput } from "@/components/password-input";
import { createClient } from "@/lib/supabase/client";
import { ensureProfileForCurrentUser } from "@/lib/auth/profile-actions";
import { dashboardPathForRole } from "@/lib/auth/roles";
import { emailForIdentifier } from "@/lib/auth/username";
import {
  enrollPasskey,
  passkeyHint,
  passkeysSupported,
  signInWithPasskey,
} from "@/lib/auth/passkey-client";
import { GoogleSignIn } from "@/components/google-sign-in";
import { useT } from "@/lib/i18n";
import type { UserRole } from "@/types/database";

export default function LoginPage() {
  const router = useRouter();
  const t = useT();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [passkeyBusy, setPasskeyBusy] = useState(false);
  // Set when the account exists but the address was never confirmed, so the
  // error can offer a new confirmation email instead of a dead end.
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [resent, setResent] = useState(false);
  const [resolvedEmail, setResolvedEmail] = useState<string | null>(null);
  // Quick sign-in: whether this device can do passkeys, and (after a password
  // login on a capable device with none enrolled) the offer screen.
  const [canPasskey, setCanPasskey] = useState(false);
  const [offerEnroll, setOfferEnroll] = useState<null | { role: UserRole }>(null);
  const [enrolling, setEnrolling] = useState(false);
  // Why they landed back here, when the admin session guard sent them.
  const [sessionNotice, setSessionNotice] = useState<
    "idle" | "expired" | "timed_out" | "staff" | null
  >(null);

  useEffect(() => {
    passkeysSupported().then(setCanPasskey);
    const hint = passkeyHint();
    if (hint) setIdentifier(hint);
    // Read from location directly (not useSearchParams) so this page never
    // needs a Suspense boundary.
    const params = new URLSearchParams(window.location.search);
    const reason = params.get("reason");
    if (reason === "admin_idle") setSessionNotice("idle");
    if (reason === "admin_expired") setSessionNotice("expired");
    if (reason === "session_expired") setSessionNotice("timed_out");
    if (reason === "staff_google") setSessionNotice("staff");
    // What /auth/callback could not finish.
    const failed = params.get("error");
    if (failed === "provider") {
      setError(
        t(
          `Google sign in did not finish: ${params.get("detail") ?? ""}`,
          `በ Google መግባት አልተጠናቀቀም፦ ${params.get("detail") ?? ""}`,
        ),
      );
    } else if (failed === "link_expired") {
      setError(
        t(
          "That confirmation link has expired or was already used. Log in with your email and password, or sign up again.",
          "ያ የማረጋገጫ አገናኝ ጊዜው አልፎበታል ወይም አስቀድሞ ተጠቅመውበታል። በኢሜይልዎ እና በይለፍ ቃልዎ ይግቡ፣ ወይም እንደገና ይመዝገቡ።",
        ),
      );
    } else if (failed) {
      setError(
        t(
          "We could not finish signing you in. Try again, or log in with your email and password.",
          "መግባትዎን መጨረስ አልቻልንም። እንደገና ይሞክሩ፣ ወይም በኢሜይልዎ እና በይለፍ ቃልዎ ይግቡ።",
        ),
      );
    }
  }, []);

  function finishLogin(role: UserRole) {
    router.replace(dashboardPathForRole(role));
    router.refresh();
  }

  async function handleResend() {
    const supabase = createClient();
    if (!supabase || !resolvedEmail) return;
    await supabase.auth.resend({
      type: "signup",
      email: resolvedEmail,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    setResent(true);
  }

  /** Post-session: resolve the role (creating the profile if needed). */
  async function resolveRole(): Promise<UserRole | null> {
    const supabase = createClient();
    if (!supabase) return null;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return null;

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    if (profile?.role) return profile.role as UserRole;

    // No profile row yet: the confirmation link was opened in another browser,
    // so create it here from the signup metadata (welcome email included,
    // exactly once). A self-created profile is always a player.
    const { ok } = await ensureProfileForCurrentUser();
    return ok ? "player" : null;
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setUnconfirmed(false);
    setResent(false);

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

    // A username instead of an email? Map it to the account's email first.
    let email = identifier.trim();
    if (!email.includes("@")) {
      const lookup = await emailForIdentifier(email);
      if (!lookup.ok) {
        setLoading(false);
        setError(
          lookup.reason === "needs_migration"
            ? t(
                "Username login isn't ready on this server yet. Use your email.",
                "በዚህ አገልጋይ ላይ በተጠቃሚ ስም መግባት ገና ዝግጁ አይደለም። ኢሜይልዎን ይጠቀሙ።",
              )
            : t(
                "Incorrect username or password. Please try again.",
                "የተሳሳተ የተጠቃሚ ስም ወይም የይለፍ ቃል። እባክዎ እንደገና ይሞክሩ።",
              ),
        );
        return;
      }
      email = lookup.email;
    }
    setResolvedEmail(email);

    const { error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (signInError) {
      setLoading(false);
      // An unconfirmed address is not a wrong password, and saying so is the
      // only way the visitor learns their account is waiting on the email.
      const notConfirmed =
        signInError.code === "email_not_confirmed" ||
        /not confirmed/i.test(signInError.message);
      if (notConfirmed) {
        setUnconfirmed(true);
        setError(
          t(
            "This email hasn't been confirmed yet. Open the confirmation link we sent you, then log in.",
            "ይህ ኢሜይል ገና አልተረጋገጠም። የላክንልዎትን የማረጋገጫ አገናኝ ይክፈቱ፣ ከዚያ ይግቡ።",
          ),
        );
        return;
      }
      setError(
        t(
          "Incorrect email or password. Please try again.",
          "የተሳሳተ ኢሜይል ወይም የይለፍ ቃል። እባክዎ እንደገና ይሞክሩ።",
        ),
      );
      return;
    }

    // Session is set. Resolve the role and route to the right dashboard.
    const {
      data: { user },
    } = await supabase.auth.getUser();

    // Belt to the server's braces: if "Confirm email" is ever switched off in
    // Supabase, a password sign-in would hand out a session for an address
    // nobody proved they own. Refuse it here too.
    if (user && !user.email_confirmed_at) {
      await supabase.auth.signOut();
      setLoading(false);
      setUnconfirmed(true);
      setError(
        t(
          "This email hasn't been confirmed yet. Open the confirmation link we sent you, then log in.",
          "ይህ ኢሜይል ገና አልተረጋገጠም። የላክንልዎትን የማረጋገጫ አገናኝ ይክፈቱ፣ ከዚያ ይግቡ።",
        ),
      );
      return;
    }

    const role = await resolveRole();
    if (!role) {
      setLoading(false);
      setError(
        t(
          "We couldn't finish setting up your account. Please contact the Kuas Meda team.",
          "መለያዎን ማጠናቀቅ አልቻልንም። እባክዎ የ Kuas Meda ቡድንን ያነጋግሩ።",
        ),
      );
      return;
    }

    // Capable device, no passkey remembered here: offer quick sign-in once,
    // right after the password proved who they are. Skipping goes straight in.
    if (canPasskey && !passkeyHint()) {
      setLoading(false);
      setOfferEnroll({ role });
      return;
    }
    finishLogin(role);
  }

  async function handleEnroll() {
    if (!offerEnroll) return;
    setEnrolling(true);
    await enrollPasskey(); // best-effort: decline/cancel still logs in
    setEnrolling(false);
    finishLogin(offerEnroll.role);
  }

  async function handlePasskeyLogin() {
    setError(null);
    setUnconfirmed(false);
    const supabase = createClient();
    if (!supabase) return;

    if (!identifier.trim()) {
      setError(
        t(
          "Enter your email or username first, then use the passkey button.",
          "መጀመሪያ ኢሜይልዎን ወይም የተጠቃሚ ስምዎን ያስገቡ፣ ከዚያ የመክፈቻ ቁልፉን ይጠቀሙ።",
        ),
      );
      return;
    }

    setPasskeyBusy(true);
    const result = await signInWithPasskey(identifier.trim());
    if (!result.ok) {
      setPasskeyBusy(false);
      if (result.error !== "cancelled") {
        setError(
          result.error === "no_passkey"
            ? t(
                "No passkey is set up for this account yet. Log in with your password once to enable it.",
                "ለዚህ መለያ ገና ቁልፍ አልተዘጋጀም። ለማንቃት አንዴ በይለፍ ቃልዎ ይግቡ።",
              )
            : t(
                "Quick sign-in didn't work. Use your password instead.",
                "ፈጣን መግባት አልሰራም። በምትኩ የይለፍ ቃልዎን ይጠቀሙ።",
              ),
        );
      }
      return;
    }

    // The verified assertion earned a one-time token; turn it into a session.
    const { error: otpError } = await supabase.auth.verifyOtp({
      type: "magiclink",
      token_hash: result.tokenHash,
    });
    if (otpError) {
      setPasskeyBusy(false);
      setError(
        t(
          "Quick sign-in didn't work. Use your password instead.",
          "ፈጣን መግባት አልሰራም። በምትኩ የይለፍ ቃልዎን ይጠቀሙ።",
        ),
      );
      return;
    }

    const role = await resolveRole();
    setPasskeyBusy(false);
    if (role) finishLogin(role);
  }

  // The one-time "enable quick sign-in" offer after a successful password login.
  if (offerEnroll) {
    return (
      <div className="kx-canvas-light">
        <div className="container flex min-h-[72vh] max-w-md flex-col justify-center py-16 sm:py-24">
          <div className="mb-8 text-center">
            <span className="kx-eyebrow">{t("Quick sign-in", "ፈጣን መግባት")}</span>
            <h1 className="kx-display mt-5">{t("One tap next time", "በሚቀጥለው በአንድ ንክኪ")}</h1>
          </div>
          <Card className="p-6 text-center sm:p-8">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-pitch-100 text-pitch-dark dark:bg-pitch/15 dark:text-pitch-light">
              <Fingerprint className="h-7 w-7" />
            </span>
            <p className="mt-5 text-sm leading-6 text-muted-foreground">
              {t(
                "Add a passkey so this device signs you in with your fingerprint, face, or screen lock. No password to type, nothing to forget.",
                "ይህ መሣሪያ በጣት አሻራዎ፣ በፊትዎ ወይም በማያ መቆለፊያዎ እንዲያስገባዎ ቁልፍ ያክሉ። የሚጻፍ የይለፍ ቃል የለም፣ የሚረሳ ነገር የለም።",
              )}
            </p>
            <div className="mt-6 grid gap-2">
              <Button size="lg" onClick={handleEnroll} disabled={enrolling}>
                {enrolling ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ShieldCheck className="h-4 w-4" />
                )}
                {enrolling
                  ? t("Setting up…", "በማዘጋጀት ላይ…")
                  : t("Enable quick sign-in", "ፈጣን መግባትን አንቃ")}
              </Button>
              <Button
                variant="ghost"
                size="lg"
                onClick={() => finishLogin(offerEnroll.role)}
                disabled={enrolling}
              >
                {t("Not now", "አሁን አይደለም")}
              </Button>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="kx-canvas-light">
      <div className="container flex min-h-[72vh] max-w-md flex-col justify-center py-16 sm:py-24">
        <div className="mb-8 text-center">
          <span className="kx-eyebrow">{t("Members", "አባላት")}</span>
          <h1 className="kx-display mt-5">
            {t("Welcome back", "እንኳን ደህና መጡ")}
          </h1>
          <p className="kx-lead mx-auto mt-4 max-w-sm">
            {t(
              "Log in to find games, manage your fields, or run the platform.",
              "ጨዋታዎችን ለማግኘት፣ ሜዳዎችዎን ለማስተዳደር ወይም መድረኩን ለማንቀሳቀስ ይግቡ።",
            )}
          </p>
        </div>

        <Card className="p-6 sm:p-8">
          <form onSubmit={handleLogin} className="space-y-5" noValidate>
          {sessionNotice && !error && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                {sessionNotice === "staff"
                  ? t(
                      "Operator and admin accounts log in with their password. Google sign in is for players.",
                      "የአንቀሳቃሽ እና የአስተዳዳሪ መለያዎች በይለፍ ቃላቸው ይገባሉ። በ Google መግባት ለተጫዋቾች ነው።",
                    )
                  : sessionNotice === "idle"
                    ? t(
                        "You were signed out after 15 minutes of inactivity. Log in again to continue.",
                        "ከ15 ደቂቃ እንቅስቃሴ አልባነት በኋላ ወጥተዋል። ለመቀጠል እንደገና ይግቡ።",
                      )
                    : sessionNotice === "timed_out"
                      ? t(
                          "You were signed out because your session reached its time limit. Log in again to continue.",
                          "ክፍለ ጊዜዎ የጊዜ ገደቡ ስለደረሰ ወጥተዋል። ለመቀጠል እንደገና ይግቡ።",
                        )
                      : t(
                          "Your admin session reached its time limit. Log in again to continue.",
                          "የአስተዳዳሪ ክፍለ ጊዜዎ የጊዜ ገደቡ ደርሷል። ለመቀጠል እንደገና ይግቡ።",
                        )}
              </span>
            </div>
          )}
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <span>{error}</span>
                {unconfirmed && (
                  <button
                    type="button"
                    onClick={handleResend}
                    disabled={resent}
                    className="mt-1 block font-semibold underline disabled:no-underline disabled:opacity-70"
                  >
                    {resent
                      ? t("Confirmation email resent ✓", "የማረጋገጫ ኢሜይል እንደገና ተልኳል ✓")
                      : t("Resend the confirmation email", "የማረጋገጫ ኢሜይሉን እንደገና ላክ")}
                  </button>
                )}
              </div>
            </div>
          )}

          <div>
            <Label htmlFor="identifier">
              {t("Email or username", "ኢሜይል ወይም የተጠቃሚ ስም")}
            </Label>
            <Input
              id="identifier"
              name="username"
              autoComplete="username"
              autoCapitalize="none"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder={t("you@example.com or your handle", "you@example.com ወይም መለያ ስምዎ")}
            />
          </div>

          <PasswordInput
            id="password"
            label={t("Password", "የይለፍ ቃል")}
            value={password}
            onChange={setPassword}
            autoComplete="current-password"
            placeholder="••••••••"
            labelEnd={
              <Link
                href="/forgot-password"
                className="text-sm font-medium text-pitch hover:underline active:underline"
              >
                {t("Forgot password?", "የይለፍ ቃል ረሱ?")}
              </Link>
            }
          />

          <Button type="submit" size="lg" className="w-full kx-btn-mint" disabled={loading || passkeyBusy}>
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {loading ? t("Logging in…", "በመግባት ላይ…") : t("Log in", "ይግቡ")}
          </Button>

          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            {t("or", "ወይም")}
            <span className="h-px flex-1 bg-border" />
          </div>
          <GoogleSignIn disabled={loading || passkeyBusy} onError={setError} />

          {canPasskey && (
            <>
              <Button
                type="button"
                variant="outline"
                size="lg"
                className="w-full"
                onClick={handlePasskeyLogin}
                disabled={loading || passkeyBusy}
              >
                {passkeyBusy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Fingerprint className="h-4 w-4" />
                )}
                {passkeyBusy
                  ? t("Waiting for your device…", "መሣሪያዎን በመጠበቅ ላይ…")
                  : t("Sign in with a passkey", "በቁልፍ ይግቡ")}
              </Button>
            </>
          )}
        </form>
        </Card>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          {t("Don't have an account?", "መለያ የለዎትም?")}{" "}
          <Link
            href="/signup"
            className="font-semibold text-pitch hover:underline active:underline"
          >
            {t("Sign up", "ይመዝገቡ")}
          </Link>
        </p>
      </div>
    </div>
  );
}
