"use client";

import { useActionState, useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  CircleCheck,
  Clock3,
  ExternalLink,
  Landmark,
  Search,
  ShieldCheck,
  Undo2,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard-shell";
import { CopyButton } from "@/components/ui/action-buttons";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { adminNav } from "@/lib/nav";
import { useT } from "@/lib/i18n";
import { cn, formatBirr, formatClock, formatDateTime, formatDayHeading, todayKey } from "@/lib/utils";
import type { AdminPayment, ReviewReceipt } from "@/lib/data/payments";
import { reviewReceipt, type ReviewState } from "./actions";
import type { PaymentReconciliation, PaymentState } from "@/types/database";

type T = ReturnType<typeof useT>;
type Tone = "paid" | "open" | "failed" | "muted";

function statusBadge(t: T, status: PaymentState): { label: string; variant: BadgeProps["variant"]; tone: Tone } {
  switch (status) {
    case "paid": return { label: t("Paid"), variant: "success", tone: "paid" };
    case "created":
    case "pending": return { label: t("Open"), variant: "warning", tone: "open" };
    case "under_review": return { label: t("Under review"), variant: "warning", tone: "open" };
    case "failed": return { label: t("Failed"), variant: "danger", tone: "failed" };
    case "expired": return { label: t("Expired"), variant: "muted", tone: "muted" };
    case "cancelled": return { label: t("Cancelled"), variant: "muted", tone: "muted" };
    case "partially_refunded": return { label: t("Part refunded"), variant: "muted", tone: "paid" };
    case "refunded": return { label: t("Refunded"), variant: "muted", tone: "muted" };
  }
}

const TONE_ICON: Record<Tone, LucideIcon> = { paid: CircleCheck, open: Clock3, failed: X, muted: Undo2 };

const OPEN: PaymentState[] = ["created", "pending", "under_review"];
const SETTLED: PaymentState[] = ["paid", "partially_refunded"];
const DROPPED: PaymentState[] = ["failed", "expired", "cancelled"];

type View = "all" | "paid" | "open" | "refunds" | "failed";

const birr = (santim: number | null) => formatBirr((santim ?? 0) / 100);
const owesBack = (p: AdminPayment) => p.refund_due_santim > 0 && SETTLED.includes(p.status);

function inView(p: AdminPayment, view: View) {
  if (view === "paid") return SETTLED.includes(p.status);
  if (view === "open") return OPEN.includes(p.status);
  if (view === "refunds") return owesBack(p);
  if (view === "failed") return DROPPED.includes(p.status);
  return true;
}

function latestAttempt(p: AdminPayment) {
  return [...p.attempts].sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
}

export default function AdminPaymentsClient({
  payments,
  receipts,
  runs,
  needsMigration,
  today,
}: {
  payments: AdminPayment[];
  receipts: ReviewReceipt[];
  runs: PaymentReconciliation[];
  needsMigration: boolean;
  today: string;
}) {
  const t = useT();
  const [view, setView] = useState<View>("all");
  const [search, setSearch] = useState("");

  const paid = payments.filter((p) => p.applied && SETTLED.includes(p.status));
  const refunds = payments.filter(owesBack);
  const open = payments.filter((p) => OPEN.includes(p.status));
  const last = runs[0];
  const drift = last ? last.details.filter((d) => d.note !== "settled") : [];

  const views: { key: View; label: string }[] = [
    { key: "all", label: t("All payments") },
    { key: "paid", label: t("Paid") },
    { key: "open", label: t("Open") },
    { key: "refunds", label: t("Owed back") },
    { key: "failed", label: t("Did not go through") },
  ];

  const days = useMemo(() => {
    const q = search.trim().toLowerCase();
    const shown = payments.filter((p) => {
      if (!inView(p, view)) return false;
      if (!q) return true;
      const attempt = latestAttempt(p);
      return [p.payer?.full_name, p.payer?.username, p.field?.name, attempt?.reference, attempt?.provider_order_id, attempt?.provider]
        .some((v) => v?.toLowerCase().includes(q));
    });
    const groups: { key: string; rows: AdminPayment[] }[] = [];
    for (const p of shown) {
      const key = todayKey(new Date(p.created_at));
      const group = groups[groups.length - 1];
      if (group?.key === key) group.rows.push(p);
      else groups.push({ key, rows: [p] });
    }
    return groups;
  }, [payments, view, search]);

  return (
    <DashboardShell
      title={t("Payments")}
      editorial
      description={t("Online payments for bookings and dues, money owed back, and how the ledger matches the provider.")}
      nav={adminNav}
      allow={["admin"]}
    >
      {needsMigration ? (
        <div className="pay-empty">
          <Wallet aria-hidden />
          <p>{t("Online payments aren't set up yet")}</p>
          <span>{t("Run supabase/migration-payments-payo-1.sql and then -2.sql in the Supabase SQL editor.")}</span>
        </div>
      ) : (
        <div className="pay">
          <dl className="af-stats pay-stats">
            <div>
              <Wallet className="af-stats__icon" />
              <dt>{t("Collected, last 200")}</dt>
              <dd>{birr(paid.reduce((a, p) => a + (p.paid_santim ?? 0), 0))}</dd>
              <dd className="af-stats__sub">{t(paid.length === 1 ? "1 payment" : `${paid.length} payments`)}</dd>
            </div>
            <div>
              <Undo2 className="af-stats__icon" />
              <dt>{t("Owed back")}</dt>
              <dd className={refunds.length > 0 ? "text-[var(--pk-warn-ink)]" : undefined}>
                {birr(refunds.reduce((a, p) => a + p.refund_due_santim, 0))}
              </dd>
              <dd className="af-stats__sub">{t(refunds.length === 1 ? "1 refund" : `${refunds.length} refunds`)}</dd>
            </div>
            <div>
              <Clock3 className="af-stats__icon" />
              <dt>{t("Open checkouts")}</dt>
              <dd>{open.length}</dd>
              <dd className="af-stats__sub">{t("Held 15 minutes, a receipt up to a day")}</dd>
            </div>
            <div>
              {drift.length > 0 ? <AlertTriangle className="af-stats__icon text-[var(--pk-warn-ink)]" /> : <ShieldCheck className="af-stats__icon" />}
              <dt>{t("Ledger check")}</dt>
              <dd className={cn("pay-stats__word", drift.length > 0 ? "text-[var(--pk-warn-ink)]" : last && "text-[var(--pk-pitch-ink)]")}>
                {!last ? t("No run yet") : drift.length > 0 ? t(drift.length === 1 ? "1 differs" : `${drift.length} differ`) : t("Matched")}
              </dd>
              <dd className="af-stats__sub">
                {last
                  ? t(`${last.checked} checked, ${formatDateTime(last.ran_at)}`)
                  : t("The Worker checks every 10 minutes once PAYMENTS_CRON_SECRET is set.")}
              </dd>
            </div>
          </dl>

          {drift.length > 0 && last && (
            <section className="pay-drift" aria-labelledby="pay-drift-title">
              <AlertTriangle className="pay-drift__ic" aria-hidden />
              <div className="min-w-0">
                <h2 id="pay-drift-title">{t(`${last.drifted} differed on the last run, ${last.remaining} still differ`)}</h2>
                <ul>
                  {drift.map((d) => (
                    <li key={d.tx_ref}>
                      <code>{d.tx_ref}</code>
                      <span>
                        {t(`ledger ${d.ledger}, gateway ${d.gateway || "not asked"}`)}
                        {d.note ? `, ${d.note}` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )}

          {receipts.length > 0 && (
            <section className="pay-sec" aria-labelledby="pay-receipts-title">
              <div className="pay-sec__head">
                <h2 id="pay-receipts-title" className="pay-h2">
                  {t("Receipts to check")}
                  <span className="pay-count">{receipts.length}</span>
                </h2>
                <p>{t("The server could not ask the bank about these. Open each on the bank's page, then approve it with the amount shown there or refuse it.")}</p>
              </div>
              <ul className="pay-receipts">
                {receipts.map((r) => (
                  <ReceiptRow key={r.id} receipt={r} />
                ))}
              </ul>
            </section>
          )}

          <section className="pay-sec" aria-labelledby="pay-ledger-title">
            <div className="pay-sec__head">
              <h2 id="pay-ledger-title" className="pay-h2">{t("Ledger")}</h2>
            </div>
            <nav className="af-tabs pay-tabs" aria-label={t("Payment views")}>
              {views.map((v) => (
                <button key={v.key} type="button" aria-pressed={view === v.key} className="af-tab" onClick={() => setView(v.key)}>
                  {v.label}
                  <span>{payments.filter((p) => inView(p, v.key)).length}</span>
                </button>
              ))}
            </nav>
            <div className="af-toolbar">
              <label className="af-search">
                <Search className="h-4 w-4 shrink-0" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t("Search by payer, field or reference")}
                  aria-label={t("Search payments")}
                />
              </label>
            </div>

            {days.length > 0 ? (
              <div className="pay-ledger">
                {days.map((day) => {
                  const total = day.rows.filter((p) => SETTLED.includes(p.status)).reduce((a, p) => a + (p.paid_santim ?? 0), 0);
                  return (
                    <div key={day.key} className="pay-day">
                      <div className="pay-day__head">
                        <h3>{t(formatDayHeading(day.key, today))}</h3>
                        <span>{t(total > 0 ? `${birr(total)} paid` : day.rows.length === 1 ? "1 payment" : `${day.rows.length} payments`)}</span>
                      </div>
                      <ul>
                        {day.rows.map((p) => (
                          <PaymentRow key={p.id} payment={p} />
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="pay-empty">
                <Landmark aria-hidden />
                {payments.length === 0 ? (
                  <>
                    <p>{t("No online payments yet")}</p>
                    <span>{t("They appear here once a field's operator has a payout account and a player pays.")}</span>
                  </>
                ) : (
                  <>
                    <p>{t("No payments match")}</p>
                    <span>{t("Try another view or clear the search.")}</span>
                  </>
                )}
              </div>
            )}
          </section>
        </div>
      )}
    </DashboardShell>
  );
}

function PaymentRow({ payment: p }: { payment: AdminPayment }) {
  const t = useT();
  const badge = statusBadge(t, p.status);
  const Icon = TONE_ICON[badge.tone];
  const attempt = latestAttempt(p);
  const ref = attempt ? (attempt.provider_order_id ?? attempt.reference) : null;
  return (
    <li className="pay-row">
      <span className={cn("pay-row__ic", `is-${badge.tone}`)} aria-hidden>
        <Icon />
      </span>
      <div className="pay-row__main">
        <p className="pay-row__who">{p.payer?.full_name ?? t("Deleted account")}</p>
        <p className="pay-row__what">
          {p.booking_id ? t(`Booking at ${p.field?.name ?? "a field"}`) : t(`Dues at ${p.field?.name ?? "a field"}`)}
        </p>
        {p.failure_reason ? <p className="pay-row__fail">{p.failure_reason}</p> : null}
      </div>
      <div className="pay-row__ref">
        {ref ? (
          <span className="pay-ref">
            <code>{ref}</code>
            <CopyButton value={ref} label={t("Copy reference")} />
          </span>
        ) : null}
        <span className="pay-row__via">{[attempt?.provider, p.method].filter(Boolean).join(", ")}</span>
      </div>
      <time className="pay-row__time" dateTime={p.created_at}>{formatClock(p.created_at)}</time>
      <span className="pay-row__badge">
        <Badge variant={badge.variant}>{badge.label}</Badge>
      </span>
      <div className="pay-row__amt">
        <b>{birr(p.paid_santim ?? p.amount_santim)}</b>
        {p.paid_santim !== null && p.paid_santim !== p.amount_santim && <small>{t(`asked ${birr(p.amount_santim)}`)}</small>}
        {p.refund_due_santim > 0 && <small className="is-owed">{t(`${birr(p.refund_due_santim)} owed back`)}</small>}
      </div>
    </li>
  );
}

/** The bank's own page for a receipt, which an admin can open from Ethiopia. Null for an FT reference. */
function bankPage(r: ReviewReceipt): string | null {
  if (r.bank === "telebirr") return `https://transactioninfo.ethiotelecom.et/receipt/${encodeURIComponent(r.receipt_ref)}`;
  return /^FT/i.test(r.receipt_ref) ? null : `https://mbreciept.cbe.com.et/${encodeURIComponent(r.receipt_ref)}`;
}

function ReceiptRow({ receipt: r }: { receipt: ReviewReceipt }) {
  const t = useT();
  const [state, action, saving] = useActionState<ReviewState, FormData>(reviewReceipt, { ok: false });
  const page = bankPage(r);
  const owed = r.payment?.amount_santim ?? 0;
  return (
    <li className="pay-rc">
      <div className="pay-rc__top">
        <span className={cn("pay-bank", r.bank === "cbe" ? "is-cbe" : "is-tb")} aria-hidden>
          {r.bank === "cbe" ? "CBE" : "TB"}
        </span>
        <div className="pay-rc__who">
          <b>{r.payment?.payer?.full_name ?? t("Deleted account")}</b>
          <span>
            {r.bank === "cbe" ? "CBE" : "Telebirr"}
            {r.payment?.description ? `, ${r.payment.description}` : ""}
          </span>
        </div>
        <div className="pay-rc__amt">
          <small>{t("Owed")}</small>
          <b>{birr(owed)}</b>
        </div>
      </div>
      <div className="pay-rc__ref">
        <span className="pay-ref">
          <code>{r.receipt_ref}</code>
          <CopyButton value={r.receipt_ref} label={t("Copy receipt reference")} />
        </span>
        {page ? (
          <a href={page} target="_blank" rel="noreferrer noopener" className="pay-link">
            {t("Open on the bank's page")}
            <ExternalLink aria-hidden />
          </a>
        ) : (
          <span className="pay-rc__hint">{t("Check it in the CBE statement")}</span>
        )}
        <span className="pay-rc__hint">{t(`Sent ${formatDateTime(r.created_at)}`)}</span>
        {r.note ? <span className="pay-rc__note">{r.note}</span> : null}
      </div>
      {state.ok ? (
        <p className="pay-rc__done" role="status">
          <Check aria-hidden />
          {state.done === "rejected" ? t("Refused. The slot is free again.") : state.done === "refund_due" ? t("Approved. Some of it is owed back.") : t("Approved and paid.")}
        </p>
      ) : (
        <form action={action} className="pay-rc__form">
          <input type="hidden" name="receipt_id" value={r.id} />
          <label className="pay-field">
            <span>{t("Amount on the bank's page")}</span>
            <span className="pay-money">
              <input name="amount" inputMode="decimal" defaultValue={String(owed / 100)} />
              <i aria-hidden>Br</i>
            </span>
          </label>
          <label className="pay-field pay-field--wide">
            <span>{t("Note, needed to refuse")}</span>
            <input name="note" maxLength={200} placeholder={t("No such transfer to our account")} className="pay-input" />
          </label>
          <div className="pay-rc__acts">
            <Button type="submit" name="decision" value="refuse" variant="outline" disabled={saving}>
              <X className="h-4 w-4" aria-hidden />
              {t("Refuse")}
            </Button>
            <Button type="submit" name="decision" value="approve" disabled={saving}>
              <Check className="h-4 w-4" aria-hidden />
              {t("Approve")}
            </Button>
          </div>
          {state.error ? <p className="pay-rc__err" role="alert">{state.error}</p> : null}
        </form>
      )}
    </li>
  );
}
