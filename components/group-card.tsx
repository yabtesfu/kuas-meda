"use client";

import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  MapPin,
  Users,
  Calendar,
  Wallet,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { MatchScoreBadge } from "@/components/match-score";
import { TiltCard } from "@/components/tilt-card";
import { matchScoreLabel } from "@/lib/match-score";
import { formatBirr, formatDate, formatTimeRange } from "@/lib/utils";
import { useLanguage } from "@/lib/i18n";
import type { GroupWithRelations } from "@/types/database";

export const SKILL_LABEL: Record<string, [string, string]> = {
  beginner: ["Beginner", "ጀማሪ"],
  intermediate: ["Intermediate", "መካከለኛ"],
  advanced: ["Advanced", "ከፍተኛ"],
  mixed: ["Mixed level", "ድብልቅ ደረጃ"],
};

const SCORE_LABEL: Record<string, [string, string]> = {
  "Great match": ["Great match", "ምርጥ ተዛማጅ"],
  "Good match": ["Good match", "ጥሩ ተዛማጅ"],
  "Possible match": ["Possible match", "የሚቻል ተዛማጅ"],
};

/** A group with this few seats left is about to close, so the count turns amber. */
const TIGHT_SPOTS = 3;

export function GroupCard({
  group,
  matchScore,
  embedded = false,
}: {
  group: GroupWithRelations;
  matchScore?: number;
  /**
   * Rendered inside the player console. The card wears the console tokens and
   * rises on scroll like every other .pk-card; the tilt is for the marketing
   * directory only.
   */
  embedded?: boolean;
}) {
  const { lang, t } = useLanguage();
  const spotsLeft = group.max_players - group.current_players;

  if (embedded) {
    const spotsTone =
      spotsLeft <= 0
        ? "pk-badge--danger"
        : spotsLeft <= TIGHT_SPOTS
          ? "pk-badge--warning"
          : "pk-badge--muted";
    const slotDate = group.slot
      ? new Date(`${group.slot.date}T12:00:00Z`).toLocaleDateString(
          lang === "am" ? "am-ET" : "en-US",
          { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" },
        )
      : null;

    return (
      <section className="pk-card flex h-full flex-col">
        <div className="flex items-start justify-between gap-3">
          <span className="pk-badge pk-badge--muted">
            {t(...SKILL_LABEL[group.skill_level])}
          </span>
          {typeof matchScore === "number" && <ScoreDial score={matchScore} />}
        </div>

        <Link
          href={`/groups/${group.id}`}
          className="mt-3 block no-underline"
        >
          <h3 className="m-0 text-[0.95rem] font-bold leading-snug text-[var(--pk-ink-2)] transition-colors hover:text-[var(--pk-green)]">
            {group.title}
          </h3>
        </Link>
        <p className="mt-1 line-clamp-2 text-[0.82rem] leading-relaxed text-[var(--pk-muted)]">
          {group.description}
        </p>

        <ul className="mt-4 flex-1 space-y-2 text-[0.82rem] text-[var(--pk-muted)]">
          <li className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-[var(--pk-green)]" />
            <span className="truncate">
              {group.field?.name} · {group.field?.sub_city}
            </span>
          </li>
          {group.slot && (
            <li className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 shrink-0 text-[var(--pk-green)]" />
              <span className="truncate">
                {slotDate} ·{" "}
                {formatTimeRange(group.slot.start_time, group.slot.end_time)}
              </span>
            </li>
          )}
          <li className="flex items-center gap-2">
            <Users className="h-4 w-4 shrink-0 text-[var(--pk-green)]" />
            <span>
              {t(
                `${group.current_players} of ${group.max_players} players`,
                `${group.current_players} ከ${group.max_players} ተጫዋቾች`,
              )}
            </span>
          </li>
        </ul>

        <div className="mt-4 flex items-center justify-between gap-3 border-t border-[var(--pk-line)] pt-4">
          <div className="min-w-0">
            <p className="m-0 text-[1.05rem] font-extrabold leading-none text-[var(--pk-green)]">
              {formatBirr(group.price_per_player)}
            </p>
            <p className="m-0 mt-1 text-[0.68rem] text-[var(--pk-faint)]">
              {t("per player", "በአንድ ተጫዋች")}
            </p>
          </div>
          <span className={`pk-badge ${spotsTone}`}>
            {spotsLeft > 0
              ? t(`${spotsLeft} spots left`, `${spotsLeft} ቀሪ ቦታዎች`)
              : t("Full", "ሞልቷል")}
          </span>
        </div>

        <Link
          href={`/groups/${group.id}`}
          className="pk-btn pk-btn--primary pk-btn--sm mt-4 w-full"
        >
          {t("View group", "ቡድን ይመልከቱ")}
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </section>
    );
  }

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

/**
 * The match score as a small dial, the overview's ring at card scale. The
 * stroke follows the score's tone: pitch for a great fit, amber for a fair
 * one, grey when it is only possible.
 */
function ScoreDial({ score }: { score: number }) {
  const { t } = useLanguage();
  const { label, tone } = matchScoreLabel(score);
  const shown = Math.max(0, Math.min(100, score));
  const C = 2 * Math.PI * 17;
  const stroke =
    tone === "high"
      ? "var(--pk-green)"
      : tone === "mid"
        ? "#fbbf24"
        : "var(--pk-dim)";
  const caption = t(...SCORE_LABEL[label]);

  return (
    <div className="flex shrink-0 items-center gap-2" title={caption}>
      <div className="relative h-11 w-11">
        <svg viewBox="0 0 44 44" width={44} height={44} aria-hidden>
          <circle cx={22} cy={22} r={17} fill="none" stroke="var(--pk-track)" strokeWidth={4} />
          <circle
            cx={22}
            cy={22}
            r={17}
            fill="none"
            stroke={stroke}
            strokeWidth={4}
            strokeLinecap="round"
            strokeDasharray={`${((C * shown) / 100).toFixed(1)} ${C.toFixed(1)}`}
            transform="rotate(-90 22 22)"
          />
        </svg>
        <span className="absolute inset-0 grid place-items-center text-[0.66rem] font-extrabold text-[var(--pk-ink-2)]">
          {shown}%
        </span>
      </div>
      <span className="max-w-[4.5rem] text-[0.66rem] font-semibold leading-tight text-[var(--pk-faint)]">
        {caption}
      </span>
    </div>
  );
}
