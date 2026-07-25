import Link from "next/link";
import { LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getServerT } from "@/lib/i18n-server";
import { getUserWithProfile } from "@/lib/auth/get-user";
import { getOpenGroups } from "@/lib/data/groups";
import { computeMatchScore } from "@/lib/match-score";
import { GroupsBrowser } from "./groups-browser";

/**
 * Open groups directory. Groups are readable to authenticated users only (RLS),
 * so signed-out visitors get a login prompt. Match scores are computed against
 * the signed-in user's profile.
 */
export default async function GroupsPage() {
  const { t } = await getServerT();
  const { user, profile } = await getUserWithProfile();

  if (!user || !profile) {
    return (
      <div className="container flex max-w-md flex-col items-center justify-center py-24 text-center">
        <span className="grid h-14 w-14 place-items-center rounded-full bg-pitch-100 text-pitch-dark dark:bg-pitch/15 dark:text-pitch-light">
          <LogIn className="h-7 w-7" />
        </span>
        <h1 className="mt-5 text-2xl font-extrabold tracking-tight">
          {t("Log in to find games", "ጨዋታ ለማግኘት ይግቡ")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t(
            "Sign in to browse open groups and see your match score for each one.",
            "ክፍት ቡድኖችን ለማየት እና ለእያንዳንዳቸው የተዛማጅነት ውጤትዎን ለማየት ይግቡ።",
          )}
        </p>
        <div className="mt-6 flex gap-3">
          <Button asChild>
            <Link href="/login">{t("Log in", "ይግቡ")}</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/signup">{t("Sign up", "ይመዝገቡ")}</Link>
          </Button>
        </div>
      </div>
    );
  }

  const groups = (await getOpenGroups())
    .map((g) => ({ ...g, match_score: computeMatchScore(profile, g) }))
    .sort((a, b) => (b.match_score ?? 0) - (a.match_score ?? 0));

  return (
    <GroupsBrowser
      groups={groups}
      playerName={profile.full_name}
      playerSkill={profile.skill_level}
    />
  );
}
