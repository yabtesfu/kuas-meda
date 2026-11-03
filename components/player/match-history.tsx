"use client";

// The "Match history" table shared by the profile and the Matches page.

import Link from "next/link";
import { useLanguage } from "@/lib/i18n";
import { formatBirr } from "@/lib/utils";
import type { MatchRow } from "@/lib/data/player";

export function matchDateLabel(row: MatchRow, lang: string): string {
  const d = new Date(`${row.date}T12:00:00Z`);
  const day = d.toLocaleDateString(lang === "am" ? "am-ET" : "en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  const hm = (x: string) => x.slice(0, 5);
  return `${day} · ${hm(row.start)} ${lang === "am" ? "እስከ" : "to"} ${hm(row.end)}`;
}

/**
 * The history as rows: a date block, the group and field, the outcome pill.
 * Another player's rows link to the field, since a group the viewer is not
 * in cannot be read.
 */
export function MatchRows({ rows, linkTo = "group" }: { rows: MatchRow[]; linkTo?: "group" | "field" }) {
  const { lang, t } = useLanguage();
  const day = (iso: string, opts: Intl.DateTimeFormatOptions) =>
    new Date(`${iso}T12:00:00Z`).toLocaleDateString(lang === "am" ? "am-ET" : "en-US", { ...opts, timeZone: "UTC" });
  if (rows.length === 0) {
    return <p className="pk-railempty">{t("No games on record yet.", "እስካሁን ምንም ጨዋታ የለም።")}</p>;
  }
  return (
    <>
      {rows.map((r) => (
        <Link key={`${r.id}-${r.date}`} href={linkTo === "field" ? `/fields/${r.fieldId}` : `/groups/${r.groupId}`} className="pk-mt-hist__row">
          <span className="pk-dblock pk-dblock--muted">
            <span>{day(r.date, { month: "short" })}</span>
            <b>{day(r.date, { day: "2-digit" })}</b>
          </span>
          <span className="min-w-0 flex-1">
            <span className="pk-mt-hist__name">{r.title}</span>
            <span className="pk-mt-hist__meta">
              {r.fieldName} · {r.subCity}
              {r.price > 0 && ` · ${formatBirr(r.price)}`}
            </span>
          </span>
          <span className={`pk-pill ${r.status === "attended" ? "pk-pill--ok" : r.status === "upcoming" ? "pk-pill--warn" : "pk-pill--muted"}`}>
            {r.status === "attended" ? t("Played", "ተጫውተዋል") : r.status === "upcoming" ? t("Upcoming", "መጪ") : t("Removed", "ተወግደዋል")}
          </span>
        </Link>
      ))}
    </>
  );
}
