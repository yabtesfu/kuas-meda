"use client";

import Link from "next/link";
import { useState } from "react";
import { Search, Plus, Sparkles } from "lucide-react";
import { GroupCard } from "@/components/group-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useT } from "@/lib/i18n";
import type { GroupWithRelations, SkillLevel } from "@/types/database";

export function GroupsBrowser({
  groups,
  playerName,
  playerSkill,
  embedded = false,
}: {
  groups: GroupWithRelations[];
  playerName: string;
  playerSkill: SkillLevel;
  /**
   * Rendered inside the player console. The rail and PlayerPageHead carry the
   * chrome, so the hero band and the two full bleed canvases come off and the
   * filters move onto a console card.
   */
  embedded?: boolean;
}) {
  const t = useT();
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
    <div>
      {/* Cinematic hero band, guests and the public directory only */}
      {!embedded && (
      <section className="kx-canvas-dark">
        <div className="container py-14 sm:py-20">
          <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <span className="kx-eyebrow kx-eyebrow--on-dark">
                {t("Open directory", "ክፍት ማውጫ")}
              </span>
              <h1 className="kx-display mt-5 text-white">
                {t("Open football groups", "ክፍት የእግር ኳስ ቡድኖች")}
              </h1>
              <p className="kx-lead mt-5 text-white/70">
                {t(
                  "Join a game that fits you. Each group shows a",
                  "የሚስማማዎትን ጨዋታ ይቀላቀሉ። እያንዳንዱ ቡድን",
                )}{" "}
                <span className="font-medium text-white">
                  {t("match score", "የተዛማጅነት ውጤት")}
                </span>{" "}
                {t(
                  "based on distance, skill level, reliability and timing.",
                  "ያሳያል፣ ይህም በርቀት፣ በክህሎት ደረጃ፣ በአስተማማኝነት እና በጊዜ ላይ የተመሠረተ ነው",
                )}
              </p>
            </div>
            <Button asChild size="lg" variant="outline" className="shrink-0">
              <Link href="/groups/create">
                <Plus className="h-4 w-4" /> {t("Create a group", "ቡድን ይፍጠሩ")}
              </Link>
            </Button>
          </div>
        </div>
      </section>
      )}

      {/* Filters + results */}
      <section className={embedded ? "" : "kx-canvas-light"}>
        <div className={embedded ? "" : "container py-12 sm:py-16"}>
          {/* Sorted-by-match banner */}
          <div className="inline-flex items-center gap-2 rounded-full bg-pitch-100 px-4 py-2 text-sm text-pitch-dark dark:bg-pitch/15 dark:text-pitch-light">
            <Sparkles className="h-4 w-4 shrink-0" />
            <span>
              {t("Sorted by best match for", "በተሻለ ተዛማጅነት የተደረደረ ለ")}{" "}
              <strong>{playerName}</strong>{" "}
              {t(`(${playerSkill} level)`, `(${playerSkill} ደረጃ)`)}
            </span>
          </div>

          {/* Filters */}
          <div
            className={`mt-6 grid gap-3 p-4 sm:grid-cols-[1fr_180px_180px] ${
              embedded
                ? "rounded-[1.25rem] border border-[var(--pk-line)] bg-[var(--pk-card)]"
                : "rounded-2xl border border-border bg-card shadow-sm"
            }`}
          >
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
              <option value="all">
                {t("Any skill level", "ማንኛውም የክህሎት ደረጃ")}
              </option>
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

          <div className="mb-8 mt-6">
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
            <div
              className={
                embedded
                  ? "pk-empty"
                  : "rounded-2xl border border-dashed border-border bg-card/60 py-20 text-center text-muted-foreground"
              }
            >
              {t(
                "No groups match your filters yet.",
                "እስካሁን ከማጣሪያዎችዎ ጋር የሚዛመድ ቡድን የለም",
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
