"use client";

import Link from "next/link";
import { useState } from "react";
import { AlertCircle, Loader2, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/client";
import { dashboardPathForRole, PUBLIC_SIGNUP_ROLE } from "@/lib/auth/roles";
import { useT } from "@/lib/i18n";

/**
 * Public signup — players only.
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
  const [phone, setPhone] = useState("");
  const [skillLevel, setSkillLevel] = useState("intermediate");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
  const [resent, setResent] = useState(false);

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

    if (password.length < 6) {
      setError(
        t(
          "Password must be at least 6 characters.",
          "የይለፍ ቃል ቢያንስ 6 ቁምፊዎች መሆን አለበት።",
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

    const trimmedEmail = email.trim();
    const next = dashboardPathForRole(role);
    const emailRedirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

    const { data, error: signUpError } = await supabase.auth.signUp({
      email: trimmedEmail,
      password,
      options: {
        emailRedirectTo,
        // Read back in /auth/callback to create the profile row (explicit
        // insert — see supabase/schema.sql; the DB trigger was removed).
        data: {
          full_name: fullName.trim(),
          phone_number: phone.trim() || null,
          role,
          skill_level: skillLevel,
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

    // A session here means Supabase's "Confirm email" setting is OFF — signUp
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

    // Confirmation is on — the confirmation email/link is on its way.
    setSubmittedEmail(trimmedEmail);
  }

  if (submittedEmail) {
    return (
      <div className="container flex max-w-md flex-col justify-center py-16">
        <Card className="p-8 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-pitch-100 text-pitch-dark dark:bg-pitch/15 dark:text-pitch-light">
            <MailCheck className="h-7 w-7" />
          </span>
          <h1 className="mt-5 text-2xl font-extrabold tracking-tight">
            {t("Check your email", "ኢሜይልዎን ያረጋግጡ")}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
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
          <p className="mt-2 text-sm text-muted-foreground">
            {t("Already confirmed?", "አረጋግጠዋል?")}{" "}
            <Link
              href="/login"
              className="font-semibold text-pitch hover:underline active:underline"
            >
              {t("Log in", "ይግቡ")}
            </Link>
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div className="container flex max-w-lg flex-col justify-center py-16">
      <div className="mb-8 text-center">
        <h1 className="text-3xl font-extrabold tracking-tight">
          {t("Create your player account", "የተጫዋች መለያዎን ይፍጠሩ")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t(
            "Find pitches near you, join open groups, and keep your games running.",
            "በአቅራቢያዎ ያሉ ሜዳዎችን ያግኙ፣ ክፍት ቡድኖችን ይቀላቀሉ፣ ጨዋታዎችዎንም ይቀጥሉ።",
          )}
        </p>
      </div>

      <Card className="p-6">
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

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="name">{t("Full name", "ሙሉ ስም")}</Label>
              <Input
                id="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={t("e.g. Abel Tesfaye", "ለምሳሌ አቤል ተስፋዬ")}
                required
              />
            </div>
            <div>
              <Label htmlFor="phone">
                {t("Phone number", "ስልክ ቁጥር")}{" "}
                <span className="font-normal text-muted-foreground">
                  {t("(optional)", "(አማራጭ)")}
                </span>
              </Label>
              <Input
                id="phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+251 9.. .. .. .."
              />
            </div>
          </div>

          <div>
            <Label htmlFor="skill">{t("Skill level", "የክህሎት ደረጃ")}</Label>
            <Select
              id="skill"
              value={skillLevel}
              onChange={(e) => setSkillLevel(e.target.value)}
            >
              <option value="beginner">{t("Beginner", "ጀማሪ")}</option>
              <option value="intermediate">{t("Intermediate", "መካከለኛ")}</option>
              <option value="advanced">{t("Advanced", "ከፍተኛ")}</option>
            </Select>
            <p className="mt-1.5 text-xs text-muted-foreground">
              {t(
                "No need to choose a position, you just join as a player and teams are balanced at game time.",
                "ቦታ መምረጥ አያስፈልግም፣ በተጫዋችነት ብቻ ይቀላቀላሉ እና ቡድኖች በጨዋታ ሰዓት ይመጣጠናሉ",
              )}
            </p>
          </div>

          <div>
            <Label htmlFor="email">{t("Email", "ኢሜይል")}</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
            />
          </div>

          <div>
            <Label htmlFor="password">{t("Password", "የይለፍ ቃል")}</Label>
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t("At least 6 characters", "ቢያንስ 6 ቁምፊዎች")}
              required
            />
          </div>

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
  );
}
