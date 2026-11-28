"use client";

import { DashboardShell } from "@/components/dashboard-shell";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { adminNav } from "@/lib/nav";
import { useT } from "@/lib/i18n";
import { formatBirr, formatDateTime } from "@/lib/utils";
import type { AdminPayment } from "@/lib/data/payments";
import type { PaymentReconciliation, PaymentState } from "@/types/database";

type T = ReturnType<typeof useT>;

function statusBadge(t: T, status: PaymentState): { label: string; variant: BadgeProps["variant"] } {
  switch (status) {
    case "paid": return { label: t("Paid"), variant: "success" };
    case "created":
    case "pending": return { label: t("Open"), variant: "warning" };
    case "under_review": return { label: t("Under review"), variant: "warning" };
    case "failed": return { label: t("Failed"), variant: "danger" };
    case "expired": return { label: t("Expired"), variant: "muted" };
    case "cancelled": return { label: t("Cancelled"), variant: "muted" };
    case "partially_refunded": return { label: t("Part refunded"), variant: "muted" };
    case "refunded": return { label: t("Refunded"), variant: "muted" };
  }
}

const OPEN: PaymentState[] = ["created", "pending", "under_review"];

const birr = (santim: number | null) => formatBirr((santim ?? 0) / 100);

export default function AdminPaymentsClient({
  payments,
  runs,
  needsMigration,
}: {
  payments: AdminPayment[];
  runs: PaymentReconciliation[];
  needsMigration: boolean;
}) {
  const t = useT();
  const paid = payments.filter((p) => p.applied && (p.status === "paid" || p.status === "partially_refunded"));
  const refunds = payments.filter((p) => p.refund_due_santim > 0 && (p.status === "paid" || p.status === "partially_refunded"));
  const open = payments.filter((p) => OPEN.includes(p.status));
  const last = runs[0];

  return (
    <DashboardShell
      title={t("Payments")}
      editorial
      description={t("Online payments for bookings and dues, money owed back, and how the ledger matches the provider.")}
      nav={adminNav}
      allow={["admin"]}
    >
      {needsMigration ? (
        <div className="rounded-2xl border border-dashed border-border p-10 text-center">
          <p className="font-semibold">{t("Online payments aren't set up yet")}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("Run supabase/migration-payments-payo-1.sql and then -2.sql in the Supabase SQL editor.")}
          </p>
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <Stat label={t("Paid, last 200")} value={birr(paid.reduce((a, p) => a + (p.paid_santim ?? 0), 0))} sub={t(paid.length === 1 ? "1 payment" : `${paid.length} payments`)} />
            <Stat label={t("Refunds owed")} value={String(refunds.length)} sub={birr(refunds.reduce((a, p) => a + p.refund_due_santim, 0))} />
            <Stat label={t("Open checkouts")} value={String(open.length)} sub={t("Held 15 minutes, a receipt under review up to a day")} />
          </div>

          <Card className="mt-6">
            <CardContent className="p-5">
              <h2 className="text-sm font-semibold">{t("Reconciliation")}</h2>
              {last ? (
                <>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {t(`Last run ${formatDateTime(last.ran_at)}: ${last.checked} checked, ${last.drifted} differed, ${last.remaining} still differ.`)}
                  </p>
                  {last.details.filter((d) => d.note !== "settled").length > 0 && (
                    <ul className="mt-3 space-y-1 text-sm">
                      {last.details.filter((d) => d.note !== "settled").map((d) => (
                        <li key={d.tx_ref} className="flex flex-wrap gap-2">
                          <code className="text-xs">{d.tx_ref}</code>
                          <span className="text-muted-foreground">
                            {t(`ledger ${d.ledger}, gateway ${d.gateway || "not asked"}`)}
                            {d.note ? `, ${d.note}` : ""}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              ) : (
                <p className="mt-1 text-sm text-muted-foreground">
                  {t("No run yet. The Worker checks every 10 minutes once PAYMENTS_CRON_SECRET is set.")}
                </p>
              )}
            </CardContent>
          </Card>

          {payments.length > 0 ? (
            <Card className="mt-6">
              <CardContent className="divide-y divide-border p-0">
                {payments.map((p) => (
                  <PaymentRow key={p.id} payment={p} />
                ))}
              </CardContent>
            </Card>
          ) : (
            <div className="mt-6 rounded-2xl border border-dashed border-border p-10 text-center">
              <p className="font-semibold">{t("No online payments yet")}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {t("They appear here once a field's operator has a payout account and a player pays.")}
              </p>
            </div>
          )}
        </>
      )}
    </DashboardShell>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <Card>
      <CardContent className="p-5">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className="mt-1 text-2xl font-bold">{value}</p>
        <p className="text-sm text-muted-foreground">{sub}</p>
      </CardContent>
    </Card>
  );
}

function PaymentRow({ payment: p }: { payment: AdminPayment }) {
  const t = useT();
  const badge = statusBadge(t, p.status);
  const attempt = [...p.attempts].sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 px-5 py-4">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={badge.variant}>{badge.label}</Badge>
          <span className="font-semibold">{p.payer?.full_name ?? t("Deleted account")}</span>
          <span className="text-sm text-muted-foreground">
            {p.booking_id ? t(`booking at ${p.field?.name ?? "a field"}`) : t(`dues at ${p.field?.name ?? "a field"}`)}
          </span>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          {attempt ? <code>{attempt.provider_order_id ?? attempt.reference}</code> : null}
          {attempt ? ` · ${attempt.provider}` : ""}
          {p.method ? ` · ${p.method}` : ""}
          {` · ${formatDateTime(p.created_at)}`}
          {p.failure_reason ? ` · ${p.failure_reason}` : ""}
          {p.refund_due_santim > 0 ? ` · ${t(`${birr(p.refund_due_santim)} owed back`)}` : ""}
        </p>
      </div>
      <div className="text-right">
        <p className="font-bold">{birr(p.paid_santim ?? p.amount_santim)}</p>
        {p.paid_santim !== null && p.paid_santim !== p.amount_santim && (
          <p className="text-xs text-muted-foreground">{t(`asked ${birr(p.amount_santim)}`)}</p>
        )}
      </div>
    </div>
  );
}
