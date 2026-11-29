import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2, Clock, RotateCcw, XCircle } from "lucide-react";
import { requireRole } from "@/lib/auth/require-role";
import { getConsoleCounts } from "@/lib/data/player";
import { getMyPayment } from "@/lib/data/payments";
import { checkWithProvider } from "@/lib/payments/settle";
import { getServerT } from "@/lib/i18n-server";
import { formatBirr } from "@/lib/utils";
import { PlayerShell, PlayerPageHead } from "@/components/player/player-shell";

export const metadata = { title: "Payment" };

/**
 * Where the provider sends the player back. Coming back proves nothing: the
 * page asks the provider when it has a lookup (Chapa), and otherwise shows
 * what the signed webhook has recorded so far (Payo).
 */
export default async function PaymentReturnPage({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string }>;
}) {
  const { user, profile } = await requireRole("player");
  const { t } = await getServerT();
  const { ref = "" } = await searchParams;

  const valid = /^km_[0-9a-f]{20}$/.test(ref);
  if (valid) await checkWithProvider(ref);
  const [payment, counts] = await Promise.all([
    valid ? getMyPayment(ref) : null,
    getConsoleCounts(user.id),
  ]);

  const amount = payment ? formatBirr((payment.paid_santim ?? payment.amount_santim) / 100) : "";
  const back = payment?.booking_id && payment.field
    ? { href: `/fields/${payment.field.id}`, label: t(`Back to ${payment.field.name}`) }
    : { href: "/dashboard/player/payments", label: t("Back to payments") };

  const open = payment?.status === "created" || payment?.status === "pending";
  // An open bank transfer still needs its receipt, which its own page takes.
  if (open && payment?.provider === "transfer") redirect(`/dashboard/player/payments/transfer?ref=${ref}`);
  const view = !payment
    ? { icon: XCircle, tone: "danger", title: t("We can't find this payment"), body: t("If money left your account, it shows on your payments page within a few minutes.") }
    : payment.refund_due_santim > 0 && payment.status === "paid"
      ? { icon: RotateCcw, tone: "info", title: t(`${amount} is owed back to you`), body: payment.failure_reason || t("Kuas Meda sends it back to the account you paid from.") }
      : payment.status === "paid"
        ? payment.booking_id
          ? { icon: CheckCircle2, tone: "success", title: t("Payment confirmed"), body: t("The operator still approves the booking. If they decline, you get the money back.") }
          : { icon: CheckCircle2, tone: "success", title: t("Payment confirmed"), body: t("Your due is marked paid.") }
        : open
          ? { icon: Clock, tone: "warning", title: t("Confirming your payment..."), body: t("This can take a minute. Check again in a moment.") }
          : payment.status === "under_review"
            ? { icon: Clock, tone: "warning", title: t("Payment under review"), body: t("Your receipt was received and is being verified.") }
            : payment.status === "refunded" || payment.status === "partially_refunded"
              ? { icon: RotateCcw, tone: "info", title: payment.status === "refunded" ? t(`${amount} refunded`) : t("Part of your payment was refunded"), body: payment.failure_reason || t("The money went back to the account you paid from.") }
              : payment.status === "expired"
                ? { icon: XCircle, tone: "danger", title: t("Payment link expired"), body: t("The slot was let go. Start a new payment to continue. If money left your account, it is sent back.") }
                : payment.status === "cancelled"
                  ? { icon: XCircle, tone: "danger", title: t("Payment cancelled"), body: t("Nothing was charged.") }
                  : { icon: XCircle, tone: "danger", title: t("Payment could not be verified"), body: t("Review the payment details and try again, or pay at the pitch.") };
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
          {payment && (open || payment.status === "under_review") ? (
            <Link href={`/dashboard/player/payments/return?ref=${ref}`} className="pk-btn pk-btn--primary pk-btn--sm">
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
