"use client";

import Link from "next/link";
import { MapPin, Users, Calendar, Wallet } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { MatchScoreBadge } from "@/components/match-score";
import { TiltCard } from "@/components/tilt-card";
import { formatBirr, formatDate, formatTimeRange } from "@/lib/utils";
import { useT } from "@/lib/i18n";
import type { GroupWithRelations } from "@/types/database";

const SKILL_LABEL: Record<string, [string, string]> = {
  beginner: ["Beginner", "ጀማሪ"],
  intermediate: ["Intermediate", "መካከለኛ"],
  advanced: ["Advanced", "ከፍተኛ"],
  mixed: ["Mixed level", "ድብልቅ ደረጃ"],
};

export function GroupCard({
  group,
  matchScore,
}: {
  group: GroupWithRelations;
  matchScore?: number;
}) {
  const t = useT();
  const spotsLeft = group.max_players - group.current_players;

  return (
    <TiltCard className="h-full rounded-2xl" max={8}>
    <Card className="flex h-full flex-col overflow-hidden">
      <CardContent className="flex-1 p-5">
        <div className="mb-2 flex items-center justify-between gap-2">
          <Badge variant="outline">{t(...SKILL_LABEL[group.skill_level])}</Badge>
          {typeof matchScore === "number" && <MatchScoreBadge score={matchScore} />}
        </div>

        <Link href={`/groups/${group.id}`}>
          <h3 className="text-base font-bold leading-tight hover:text-pitch active:text-pitch">
            {group.title}
          </h3>
        </Link>
        <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
          {group.description}
        </p>

        <dl className="mt-4 space-y-2 text-sm">
          <div className="flex items-center gap-2 text-muted-foreground">
            <MapPin className="h-4 w-4 shrink-0 text-pitch" />
            <span>
              {group.field?.name} · {group.field?.sub_city}
            </span>
          </div>
          {group.slot && (
            <div className="flex items-center gap-2 text-muted-foreground">
              <Calendar className="h-4 w-4 shrink-0 text-pitch" />
              <span>
                {formatDate(group.slot.date)} ·{" "}
                {formatTimeRange(group.slot.start_time, group.slot.end_time)}
              </span>
            </div>
          )}
          <div className="flex items-center gap-2 text-muted-foreground">
            <Users className="h-4 w-4 shrink-0 text-pitch" />
            <span>
              {group.current_players}/{group.max_players}{" "}
              {t("players", "ተጫዋቾች")} ·{" "}
              <span className="font-medium text-foreground">
                {spotsLeft > 0
                  ? t(`${spotsLeft} spots left`, `${spotsLeft} ቀሪ ቦታዎች`)
                  : t("Full", "ሞልቷል")}
              </span>
            </span>
          </div>
          <div className="flex items-center gap-2 text-muted-foreground">
            <Wallet className="h-4 w-4 shrink-0 text-pitch" />
            <span>
              {formatBirr(group.price_per_player)}{" "}
              {t("per player", "በአንድ ተጫዋች")}
            </span>
          </div>
        </dl>
      </CardContent>

      <CardFooter className="border-t border-border p-4">
        <Link
          href={`/groups/${group.id}`}
          className="w-full rounded-lg bg-pitch py-2 text-center text-sm font-semibold text-white transition-[background-color,transform] hover:bg-pitch-dark active:scale-[0.98] active:bg-pitch-dark"
        >
          {t("View & apply", "ይመልከቱ እና ያመልክቱ")}
        </Link>
      </CardFooter>
    </Card>
    </TiltCard>
  );
}
