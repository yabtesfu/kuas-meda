"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { User, Building2, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { loginAs, dashboardPathForRole } from "@/lib/auth";
import { useT } from "@/lib/i18n";
import type { UserRole } from "@/types/database";

const ROLES: { value: UserRole; label: string; am: string; icon: typeof User; hint: string }[] = [
  { value: "player", label: "Player", am: "ተጫዋች", icon: User, hint: "Browse & join games" },
  { value: "field_operator", label: "Field operator", am: "የሜዳ አንቀሳቃሽ", icon: Building2, hint: "Manage your fields" },
  { value: "admin", label: "Admin", am: "አስተዳዳሪ", icon: Shield, hint: "Platform overview" },
];

export default function LoginPage() {
  const router = useRouter();
  const t = useT();
  const [role, setRole] = useState<UserRole>("player");
  const [email, setEmail] = useState("demo@kuasmeda.et");
  const selectedRole = ROLES.find((r) => r.value === role);
  const selectedLabel = selectedRole ? t(selectedRole.label, selectedRole.am) : "";

  function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    const user = loginAs(role);
    router.push(dashboardPathForRole(user.role));
  }

  return (
    <div className="container flex max-w-md flex-col justify-center py-16">
      <div className="mb-8 text-center">
        <h1 className="text-3xl font-extrabold tracking-tight">{t("Welcome back", "እንኳን ደህና መጡ")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t(
            "This is a demo: pick a role and log straight in. No password needed.",
            "ይህ ማሳያ ነው: ሚና ይምረጡ እና በቀጥታ ይግቡ። የይለፍ ቃል አያስፈልግም",
          )}
        </p>
      </div>

      <Card className="p-6">
        <form onSubmit={handleLogin} className="space-y-5">
          <div>
            <Label>{t("Log in as", "በዚህ ይግቡ")}</Label>
            <div className="grid grid-cols-3 gap-2">
              {ROLES.map((r) => (
                <button
                  key={r.value}
                  type="button"
                  onClick={() => setRole(r.value)}
                  className={cn(
                    "flex flex-col items-center gap-1 rounded-lg border p-3 text-center transition-colors",
                    role === r.value
                      ? "border-pitch bg-pitch-100 text-pitch-dark dark:bg-pitch/15 dark:text-pitch-light"
                      : "border-border hover:bg-muted active:bg-muted",
                  )}
                >
                  <r.icon className="h-5 w-5" />
                  <span className="text-xs font-semibold">{t(r.label, r.am)}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <Label htmlFor="email">{t("Email", "ኢሜይል")}</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </div>

          <div>
            <Label htmlFor="password">{t("Password", "የይለፍ ቃል")}</Label>
            <Input id="password" type="password" placeholder="••••••••" defaultValue="demo1234" />
          </div>

          <Button type="submit" size="lg" className="w-full">
            {t(`Log in as ${selectedLabel}`, `እንደ ${selectedLabel} ይግቡ`)}
          </Button>
        </form>
      </Card>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        {t("Don't have an account?", "መለያ የለዎትም?")}{" "}
        <Link href="/signup" className="font-semibold text-pitch hover:underline active:underline">
          {t("Sign up", "ይመዝገቡ")}
        </Link>
      </p>
    </div>
  );
}
