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

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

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
      setError(
        t(
          "Incorrect email or password. Please try again.",
          "የተሳሳተ ኢሜይል ወይም የይለፍ ቃል። እባክዎ እንደገና ይሞክሩ።",
        ),
      );
      return;
    }

    // Session is set — resolve the role and route to the right dashboard.
    const {
      data: { user },
    } = await supabase.auth.getUser();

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
        const meta = user.user_metadata ?? {};
        const { error: createError } = await supabase.from("profiles").upsert(
          {
            id: user.id,
            full_name: (meta.full_name as string)?.trim() || "New Player",
            phone_number: (meta.phone_number as string | null) ?? null,
            role: (meta.role as UserRole) ?? "player",
            skill_level: (meta.skill_level as string) ?? "intermediate",
          },
          { onConflict: "id", ignoreDuplicates: true },
        );

        if (createError) {
          setLoading(false);
          setError(
            t(
              "We couldn't finish setting up your account. Please contact the Kuas Meda team.",
              "መለያዎን ማጠናቀቅ አልቻልንም። እባክዎ የ Kuas Meda ቡድንን ያነጋግሩ።",
            ),
          );
          return;
        }
        // A self-created profile is always a player (enforced by the DB trigger).
        role = "player";
      }
    }

    router.replace(dashboardPathForRole(role));
    router.refresh();
  }

  return (
    <div className="container flex max-w-md flex-col justify-center py-16">
      <div className="mb-8 text-center">
        <h1 className="text-3xl font-extrabold tracking-tight">
          {t("Welcome back", "እንኳን ደህና መጡ")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t(
            "Log in to find games, manage your fields, or run the platform.",
            "ጨዋታዎችን ለማግኘት፣ ሜዳዎችዎን ለማስተዳደር ወይም መድረኩን ለማንቀሳቀስ ይግቡ።",
          )}
        </p>
      </div>

      <Card className="p-6">
        <form onSubmit={handleLogin} className="space-y-5" noValidate>
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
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
  );
}
