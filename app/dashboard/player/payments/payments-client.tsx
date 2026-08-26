"use client";

import { AlertCircle, Wallet } from "lucide-react";
import { PlayerShell } from "@/components/player/player-shell";
import { useLanguage } from "@/lib/i18n";
import { formatBirr, formatMonth } from "@/lib/utils";
import type { PlayerStats } from "@/lib/data/player";
import type { PlayerDue } from "@/lib/data/groups";
import type { Profile } from "@/types/database";

export default function PaymentsClient({
  profile,
  stats,
  dues,
}: {
  profile: Profile;
  stats: PlayerStats;
  dues: PlayerDue[];
}) {
  const { t } = useLanguage();
  const owed = dues.filter((d) => d.status === "unpaid");

  const badge = (status: PlayerDue["status"]) =>
    status === "paid" ? (
      <span className="pk-badge pk-badge--success">{t("Paid", "ተከፍሏል")}</span>
    ) : status === "waived" ? (
      <span className="pk-badge pk-badge--muted">{t("Waived", "ተትቷል")}</span>
    ) : (
      <span className="pk-badge pk-badge--warning">{t("Unpaid", "አልተከፈለም")}</span>
    );

  return (
    <PlayerShell
      profile={profile}
      duesOwed={stats.duesOwed}
      notifCount={stats.notifCount}
      title="Payments"
      titleAm="ክፍያዎች"
    >
      <div className="pk-grid pk-grid--pf1" style={{ gridTemplateColumns: "1fr 1fr 1fr", marginTop: 0 }}>
        <section className="pk-card">
          <p className="pk-stat__label">{t("Dues owed", "ያለብዎት ክፍያ")}</p>
          <p
            className="pk-stat__value"
            style={{ justifyContent: "flex-start", color: stats.duesOwed > 0 ? "#fbbf24" : "#34d399" }}
          >
            {formatBirr(stats.duesOwed)}
          </p>
        </section>
        <section className="pk-card">
          <p className="pk-stat__label">{t("Total spent", "ጠቅላላ ወጪ")}</p>
          <p className="pk-stat__value" style={{ justifyContent: "flex-start" }}>
            {formatBirr(stats.totalSpent)}
          </p>
        </section>
        <section className="pk-card">
          <p className="pk-stat__label">{t("Months tracked", "የተከታተሉ ወራት")}</p>
          <p className="pk-stat__value" style={{ justifyContent: "flex-start" }}>
            {dues.length}
          </p>
        </section>
      </div>

      {owed.length > 0 && (
        <div
          className="pk-alert"
          style={{ borderColor: "rgba(251,191,36,.4)", background: "rgba(251,191,36,.1)", color: "#b45309" }}
        >
          <p className="m-0 flex items-center gap-2 font-bold">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {t(
              `You owe ${owed.length} monthly payment${owed.length > 1 ? "s" : ""}. Settle it with the field operator in person - they mark it paid.`,
              `${owed.length} ወርሃዊ ክፍያ አለብዎ። ከሜዳ አንቀሳቃሹ ጋር በአካል ያስተካክሉ፤ እርሳቸው እንደተከፈለ ያመለክታሉ።`,
            )}
          </p>
        </div>
      )}

      <section className="pk-card">
        <div className="pk-card__head">
          <span className="pk-card__icon">
            <Wallet className="h-3.5 w-3.5" />
          </span>
          <h2 className="pk-card__title">{t("Monthly dues", "ወርሃዊ ክፍያዎች")}</h2>
        </div>
        {dues.length === 0 ? (
          <div className="pk-empty">
            <p className="pk-empty__title">{t("No dues yet", "ገና ክፍያ የለም")}</p>
            <p className="pk-empty__sub">
              {t(
                "Once you are in a group, the operator's monthly ledger for you shows here.",
                "ቡድን ውስጥ ከገቡ በኋላ የአንቀሳቃሹ ወርሃዊ መዝገብ እዚህ ይታያል።",
              )}
            </p>
          </div>
        ) : (
          dues.map((d) => (
            <div key={d.id} className="pk-record__row" style={{ gap: "1rem" }}>
              <span className="min-w-0">
                <span className="block truncate font-semibold text-[var(--pk-ink-2)]">
                  {d.group?.title ?? t("Group", "ቡድን")}
                </span>
                <span className="block text-[0.78rem]">
                  {d.field?.name} · {formatMonth(d.period_month)}
                  {d.note ? ` · ${d.note}` : ""}
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-3">
                {badge(d.status)}
                <span className="font-bold">{formatBirr(d.amount)}</span>
              </span>
            </div>
          ))
        )}
      </section>
    </PlayerShell>
  );
}
