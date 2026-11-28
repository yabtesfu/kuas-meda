import Link from "next/link";
import { CheckCircle2, Clock, RotateCcw, XCircle } from "lucide-react";
import { requireRole } from "@/lib/auth/require-role";
import { getConsoleCounts } from "@/lib/data/player";
import { getMyPayment } from "@/lib/data/payments";
import { settle } from "@/lib/payments/settle";
import { getServerT } from "@/lib/i18n-server";
import { formatBirr } from "@/lib/utils";
import { PlayerShell, PlayerPageHead } from "@/components/player/player-shell";

export const metadata = { title: "Payment" };

/**
 * Where the gateway sends the player back. Coming back proves nothing, so the
 * page asks the gateway itself before it says anything.
 */
export default async function PaymentReturnPage({
  searchParams,
}: {
  searchParams: Promise<{ tx_ref?: string }>;
}) {
  const { user, profile } = await requireRole("player");
  const { t } = await getServerT();
  const { tx_ref: txRef = "" } = await searchParams;

  const valid = /^km_[0-9a-f]{20}$/.test(txRef);
  if (valid) await settle(txRef);
  const [payment, counts] = await Promise.all([
    valid ? getMyPayment(txRef) : null,
    getConsoleCounts(user.id),
  ]);

  const amount = payment ? formatBirr((payment.paid_santim ?? payment.amount_santim) / 100) : "";
  const back = payment?.booking_id && payment.field
    ? { href: `/fields/${payment.field.id}`, label: t(`Back to ${payment.field.name}`) }
    : { href: "/dashboard/player/payments", label: t("Back to payments") };

  const view = !payment
    ? { icon: XCircle, tone: "danger", title: t("We can't find this payment"), body: t("If money left your account, it shows on your payments page within a few minutes.") }
    : payment.status === "succeeded"
      ? payment.booking_id
        ? { icon: CheckCircle2, tone: "success", title: t(`${amount} received`), body: t("The operator still approves the booking. If they decline, you get the money back.") }
        : { icon: CheckCircle2, tone: "success", title: t(`${amount} received`), body: t("Your due is marked paid.") }
      : payment.status === "initiated" || payment.status === "pending"
        ? { icon: Clock, tone: "warning", title: t("Waiting for the payment to confirm"), body: t("This can take a minute. Reload the page to check again.") }
        : payment.status === "refund_pending" || payment.status === "refunded"
          ? { icon: RotateCcw, tone: "info", title: payment.status === "refunded" ? t(`${amount} refunded`) : t(`${amount} is being refunded`), body: payment.note || t("The slot was no longer yours when the payment arrived.") }
          : payment.status === "expired"
            ? { icon: XCircle, tone: "danger", title: t("The hold ran out"), body: t("The slot was let go before the payment arrived. If money left your account, it is refunded.") }
            : { icon: XCircle, tone: "danger", title: t("The payment didn't go through"), body: t("Nothing was charged. Try again, or pay at the pitch.") };
  const Icon = view.icon;

  return (
    <PlayerShell
      profile={profile}
      duesOwed={counts.duesOwed}
      notifCount={counts.notifCount}
      friendRequests={counts.friendRequests}
      title="Payment"
    >
      <PlayerPageHead title={t("Payment")} />
      <section className="pk-card max-w-xl">
        <div className="pk-card__head">
          <span className={`pk-badge pk-badge--${view.tone}`} aria-hidden>
            <Icon className="h-4 w-4" />
          </span>
          <div>
            <h2 className="pk-card__title">{view.title}</h2>
            <p className="pk-card__desc">{view.body}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {payment && (payment.status === "initiated" || payment.status === "pending") ? (
            <Link href={`/dashboard/player/payments/return?tx_ref=${txRef}`} className="pk-btn pk-btn--primary pk-btn--sm">
              {t("Check again")}
            </Link>
          ) : null}
          <Link href={back.href} className="pk-btn pk-btn--secondary pk-btn--sm">
            {back.label}
          </Link>
        </div>
      </section>
    </PlayerShell>
  );
}
