"use client";

import { useActionState, useEffect, useState } from "react";
import { Star, ShieldCheck, Trophy, Save, Loader2, AlertCircle } from "lucide-react";
import { DashboardShell } from "@/components/dashboard-shell";
import { StatCard } from "@/components/stat-card";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useT } from "@/lib/i18n";
import { navForRole } from "@/lib/nav";
import { OperatorStatusBadge } from "@/components/status-badges";
import { initials as toInitials } from "@/lib/utils";
import type { Profile } from "@/types/database";
import { updateProfile, type UpdateProfileState } from "./actions";

const INITIAL: UpdateProfileState = { ok: false };

export function ProfileForm({ profile }: { profile: Profile }) {
  const t = useT();
  const role = profile.role;
  const nav = navForRole(role);
  const roleLabel =
    role === "field_operator"
      ? t("Field operator", "የሜዳ አንቀሳቃሽ")
      : role === "admin"
        ? t("Admin", "አስተዳዳሪ")
        : t("Player", "ተጫዋች");

  const [state, formAction, pending] = useActionState(updateProfile, INITIAL);

  // Controlled only for the avatar initials + so the fields keep the user's
  // edits across a re-render; seeded from the real profile row.
  const [fullName, setFullName] = useState(profile.full_name);
  const [phone, setPhone] = useState(profile.phone_number ?? "");
  const [skill, setSkill] = useState(profile.skill_level);

  const [showSaved, setShowSaved] = useState(false);
  useEffect(() => {
    if (state.ok) {
      setShowSaved(true);
      const id = setTimeout(() => setShowSaved(false), 2500);
      return () => clearTimeout(id);
    }
  }, [state]);

  const initials = toInitials(fullName);

  return (
    <DashboardShell
      title={t("My profile", "የእኔ መገለጫ")}
      description={t(
        "Your public football profile and reliability record.",
        "የእርስዎ ይፋዊ የእግር ኳስ መገለጫ እና የታማኝነት መዝገብ",
      )}
      nav={nav}
    >
      <div className="grid gap-8 lg:grid-cols-[1fr_1.4fr]">
        {/* Summary card */}
        <div className="space-y-4">
          <Card>
            <CardContent className="p-6 text-center">
              <div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-pitch text-2xl font-extrabold text-white">
                {initials}
              </div>
              <h2 className="mt-3 text-lg font-bold">{fullName}</h2>
              <div className="mt-2 flex flex-wrap justify-center gap-1.5">
                <Badge variant="muted">{roleLabel}</Badge>
                {role === "field_operator" && (
                  <OperatorStatusBadge status={profile.operator_status} />
                )}
              </div>
              {role === "field_operator" && profile.operator_sub_city && (
                <p className="mt-2 text-sm text-muted-foreground">
                  {t("Covers", "የሚሸፍኑት")} {profile.operator_sub_city}
                </p>
              )}
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 gap-4">
            <StatCard
              label={t("Rating", "ደረጃ")}
              value={profile.rating.toFixed(1)}
              icon={Star}
              hint={
                profile.rating_count > 0
                  ? t(
                      `From ${profile.rating_count} review${profile.rating_count > 1 ? "s" : ""}`,
                      `ከ${profile.rating_count} ግምገማ`,
                    )
                  : t("No reviews yet", "እስካሁን ግምገማ የለም")
              }
            />
            <StatCard
              label={t("Reliability score", "የታማኝነት ውጤት")}
              value={`${profile.reliability_score}%`}
              icon={ShieldCheck}
              hint={t("On-time attendance & payments", "በሰዓቱ መገኘት እና ክፍያዎች")}
            />
          </div>
        </div>

        {/* Edit form */}
        <Card>
          <CardContent className="p-6">
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <Trophy className="h-5 w-5 text-pitch" /> {t("Profile details", "የመገለጫ ዝርዝሮች")}
            </h2>

            <form action={formAction} className="mt-5 space-y-4">
              {state.error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{state.error}</span>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="name">{t("Full name", "ሙሉ ስም")}</Label>
                  <Input
                    id="name"
                    name="full_name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="phone">{t("Phone number", "ስልክ ቁጥር")}</Label>
                  <Input
                    id="phone"
                    name="phone_number"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>
              </div>

              {role === "player" && (
                <div>
                  <Label htmlFor="skill">{t("Skill level", "የክህሎት ደረጃ")}</Label>
                  <Select
                    id="skill"
                    name="skill_level"
                    value={skill}
                    onChange={(e) => setSkill(e.target.value as typeof skill)}
                  >
                    <option value="beginner">{t("Beginner", "ጀማሪ")}</option>
                    <option value="intermediate">{t("Intermediate", "መካከለኛ")}</option>
                    <option value="advanced">{t("Advanced", "ከፍተኛ")}</option>
                    <option value="mixed">{t("Mixed", "ድብልቅ")}</option>
                  </Select>
                </div>
              )}

              <div className="flex items-center gap-3">
                <Button type="submit" disabled={pending}>
                  {pending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  {t("Save changes", "ለውጦችን አስቀምጥ")}
                </Button>
                {showSaved && (
                  <span className="text-sm font-medium text-pitch">
                    {t("Saved!", "ተቀምጧል!")}
                  </span>
                )}
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  );
}
