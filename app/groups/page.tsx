import Link from "next/link";
import { LogIn, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getServerT } from "@/lib/i18n-server";
import { getUserWithProfile } from "@/lib/auth/get-user";
import { getExploreGroups, getMyGroup } from "@/lib/data/groups";
import { getConsoleCounts } from "@/lib/data/player";
import { computeMatchScore } from "@/lib/match-score";
import {
  PlayerShell,
  PlayerPageHead,
} from "@/components/player/player-shell";
import { SKILL_LABEL } from "@/components/group-card";
import { GroupsBrowser } from "./groups-browser";

export const metadata = { title: "Groups" };

/**
 * Open groups directory. Groups are readable to authenticated users only (RLS),
 * so signed out visitors get a login prompt. Match scores are computed against
 * the signed in user's profile.
 *
 * A player reaching this from their rail stays in the console. Nobody else can
 * see the directory at all, so there is no third case to design for.
 */
export default async function GroupsPage() {
  const { t } = await getServerT();
  const { user, profile } = await getUserWithProfile();

  if (!user || !profile) {
    return (
      <div className="kx-canvas-light">
        <div className="container flex min-h-[72vh] max-w-xl flex-col items-center justify-center py-16 text-center sm:py-24">
          <span className="kx-eyebrow">
            <LogIn className="h-3.5 w-3.5" />
            {t("Members only", "ለአባላት ብቻ")}
          </span>
          <h1 className="kx-display mt-6">
            {t("Log in to find games", "ጨዋታ ለማግኘት ይግቡ")}
          </h1>
          <p className="kx-lead mx-auto mt-5 max-w-md">
            {t(
              "Sign in to browse open groups and see your match score for each one.",
              "ክፍት ቡድኖችን ለማየት እና ለእያንዳንዳቸው የተዛማጅነት ውጤትዎን ለማየት ይግቡ።",
            )}
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button asChild size="lg">
              <Link href="/login">{t("Log in", "ይግቡ")}</Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link href="/signup">{t("Sign up", "ይመዝገቡ")}</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const [explore, myGroup] = await Promise.all([getExploreGroups(), getMyGroup(user.id)]);
  const groups = explore
    .map((g) => ({ ...g, match_score: computeMatchScore(profile, g, g.next_match?.slot_id ?? null) }))
    .sort((a, b) => (b.match_score ?? 0) - (a.match_score ?? 0));

  if (profile.role === "player") {
    const { duesOwed, notifCount, friendRequests } = await getConsoleCounts(user.id);
    return (
      <PlayerShell
        profile={profile}
        duesOwed={duesOwed}
        notifCount={notifCount}
        friendRequests={friendRequests}
        title="Groups"
        titleAm="ቡድኖች"
      >
        <PlayerPageHead
          location
          eyebrow={`${t("Matched to your level", "ከደረጃዎ ጋር የተዛመደ")} · ${SKILL_LABEL[profile.skill_level] ? t(...SKILL_LABEL[profile.skill_level]) : profile.skill_level}`}
          title={t("Groups", "ቡድኖች")}
          actions={
            myGroup ? undefined : (
              <Link href="/groups/create" className="pk-btn pk-btn--primary pk-pagehead__cta pk-pagehead__cta--icon">
                <Plus className="h-5 w-5" />
                <span>{t("Create a group", "ቡድን ይፍጠሩ")}</span>
              </Link>
            )
          }
        />
        <GroupsBrowser
          groups={groups}
          myGroup={myGroup}
          playerName={profile.full_name}
          playerSkill={profile.skill_level}
          embedded
        />
      </PlayerShell>
    );
  }

  return (
    <GroupsBrowser
      groups={groups}
      playerName={profile.full_name}
      playerSkill={profile.skill_level}
    />
  );
}
