"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/client";
import { ensureProfileForCurrentUser } from "@/lib/auth/profile-actions";
import { dashboardPathForRole } from "@/lib/auth/roles";
import { useT } from "@/lib/i18n";
import type { UserRole } from "@/types/database";

export default function LoginPage() {
  const router = useRouter();
  const t = useT();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  // Set when the account exists but the address was never confirmed, so the
  // error can offer a new confirmation email instead of a dead end.
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [resent, setResent] = useState(false);

  async function handleResend() {
    const supabase = createClient();
    if (!supabase) return;
    await supabase.auth.resend({
      type: "signup",
      email: email.trim(),
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    setResent(true);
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

    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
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

    let role: UserRole = "player";
    if (user) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();

      if (profile?.role) {
        role = profile.role as UserRole;
      } else {
        // No profile row yet. This happens when the email-confirmation callback
        // couldn't run in this browser (e.g. the link opened elsewhere). The
        // email is already confirmed, so create the profile now from the signup
        // metadata — otherwise every dashboard bounces back here forever.
        // Create the profile server-side. It mirrors /auth/callback and, on the
        // first insert, sends the welcome email — so a cross-device confirmation
        // (link opened in another browser) still gets welcomed exactly once.
        const { ok } = await ensureProfileForCurrentUser();
        if (!ok) {
          setLoading(false);
          setError(
            t(
              "We couldn't finish setting up your account. Please contact the Kuas Meda team.",
              "መለያዎን ማጠናቀቅ አልቻልንም። እባክዎ የ Kuas Meda ቡድንን ያነጋግሩ።",
            ),
          );
          return;
        }
        // A self-created profile is always a player.
        role = "player";
      }
    }

    router.replace(dashboardPathForRole(role));
    router.refresh();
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

          <div>
            <div className="flex items-center justify-between">
              <Label htmlFor="password">{t("Password", "የይለፍ ቃል")}</Label>
              <Link
                href="/forgot-password"
                className="text-sm font-medium text-pitch hover:underline active:underline"
              >
                {t("Forgot password?", "የይለፍ ቃል ረሱ?")}
              </Link>
            </div>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </div>

          <Button type="submit" size="lg" className="w-full" disabled={loading}>
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {loading ? t("Logging in…", "በመግባት ላይ…") : t("Log in", "ይግቡ")}
          </Button>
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
