"use client";

import Link from "next/link";
import { AlertCircle, CalendarRange, ShieldCheck, Users, Wallet } from "lucide-react";
import {
  PlayerShell,
  PlayerPageHead,
  PlayerFootNote,
} from "@/components/player/player-shell";
import { useLanguage } from "@/lib/i18n";
import { formatBirr, formatMonth } from "@/lib/utils";
import type { PlayerStats } from "@/lib/data/player";
import type { PlayerDue } from "@/lib/data/groups";
import type { Profile } from "@/types/database";

/** Percentage, clamped and rounded, safe when the denominator is zero. */
const pct = (part: number, whole: number) =>
  whole <= 0 ? 0 : Math.max(0, Math.min(100, Math.round((part / whole) * 100)));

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
  const seasonSpend = stats.seasonSpend.reduce((a, b) => a + b, 0);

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
      <PlayerPageHead
        title={t("Payments", "ክፍያዎች")}
        actions={
          <Link href="/dashboard/player/matches" className="pk-ghostbtn">
            <CalendarRange className="h-3.5 w-3.5" />
            {t("See the matches behind them", "ከኋላቸው ያሉትን ጨዋታዎች ይመልከቱ")}
          </Link>
        }
      />

      <div className="pk-tiles">
        <div className={`pk-tile ${stats.duesOwed > 0 ? "pk-tile--teal" : "pk-tile--mint"}`}>
          <span className="pk-tile__icon">
            <Wallet className="h-[18px] w-[18px]" />
          </span>
          <p className="pk-tile__value">{formatBirr(stats.duesOwed)}</p>
          <p className="pk-tile__label">{t("Dues owed", "ያለብዎት ክፍያ")}</p>
          {/* Strip: the share of every due raised against them that is settled. */}
          <div className="pk-tile__strip">
            <div style={{ width: `${stats.paymentsPct}%` }} />
          </div>
        </div>
        <div className="pk-tile pk-tile--pitch">
          <span className="pk-tile__icon">
            <Wallet className="h-[18px] w-[18px]" />
          </span>
          <p className="pk-tile__value">{formatBirr(stats.totalSpent)}</p>
          <p className="pk-tile__label">{t("Total spent", "ጠቅላላ ወጪ")}</p>
          {/* Strip: the share of everything they have ever paid that fell in this season. */}
          <div className="pk-tile__strip">
            <div style={{ width: `${pct(seasonSpend, stats.totalSpent)}%` }} />
          </div>
        </div>
        <div className="pk-tile pk-tile--navy">
          <span className="pk-tile__icon">
            <CalendarRange className="h-[18px] w-[18px]" />
          </span>
          <p className="pk-tile__value">{dues.length}</p>
          <p className="pk-tile__label">{t("Months tracked", "የተከታተሉ ወራት")}</p>
          {/* Strip: how many of those months are closed, paid or waived. */}
          <div className="pk-tile__strip">
            <div style={{ width: `${pct(dues.length - owed.length, dues.length)}%` }} />
          </div>
        </div>
        <div className="pk-tile pk-tile--mint">
          <span className="pk-tile__icon">
            <ShieldCheck className="h-[18px] w-[18px]" />
          </span>
          <p className="pk-tile__value">{stats.paymentsPct}%</p>
          <p className="pk-tile__label">{t("Payments on time", "በሰዓቱ ክፍያ")}</p>
          {/* Strip: the score itself. */}
          <div className="pk-tile__strip">
            <div style={{ width: `${stats.paymentsPct}%` }} />
          </div>
        </div>
      </div>

      {owed.length > 0 && (
        <div
          role="alert"
          className="pk-alert flex items-start gap-2 text-[#dc2626] dark:text-[#f87171]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="min-w-0">
            <p className="m-0 font-bold">
              {t(
                `You owe ${owed.length} monthly payment${owed.length > 1 ? "s" : ""}, ${formatBirr(stats.duesOwed)} in all.`,
                `${owed.length} ወርሃዊ ክፍያ አለብዎ፣ በጠቅላላ ${formatBirr(stats.duesOwed)}።`,
              )}
            </p>
            <p className="m-0 mt-0.5 opacity-90">
              {t(
                "Settle it with the field operator in person. They mark it paid.",
                "ከሜዳ አንቀሳቃሹ ጋር በአካል ያስተካክሉ፤ እርሳቸው እንደተከፈለ ያመለክታሉ።",
              )}
            </p>
          </div>
        </div>
      )}

      <section className="pk-card">
        <div className="pk-card__head">
          <span className="pk-card__icon">
            <Wallet className="h-3.5 w-3.5" />
          </span>
          <div>
            <h2 className="pk-card__title">{t("Monthly dues", "ወርሃዊ ክፍያዎች")}</h2>
            <p className="pk-card__desc">
              {t(
                "Every month an operator raised against you, newest first.",
                "አንቀሳቃሽ በእርስዎ ላይ ያወጣው እያንዳንዱ ወር፣ አዲሱ መጀመሪያ።",
              )}
            </p>
          </div>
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
            <Link href="/groups" className="pk-btn pk-btn--primary pk-btn--sm">
              <Users className="h-3.5 w-3.5" />
              {t("Find a group", "ቡድን ይፈልጉ")}
            </Link>
          </div>
        ) : (
          dues.map((d) => (
            <div key={d.id} className="pk-record__row gap-4">
              <span className="min-w-0">
                <span className="block truncate font-semibold text-[var(--pk-ink-2)]">
                  {d.group?.title ?? t("Group", "ቡድን")}
                </span>
                <span className="block truncate text-[0.78rem]">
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

      <PlayerFootNote />
    </PlayerShell>
  );
}
