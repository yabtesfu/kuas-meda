"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { User, Building2, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { loginAs, dashboardPathForRole } from "@/lib/auth";
import { useT } from "@/lib/i18n";
import type { UserRole } from "@/types/database";

// Only player & field_operator can self-serve sign up (admins are seeded).
const SIGNUP_ROLES: {
  value: Extract<UserRole, "player" | "field_operator">;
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
  const router = useRouter();
  const t = useT();
  const [role, setRole] = useState<"player" | "field_operator">("player");
  const [fullName, setFullName] = useState("");

  function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    const user = loginAs(role, fullName);
    router.push(dashboardPathForRole(user.role));
  }

  return (
    <div className="container flex max-w-lg flex-col justify-center py-16">
      <div className="mb-8 text-center">
        <h1 className="text-3xl font-extrabold tracking-tight">
          {t("Create your account", "መለያዎን ይፍጠሩ")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t(
            "Choose your role to get a workspace built for you. It's a demo, so you'll be signed in instantly.",
            "ለእርስዎ የተዘጋጀ የስራ ቦታ ለማግኘት ሚናዎን ይምረጡ። ማሳያ ስለሆነ ወዲያውኑ ይገባሉ",
          )}
        </p>
      </div>

      <Card className="p-6">
        <form onSubmit={handleSignup} className="space-y-5">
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
                    {role === r.value && (
                      <Check className="h-5 w-5 text-pitch" />
                    )}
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
              <Label htmlFor="phone">{t("Phone number", "ስልክ ቁጥር")}</Label>
              <Input id="phone" type="tel" placeholder="+251 9.. .. .. .." />
            </div>
          </div>

          {role === "player" && (
            <div>
              <Label htmlFor="skill">{t("Skill level", "የክህሎት ደረጃ")}</Label>
              <Select id="skill" defaultValue="intermediate">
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
            <Input id="email" type="email" placeholder="you@example.com" required />
          </div>

          <Button type="submit" size="lg" className="w-full">
            {t("Create account & continue", "መለያ ይፍጠሩ እና ይቀጥሉ")}
          </Button>
        </form>
      </Card>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        {t("Already have an account?", "መለያ አለዎት?")}{" "}
        <Link href="/login" className="font-semibold text-pitch hover:underline active:underline">
          {t("Log in", "ይግቡ")}
        </Link>
      </p>
    </div>
  );
}
