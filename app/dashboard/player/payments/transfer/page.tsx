import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";
import { getConsoleCounts } from "@/lib/data/player";
import { receivingAccount } from "@/lib/payments/transfer";
import { paymentCode } from "@/lib/payments/receipts";
import { getServerT } from "@/lib/i18n-server";
import { PlayerShell, PlayerPageHead } from "@/components/player/player-shell";
import TransferClient from "./transfer-client";

export const metadata = { title: "Pay by transfer" };

type Attempt = {
  provider: string;
  payment: {
    amount_santim: number;
    status: string;
    description: string;
    expires_at: string;
    field: { id: string; name: string } | null;
  } | null;
};

/** Where a bank transfer payment is made: the account to send to, then the receipt. */
export default async function TransferPage({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const { user, profile } = await requireRole("player");
  const { t } = await getServerT();
  const { ref = "" } = await searchParams;
  if (!/^km_[0-9a-f]{20}$/.test(ref)) redirect("/dashboard/player/payments");

  const supabase = await createClient();
  const [attemptRes, counts] = await Promise.all([
    supabase
      ? supabase
          .from("payment_attempts")
          .select("provider, payment:payments(amount_santim, status, description, expires_at, field:fields(id, name))")
          .eq("reference", ref)
          .maybeSingle<Attempt>()
      : null,
    getConsoleCounts(user.id),
  ]);
  const payment = attemptRes?.data?.payment;
  // Anything but an open transfer is shown on the return page.
  if (!payment || attemptRes?.data?.provider !== "transfer" || !["created", "pending"].includes(payment.status)) {
    redirect(`/dashboard/player/payments/return?ref=${ref}`);
  }
  const to = receivingAccount();

  return (
    <PlayerShell
      profile={profile}
      duesOwed={counts.duesOwed}
      notifCount={counts.notifCount}
      friendRequests={counts.friendRequests}
      title="Pay by transfer"
    >
      <PlayerPageHead eyebrow={t("Payment")} title={t("Pay by transfer")} />
      <TransferClient
        reference={ref}
        code={paymentCode(ref)}
        amountSantim={Number(payment.amount_santim)}
        description={payment.description}
        expiresAt={payment.expires_at}
        account={to ? { number: to.cbeAccount, name: to.name, telebirr: to.telebirrPhone } : null}
        backHref={payment.field ? `/fields/${payment.field.id}` : "/dashboard/player/payments"}
      />
    </PlayerShell>
  );
}
