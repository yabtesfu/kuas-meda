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
import type { SkillLevel } from "@/types/database";

export default function GroupsPage() {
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
            Open football groups
          </h1>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            Join a game that fits you. Each group shows a{" "}
            <span className="font-medium text-foreground">match score</span> based
            on distance, skill, position, reliability and timing.
          </p>
        </div>
        <Button asChild>
          <Link href="/groups/create">
            <Plus className="h-4 w-4" /> Create a group
          </Link>
        </Button>
      </div>

      <div className="mb-4 flex items-center gap-2 rounded-lg bg-pitch-100 px-3 py-2 text-sm text-pitch-dark">
        <Sparkles className="h-4 w-4" />
        Sorted by best match for{" "}
        <strong>{player.full_name}</strong> ({player.skill_level},{" "}
        {player.preferred_position})
      </div>

      {/* Filters */}
      <div className="mb-8 grid gap-3 rounded-2xl border border-border bg-white p-4 sm:grid-cols-[1fr_180px_180px]">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search groups, fields or areas…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select
          value={skill}
          onChange={(e) => setSkill(e.target.value as SkillLevel | "all")}
        >
          <option value="all">Any skill level</option>
          <option value="beginner">Beginner</option>
          <option value="intermediate">Intermediate</option>
          <option value="advanced">Advanced</option>
          <option value="mixed">Mixed level</option>
        </Select>
        <Select
          value={availability}
          onChange={(e) => setAvailability(e.target.value)}
        >
          <option value="all">All groups</option>
          <option value="open">Has open spots</option>
        </Select>
      </div>

      <div className="mb-4">
        <Badge variant="muted">{filtered.length} groups</Badge>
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
          No groups match your filters yet.
        </div>
      )}
    </div>
  );
}
