"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Search, Plus, Sparkles } from "lucide-react";
import { GroupCard } from "@/components/group-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { getGroups } from "@/lib/mock-data";
import { DEMO_USERS } from "@/lib/mock-data";
import { computeMatchScore } from "@/lib/match-score";
import { useT } from "@/lib/i18n";
import type { SkillLevel } from "@/types/database";

export default function GroupsPage() {
  const t = useT();
  // For the demo, match scores are computed against the seeded demo player.
  const player = DEMO_USERS.player;

  const groups = useMemo(
    () =>
      getGroups()
        .map((g) => ({ ...g, match_score: computeMatchScore(player, g) }))
        .sort((a, b) => (b.match_score ?? 0) - (a.match_score ?? 0)),
    [player],
  );

  const [query, setQuery] = useState("");
  const [skill, setSkill] = useState<SkillLevel | "all">("all");
  const [availability, setAvailability] = useState("all");

  const filtered = groups.filter((g) => {
    const q = query.toLowerCase();
    const matchesQuery =
      !q ||
      g.title.toLowerCase().includes(q) ||
      g.field?.name.toLowerCase().includes(q) ||
      g.field?.sub_city.toLowerCase().includes(q);
    const matchesSkill = skill === "all" || g.skill_level === skill;
    const spotsLeft = g.max_players - g.current_players;
    const matchesAvail =
      availability === "all" ||
      (availability === "open" && spotsLeft > 0 && g.status === "open");
    return matchesQuery && matchesSkill && matchesAvail;
  });

  return (
    <div className="container py-10">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">
            {t("Open football groups", "ክፍት የእግር ኳስ ቡድኖች")}
          </h1>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            {t(
              "Join a game that fits you. Each group shows a",
              "የሚስማማዎትን ጨዋታ ይቀላቀሉ። እያንዳንዱ ቡድን",
            )}{" "}
            <span className="font-medium text-foreground">
              {t("match score", "የተዛማጅነት ውጤት")}
            </span>{" "}
            {t(
              "based on distance, skill level, reliability and timing.",
              "ያሳያል፣ ይህም በርቀት፣ በክህሎት ደረጃ፣ በአስተማማኝነት እና በጊዜ ላይ የተመሠረተ ነው",
            )}
          </p>
        </div>
        <Button asChild>
          <Link href="/groups/create">
            <Plus className="h-4 w-4" /> {t("Create a group", "ቡድን ይፍጠሩ")}
          </Link>
        </Button>
      </div>

      <div className="mb-4 flex items-center gap-2 rounded-lg bg-pitch-100 px-3 py-2 text-sm text-pitch-dark dark:bg-pitch/15 dark:text-pitch-light">
        <Sparkles className="h-4 w-4" />
        {t("Sorted by best match for", "በተሻለ ተዛማጅነት የተደረደረ ለ")}{" "}
        <strong>{player.full_name}</strong>{" "}
        {t(`(${player.skill_level} level)`, `(${player.skill_level} ደረጃ)`)}
      </div>

      {/* Filters */}
      <div className="mb-8 grid gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-[1fr_180px_180px]">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder={t(
              "Search groups, fields or areas…",
              "ቡድን፣ ሜዳ ወይም አካባቢ ይፈልጉ…",
            )}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select
          value={skill}
          onChange={(e) => setSkill(e.target.value as SkillLevel | "all")}
        >
          <option value="all">{t("Any skill level", "ማንኛውም የክህሎት ደረጃ")}</option>
          <option value="beginner">{t("Beginner", "ጀማሪ")}</option>
          <option value="intermediate">{t("Intermediate", "መካከለኛ")}</option>
          <option value="advanced">{t("Advanced", "የተራቀቀ")}</option>
          <option value="mixed">{t("Mixed level", "የተቀላቀለ ደረጃ")}</option>
        </Select>
        <Select
          value={availability}
          onChange={(e) => setAvailability(e.target.value)}
        >
          <option value="all">{t("All groups", "ሁሉም ቡድኖች")}</option>
          <option value="open">{t("Has open spots", "ክፍት ቦታ ያለው")}</option>
        </Select>
      </div>

      <div className="mb-4">
        <Badge variant="muted">
          {t(`${filtered.length} groups`, `${filtered.length} ቡድኖች`)}
        </Badge>
      </div>

      {filtered.length > 0 ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((group) => (
            <GroupCard
              key={group.id}
              group={group}
              matchScore={group.match_score}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-border py-20 text-center text-muted-foreground">
          {t(
            "No groups match your filters yet.",
            "እስካሁን ከማጣሪያዎችዎ ጋር የሚዛመድ ቡድን የለም",
          )}
        </div>
      )}
    </div>
  );
}
