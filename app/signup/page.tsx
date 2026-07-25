"use client";

import Link from "next/link";
import { useState } from "react";
import { User, Building2, Check, AlertCircle, Loader2, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { dashboardPathForRole } from "@/lib/auth/roles";
import { useT } from "@/lib/i18n";
import type { PublicSignupRole } from "@/lib/auth/roles";

// Only player & field_operator can self-serve sign up (admins are seeded).
const SIGNUP_ROLES: {
  value: PublicSignupRole;
  label: string;
  am: string;
  icon: typeof User;
  points: string[];
  amPoints: string[];
}[] = [
  {
    value: "player",
    label: "I'm a player",
    am: "ተጫዋች ነኝ",
    icon: User,
    points: ["Find nearby fields", "Join open groups", "Track your matches"],
    amPoints: ["በአቅራቢያ ያሉ ሜዳዎችን ያግኙ", "ክፍት ቡድኖችን ይቀላቀሉ", "ግጥሚያዎችዎን ይከታተሉ"],
  },
  {
    value: "field_operator",
    label: "I run a field",
    am: "ሜዳ አንቀሳቅሳለሁ",
    icon: Building2,
    points: ["List your field", "Publish time slots", "Manage bookings"],
    amPoints: ["ሜዳዎን ያስመዝግቡ", "የጊዜ ቦታዎችን ያውጡ", "ቦታ ማስያዣዎችን ያስተዳድሩ"],
  },
];

export default function SignupPage() {
  const t = useT();
  const [role, setRole] = useState<PublicSignupRole>("player");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [skillLevel, setSkillLevel] = useState("intermediate");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);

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

    const { error: signUpError } = await supabase.auth.signUp({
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
          skill_level: role === "player" ? skillLevel : "intermediate",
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

    // Email confirmation is on — nothing to redirect to yet. Tell them to
    // check their inbox; the /auth/callback link finishes the job.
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
          {t("Create your account", "መለያዎን ይፍጠሩ")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t(
            "Choose your role to get a workspace built for you.",
            "ለእርስዎ የተዘጋጀ የስራ ቦታ ለማግኘት ሚናዎን ይምረጡ።",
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

          <div>
            <Label>{t("I want to…", "እፈልጋለሁ…")}</Label>
            <div className="grid gap-3 sm:grid-cols-2">
              {SIGNUP_ROLES.map((r) => (
                <button
                  key={r.value}
                  type="button"
                  onClick={() => setRole(r.value)}
                  className={cn(
                    "rounded-xl border p-4 text-left transition-colors",
                    role === r.value
                      ? "border-pitch ring-2 ring-pitch/30"
                      : "border-border hover:bg-muted active:bg-muted",
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className="grid h-9 w-9 place-items-center rounded-lg bg-pitch-100 text-pitch-dark dark:bg-pitch/15 dark:text-pitch-light">
                      <r.icon className="h-5 w-5" />
                    </span>
                    {role === r.value && <Check className="h-5 w-5 text-pitch" />}
                  </div>
                  <p className="mt-3 font-bold">{t(r.label, r.am)}</p>
                  <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                    {r.points.map((p, i) => (
                      <li key={p}>· {t(p, r.amPoints[i])}</li>
                    ))}
                  </ul>
                </button>
              ))}
            </div>
          </div>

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

          {role === "player" && (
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
          )}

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
    </div>
  );
}
