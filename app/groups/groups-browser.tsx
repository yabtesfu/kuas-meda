"use client";

import Link from "next/link";
import { useState } from "react";
import Image from "next/image";
import { ChevronRight, Plus, RotateCcw, Search, Sparkles, Users } from "lucide-react";
import { GroupCard, SKILL_LABEL } from "@/components/group-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { FilterSheet } from "@/components/fields/fields-browser";
import { segmentOf, shortTime } from "@/lib/fields/availability";
import { useLanguage } from "@/lib/i18n";
import { formatBirr, initials } from "@/lib/utils";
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
   * Rendered inside the player console, from the Find groups template: a
   * search pill and a chip row, the best match as the organizer's card and
   * the rest as compact rows.
   */
  embedded?: boolean;
}) {
  const { lang, t } = useLanguage();
  const [query, setQuery] = useState("");
  const [skill, setSkill] = useState<SkillLevel | "all">("all");
  const [availability, setAvailability] = useState("all");
  const [size, setSize] = useState("all");
  const [when, setWhen] = useState("all");
  const [sheetOpen, setSheetOpen] = useState(false);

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
    const q = query.toLowerCase();
    const sizes = [...new Set(groups.map((g) => g.field?.field_type).filter((x) => x != null))].sort();
    const rows = groups.filter((g) => {
      if (q && !g.title.toLowerCase().includes(q) && !g.field?.name.toLowerCase().includes(q) && !g.field?.sub_city.toLowerCase().includes(q)) return false;
      if (size !== "all" && g.field?.field_type !== size) return false;
      if (when === "evening" && !(g.slot && segmentOf(g.slot.start_time) === "evening")) return false;
      if (when === "weekend" && !(g.slot && [0, 6].includes(new Date(`${g.slot.date}T12:00:00Z`).getUTCDay()))) return false;
      if (skill !== "all" && g.skill_level !== skill) return false;
      if (availability === "open" && !(g.max_players - g.current_players > 0 && g.status === "open")) return false;
      return true;
    });
    const filtering = size !== "all" || when !== "all" || skill !== "all" || availability !== "all";
    const reset = () => {
      setSize("all");
      setWhen("all");
      setSkill("all");
      setAvailability("all");
    };
    // The desktop chips and the phone sheet drive the same four filters.
    const chips: [string, boolean, () => void][] = [
      [t("All", "ሁሉም"), !filtering, reset],
      ...sizes.map((sz) => [sz, size === sz, () => setSize(size === sz ? "all" : sz)] as [string, boolean, () => void]),
      [t("Evening", "ማታ"), when === "evening", () => setWhen(when === "evening" ? "all" : "evening")],
      [t("Weekend", "ቅዳሜና እሁድ"), when === "weekend", () => setWhen(when === "weekend" ? "all" : "weekend")],
      [t("Has spots", "ክፍት ቦታ ያለው"), availability === "open", () => setAvailability(availability === "open" ? "all" : "open")],
    ];
    const sheetMenus = [
      { id: "size", title: t("Field size", "የሜዳ መጠን"), value: size, onPick: setSize, options: [{ value: "all", label: t("Any size", "ማንኛውም መጠን") }, ...sizes.map((sz) => ({ value: sz, label: sz }))] },
      { id: "when", title: t("When", "መቼ"), value: when, onPick: setWhen, options: [{ value: "all", label: t("Any time", "ማንኛውም ሰዓት") }, { value: "evening", label: t("Evening", "ማታ") }, { value: "weekend", label: t("Weekend", "ቅዳሜና እሁድ") }] },
      { id: "skill", title: t("Skill level", "የክህሎት ደረጃ"), value: skill, onPick: (v: string) => setSkill(v as SkillLevel | "all"), options: [{ value: "all", label: t("Any skill level", "ማንኛውም የክህሎት ደረጃ") }, ...Object.entries(SKILL_LABEL).map(([k, v]) => ({ value: k, label: t(...v) }))] },
      { id: "spots", title: t("Availability", "ተገኝነት"), value: availability, onPick: setAvailability, options: [{ value: "all", label: t("All groups", "ሁሉም ቡድኖች") }, { value: "open", label: t("Has open spots", "ክፍት ቦታ ያለው") }] },
    ];
    const [lead, ...rest] = rows;
    const day = (iso: string, opts: Intl.DateTimeFormatOptions) =>
      new Date(`${iso}T12:00:00Z`).toLocaleDateString(lang === "am" ? "am-ET" : "en-US", { ...opts, timeZone: "UTC" });
    const level = (g: GroupWithRelations) => (SKILL_LABEL[g.skill_level] ? t(...SKILL_LABEL[g.skill_level]) : g.skill_level);
    const names = (g: GroupWithRelations) =>
      (g.members ?? []).filter((m) => m.status === "active" && m.player?.full_name).map((m) => m.player!.full_name);

    return (
      <div className="pk-gb">
        <div className="pk-fb__search">
          <label className="pk-fb__input">
            <Search className="h-4 w-4 flex-shrink-0" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("Search groups, fields or areas", "ቡድን፣ ሜዳ ወይም አካባቢ ይፈልጉ")}
              aria-label={t("Search groups", "ቡድኖችን ይፈልጉ")}
            />
          </label>
          <FilterSheet
            menus={sheetMenus}
            open={sheetOpen}
            active={filtering}
            onToggle={() => setSheetOpen((v) => !v)}
            onClear={reset}
            label={t("Clear filters", "ማጣሪያዎችን ያጽዱ")}
            embedded
          />
        </div>
        <div className="pk-fb__chips pk-gb__chips">
          {chips.map(([label, on, pick]) => (
            <button key={label} type="button" onClick={pick} aria-pressed={on} className={`pk-fb__chip ${on ? "is-on" : ""}`}>
              {label}
            </button>
          ))}
        </div>

        {lead ? (
          <div className="pk-gb__grid">
            <article className="pk-gb__lead">
              <div className="pk-gb__org">
                <div className="pk-gb__who">
                  <span className="pk-gb__avatar">{initials(lead.organizer?.full_name ?? lead.title)}</span>
                  <div className="min-w-0">
                    <p className="pk-gb__name">
                      {lead.organizer ? (
                        <Link href={`/players/${lead.organizer.id}`} className="pk-playerlink">
                          {lead.organizer.full_name}
                        </Link>
                      ) : (
                        t("Organizer", "አዘጋጅ")
                      )}
                    </p>
                    <p className="pk-gb__sub">
                      {t("Organizer", "አዘጋጅ")}
                      {lead.organizer ? ` · ${t(`${lead.organizer.reliability_score}% reliable`, `${lead.organizer.reliability_score}% ታማኝ`)}` : ""}
                      {" · "}
                      {level(lead)}
                    </p>
                  </div>
                </div>
                <Link href={`/groups/${lead.id}`} className="pk-btn pk-btn--primary pk-gb__apply">
                  {t("Apply", "ያመልክቱ")}
                </Link>
              </div>
              <Link href={`/groups/${lead.id}`} className="pk-gb__photo">
                {lead.field?.image_url ? (
                  <Image src={lead.field.image_url} alt="" fill sizes="(max-width: 820px) 100vw, 560px" className="pk-fbt__img object-cover" />
                ) : null}
                <span aria-hidden className="pk-gb__scrim" />
                {lead.slot && (
                  <span className="pk-gb__when">
                    {day(lead.slot.date, { weekday: "short" })} · {shortTime(lead.slot.start_time)} {t("to", "እስከ")} {shortTime(lead.slot.end_time)}
                  </span>
                )}
                <span className="pk-gb__caption">
                  <b>{lead.title}</b>
                  <small>
                    {lead.field?.name} · {lead.field?.sub_city} · {formatBirr(lead.price_per_player)} {t("per player", "ለአንድ ተጫዋች")}
                  </small>
                </span>
              </Link>
              <div className="pk-gb__foot">
                <div className="pk-gb__joined">
                  {names(lead).length > 0 && (
                    <span className="pk-stack pk-stack--sm" aria-hidden>
                      {names(lead).slice(0, 2).map((n, i) => (
                        <span key={i} className="pk-stack__i">{initials(n)}</span>
                      ))}
                      {lead.current_players > 2 && <span className="pk-stack__i pk-stack__i--more">+{lead.current_players - 2}</span>}
                    </span>
                  )}
                  <span>
                    {t(`${lead.current_players} of ${lead.max_players} joined`, `${lead.current_players} ከ${lead.max_players} ተቀላቅለዋል`)} ·{" "}
                    <b>{t(`${lead.max_players - lead.current_players} spot${lead.max_players - lead.current_players === 1 ? "" : "s"} left`, `${lead.max_players - lead.current_players} ቦታ ቀርቷል`)}</b>
                  </span>
                </div>
                <span className="pk-ring" title={t("Match score", "የተዛማጅነት ውጤት")}>
                  <svg viewBox="0 0 46 46" aria-hidden>
                    <circle className="pk-ring__track" cx="23" cy="23" r="19" />
                    <circle className="pk-ring__fill" cx="23" cy="23" r="19" style={{ strokeDasharray: `${(((lead.match_score ?? 0) / 100) * 119.4).toFixed(1)} 119.4` }} />
                  </svg>
                  <small>{lead.match_score ?? 0}%</small>
                </span>
              </div>
            </article>

            {rest.length > 0 && (
              <div className="pk-gb__rows">
                {rest.map((g) => {
                  const spots = g.max_players - g.current_players;
                  return (
                    <Link key={g.id} href={`/groups/${g.id}`} className="pk-gb__row">
                      <span className={`pk-dblock pk-dblock--tint ${spots > 0 ? "" : "is-muted"}`}>
                        {g.slot ? (
                          <>
                            <span>{day(g.slot.date, { weekday: "short" })}</span>
                            <b>{day(g.slot.date, { day: "numeric" })}</b>
                          </>
                        ) : (
                          <Users className="h-5 w-5" />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="pk-gb__title">{g.title}</span>
                        <span className="pk-gb__meta">
                          {g.field?.name}
                          {g.slot && ` · ${shortTime(g.slot.start_time)} ${t("to", "እስከ")} ${shortTime(g.slot.end_time)}`} · {formatBirr(g.price_per_player)}
                        </span>
                        <span className="pk-gb__line">
                          <b>{t(`${g.match_score ?? 0}% match`, `${g.match_score ?? 0}% ተዛማጅ`)}</b> · {level(g)} ·{" "}
                          {t(`${g.current_players} of ${g.max_players}`, `${g.current_players} ከ${g.max_players}`)}
                        </span>
                      </span>
                      <span className="pk-gb__go" aria-hidden>
                        <ChevronRight className="h-[18px] w-[18px]" />
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="pk-empty">
            <p className="pk-empty__title">{t("No groups match your filters yet.", "እስካሁን ከማጣሪያዎችዎ ጋር የሚዛመድ ቡድን የለም")}</p>
            <p className="pk-empty__sub">
              {query || filtering
                ? t("Widen the search, or start the game yourself.", "ፍለጋውን ያስፉ፣ ወይም ጨዋታውን እራስዎ ይጀምሩ።")
                : t("Nothing is open right now. New groups go up daily.", "አሁን ክፍት የለም። አዲስ ቡድኖች በየቀኑ ይወጣሉ።")}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {(query || filtering) && (
                <button type="button" onClick={() => { setQuery(""); reset(); }} className="pk-btn pk-btn--secondary pk-btn--sm">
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
          {/* Sorted by match banner */}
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
