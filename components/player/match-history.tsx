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

export function MatchHistoryTable({
  rows,
  quiet = false,
}: {
  rows: MatchRow[];
  /** Render nothing at all when there are no rows (the profile's choice). */
  quiet?: boolean;
}) {
  const { lang, t } = useLanguage();

  if (rows.length === 0 && quiet) return null;
  if (rows.length === 0) {
    return (
      <div className="pk-empty">
        <p className="pk-empty__title">{t("No matches yet", "ገና ጨዋታ የለም")}</p>
        <p className="pk-empty__sub">
          {t("Join an open group and your games will show up here.", "ክፍት ቡድን ይቀላቀሉ፤ ጨዋታዎችዎ እዚህ ይታያሉ።")}
        </p>
        <Link href="/groups" className="pk-btn pk-btn--primary pk-btn--sm">
          {t("Find a game", "ጨዋታ ያግኙ")}
        </Link>
      </div>
    );
  }

  const badge = (status: MatchRow["status"]) => {
    switch (status) {
      case "attended":
        return <span className="pk-badge pk-badge--success">{t("Attended", "ተገኝተዋል")}</span>;
      case "upcoming":
        return <span className="pk-badge pk-badge--info">{t("Upcoming", "መጪ")}</span>;
      default:
        return <span className="pk-badge pk-badge--danger">{t("Removed", "ተወግደዋል")}</span>;
    }
  };

  return (
    <div>
      <div className="pk-table__head">
        <span>{t("Group", "ቡድን")}</span>
        <span>{t("Field", "ሜዳ")}</span>
        <span>{t("Date", "ቀን")}</span>
        <span>{t("Status", "ሁኔታ")}</span>
        <span className="text-right">{t("Paid", "ክፍያ")}</span>
      </div>
      {rows.map((m) => (
        <div key={`${m.id}-${m.date}`} className="pk-table__row">
          <span>
            <Link href={`/groups/${m.id}`} className="no-underline hover:text-[var(--pk-green)]">
              {m.title}
            </Link>
          </span>
          <span>
            <Link
              href={`/fields/${m.fieldId}`}
              className="text-[var(--pk-muted)] no-underline hover:text-[var(--pk-green)]"
            >
              {m.fieldName}
            </Link>{" "}
            · {m.subCity}
          </span>
          <span className="pk-table__date">{matchDateLabel(m, lang)}</span>
          <span>{badge(m.status)}</span>
          <span className="pk-table__paid">{formatBirr(m.price)}</span>
        </div>
      ))}
    </div>
  );
}
