"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronDown, Plus, RotateCcw, Search, Sparkles } from "lucide-react";
import { GroupCard, SKILL_LABEL } from "@/components/group-card";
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

  const skillOptions = (
    <>
      <option value="all">
        {t("Any skill level", "ማንኛውም የክህሎት ደረጃ")}
      </option>
      <option value="beginner">{t("Beginner", "ጀማሪ")}</option>
      <option value="intermediate">{t("Intermediate", "መካከለኛ")}</option>
      <option value="advanced">{t("Advanced", "የተራቀቀ")}</option>
      <option value="mixed">{t("Mixed level", "የተቀላቀለ ደረጃ")}</option>
    </>
  );
  const availabilityOptions = (
    <>
      <option value="all">{t("All groups", "ሁሉም ቡድኖች")}</option>
      <option value="open">{t("Has open spots", "ክፍት ቦታ ያለው")}</option>
    </>
  );

  if (embedded) {
    const filtering = query !== "" || skill !== "all" || availability !== "all";
    const reset = () => {
      setQuery("");
      setSkill("all");
      setAvailability("all");
    };
    const skillLabel = SKILL_LABEL[playerSkill]
      ? t(...SKILL_LABEL[playerSkill])
      : playerSkill;

    return (
      <div className="grid gap-5">
        <section className="pk-card">
          <div className="pk-card__head pk-card__head--between">
            <div>
              <span className="pk-card__icon">
                <Sparkles className="h-4 w-4" />
              </span>
              <div>
                <h2 className="pk-card__title">
                  {t("Sorted by best match", "በተሻለ ተዛማጅነት የተደረደረ")}
                </h2>
                <p className="pk-card__desc">
                  {t(
                    `For ${playerName} · ${skillLabel} level`,
                    `ለ${playerName} · ${skillLabel} ደረጃ`,
                  )}
                </p>
              </div>
            </div>
            <span className="pk-badge pk-badge--success">
              {t(`${filtered.length} groups`, `${filtered.length} ቡድኖች`)}
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-[1fr_190px_190px]">
            <label className="relative block">
              <span className="sr-only">{t("Search groups", "ቡድኖችን ይፈልጉ")}</span>
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--pk-faint)]" />
              <input
                type="search"
                className="pk-input !pl-10"
                placeholder={t(
                  "Search groups, fields or areas…",
                  "ቡድን፣ ሜዳ ወይም አካባቢ ይፈልጉ…",
                )}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <label className="relative block">
              <span className="sr-only">{t("Skill level", "የክህሎት ደረጃ")}</span>
              <select
                className="pk-input appearance-none !pr-9"
                value={skill}
                onChange={(e) => setSkill(e.target.value as SkillLevel | "all")}
              >
                {skillOptions}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--pk-faint)]" />
            </label>
            <label className="relative block">
              <span className="sr-only">{t("Availability", "ተገኝነት")}</span>
              <select
                className="pk-input appearance-none !pr-9"
                value={availability}
                onChange={(e) => setAvailability(e.target.value)}
              >
                {availabilityOptions}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--pk-faint)]" />
            </label>
          </div>
        </section>

        {filtered.length > 0 ? (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map((group) => (
              <GroupCard
                key={group.id}
                group={group}
                matchScore={group.match_score}
                embedded
              />
            ))}
          </div>
        ) : (
          <div className="pk-empty">
            <p className="pk-empty__title">
              {t(
                "No groups match your filters yet.",
                "እስካሁን ከማጣሪያዎችዎ ጋር የሚዛመድ ቡድን የለም",
              )}
            </p>
            <p className="pk-empty__sub">
              {filtering
                ? t(
                    "Widen the search, or start the game yourself.",
                    "ፍለጋውን ያስፉ፣ ወይም ጨዋታውን እራስዎ ይጀምሩ።",
                  )
                : t(
                    "Nothing is open right now. New groups go up daily.",
                    "አሁን ክፍት የለም። አዲስ ቡድኖች በየቀኑ ይወጣሉ።",
                  )}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {filtering && (
                <button
                  type="button"
                  onClick={reset}
                  className="pk-btn pk-btn--secondary pk-btn--sm"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {t("Clear filters", "ማጣሪያዎችን ያጽዱ")}
                </button>
              )}
              <Link href="/groups/create" className="pk-btn pk-btn--primary pk-btn--sm">
                <Plus className="h-3.5 w-3.5" />
                {t("Create a group", "ቡድን ይፍጠሩ")}
              </Link>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div>
      {/* Cinematic hero band, guests and the public directory only */}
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

      {/* Filters + results */}
      <section className="kx-canvas-light">
        <div className="container py-12 sm:py-16">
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
          <div className="mt-6 grid gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm sm:grid-cols-[1fr_180px_180px]">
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
              {skillOptions}
            </Select>
            <Select
              value={availability}
              onChange={(e) => setAvailability(e.target.value)}
            >
              {availabilityOptions}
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
            <div className="rounded-2xl border border-dashed border-border bg-card/60 py-20 text-center text-muted-foreground">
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
