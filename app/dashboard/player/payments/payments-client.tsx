"use client";

import { useActionState } from "react";
import Link from "next/link";
import { AlertCircle, CalendarRange, ShieldCheck, Users, Wallet } from "lucide-react";
import {
  PlayerShell,
  PlayerPageHead,
} from "@/components/player/player-shell";
import { useLanguage } from "@/lib/i18n";
import { formatBirr, formatMonth } from "@/lib/utils";
import type { PlayerStats } from "@/lib/data/player";
import type { PlayerDue } from "@/lib/data/groups";
import type { Profile } from "@/types/database";
import { payDue } from "@/app/payments/actions";

/** Percentage, clamped and rounded, safe when the denominator is zero. */
const pct = (part: number, whole: number) =>
  whole <= 0 ? 0 : Math.max(0, Math.min(100, Math.round((part / whole) * 100)));

export default function PaymentsClient({
  profile,
  stats,
  dues,
  onlineFields,
}: {
  profile: Profile;
  stats: PlayerStats;
  dues: PlayerDue[];
  /** Fields whose operator takes dues online. */
  onlineFields: string[];
}) {
  const { t } = useLanguage();
  const owed = dues.filter((d) => d.status === "unpaid");
  const seasonSpend = stats.seasonSpend.reduce((a, b) => a + b, 0);

  const badge = (status: PlayerDue["status"]) =>
    status === "paid" ? (
      <span className="pk-badge pk-badge--success">{t("Paid")}</span>
    ) : status === "waived" ? (
      <span className="pk-badge pk-badge--muted">{t("Waived")}</span>
    ) : (
      <span className="pk-badge pk-badge--warning">{t("Unpaid")}</span>
    );

  return (
    <PlayerShell
      profile={profile}
      duesOwed={stats.duesOwed}
      notifCount={stats.notifCount}
      friendRequests={stats.friendRequests}
      title="Payments"
    >
      <PlayerPageHead
        title={t("Payments")}
        actions={
          <Link href="/dashboard/player/matches" className="pk-ghostbtn">
            <CalendarRange className="h-3.5 w-3.5" />
            {t("See the matches behind them")}
          </Link>
        }
      />

      <div className="pk-tiles">
        <div className={`pk-tile ${stats.duesOwed > 0 ? "pk-tile--teal" : "pk-tile--mint"}`}>
          <span className="pk-tile__icon">
            <Wallet className="h-[18px] w-[18px]" />
          </span>
          <p className="pk-tile__value">{formatBirr(stats.duesOwed)}</p>
          <p className="pk-tile__label">{t("Dues owed")}</p>
          <div className="pk-tile__strip">
            <div style={{ width: `${pct(stats.duesOwed, stats.totalSpent + stats.duesOwed)}%` }} />
          </div>
        </div>
        <div className="pk-tile pk-tile--pitch">
          <span className="pk-tile__icon">
            <Wallet className="h-[18px] w-[18px]" />
          </span>
          <p className="pk-tile__value">{formatBirr(stats.totalSpent)}</p>
          <p className="pk-tile__label">{t("Total spent")}</p>
          <div className="pk-tile__strip">
            <div style={{ width: `${pct(seasonSpend, stats.totalSpent)}%` }} />
          </div>
        </div>
        <div className="pk-tile pk-tile--navy">
          <span className="pk-tile__icon">
            <CalendarRange className="h-[18px] w-[18px]" />
          </span>
          <p className="pk-tile__value">{dues.length}</p>
          <p className="pk-tile__label">{t("Months tracked")}</p>
          <div className="pk-tile__strip">
            <div style={{ width: `${pct(dues.length - owed.length, dues.length)}%` }} />
          </div>
        </div>
        <div className="pk-tile pk-tile--mint">
          <span className="pk-tile__icon">
            <ShieldCheck className="h-[18px] w-[18px]" />
          </span>
          <p className="pk-tile__value">{stats.paymentsPct}%</p>
          <p className="pk-tile__label">{t("Payments on time")}</p>
          <div className="pk-tile__strip">
            <div style={{ width: `${stats.paymentsPct}%` }} />
          </div>
        </div>
      </div>

      {owed.length > 0 && (
        <div
          role="alert"
          className="pk-alert flex items-start gap-2"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="min-w-0">
            <p className="m-0 font-bold">
              {t(
                `You owe ${owed.length} monthly payment${owed.length > 1 ? "s" : ""}, ${formatBirr(stats.duesOwed)} in all.`,
              )}
            </p>
            <p className="m-0 mt-0.5 opacity-90">
              {owed.some((d) => onlineFields.includes(d.field_id))
                ? t("Pay online below, or settle it with the field operator in person.")
                : t("Settle it with the field operator in person. They mark it paid.")}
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
            <h2 className="pk-card__title">{t("Monthly dues")}</h2>
            <p className="pk-card__desc">
              {t(
                "Every month an operator raised against you, newest first.",
              )}
            </p>
          </div>
        </div>
        {dues.length === 0 ? (
          <div className="pk-empty">
            <p className="pk-empty__title">{t("No dues yet")}</p>
            <p className="pk-empty__sub">
              {t(
                "Once you are in a group, the operator's monthly ledger for you shows here.",
              )}
            </p>
            <Link href="/groups" className="pk-btn pk-btn--primary pk-btn--sm">
              <Users className="h-3.5 w-3.5" />
              {t("Find a group")}
            </Link>
          </div>
        ) : (
          dues.map((d) => (
            <div key={d.id} className="pk-record__row gap-4">
              <span className="min-w-0">
                <span className="block truncate font-semibold text-[var(--pk-ink-2)]">
                  {d.group?.title ?? t("Group")}
                </span>
                <span className="block truncate text-[0.78rem]">
                  {d.field?.name} · {formatMonth(d.period_month)}
                  {d.note ? ` · ${d.note}` : ""}
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-3">
                {d.status === "unpaid" && onlineFields.includes(d.field_id) ? null : badge(d.status)}
                <span className="font-bold">{formatBirr(d.amount)}</span>
                {d.status === "unpaid" && onlineFields.includes(d.field_id) && <PayDue dueId={d.id} />}
              </span>
            </div>
          ))
        )}
      </section>

    </PlayerShell>
  );
}

function PayDue({ dueId }: { dueId: string }) {
  const { t } = useLanguage();
  const [state, action, pending] = useActionState(payDue, { ok: false });
  return (
    <form action={action} className="flex flex-col items-end">
      <input type="hidden" name="due_id" value={dueId} />
      <button type="submit" disabled={pending} className="pk-btn pk-btn--primary pk-btn--sm">
        {pending ? t("Opening") : t("Pay")}
      </button>
      {state.error ? <span className="mt-1 max-w-[14rem] text-right text-[0.72rem] font-semibold text-red-600 dark:text-red-400">{state.error}</span> : null}
    </form>
  );
}
