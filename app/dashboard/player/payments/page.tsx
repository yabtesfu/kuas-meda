import { requireRole } from "@/lib/auth/require-role";
import { getPlayerStats } from "@/lib/data/player";
import { getDuesForPlayer } from "@/lib/data/groups";
import { onlineFieldIds } from "@/lib/data/payments";
import PaymentsClient from "./payments-client";

export const metadata = { title: "Payments" };

/** What the player owes, what they have paid, and to whom. */
export default async function PlayerPaymentsPage() {
  const { user, profile } = await requireRole("player");
  const [stats, dues] = await Promise.all([
    getPlayerStats(user.id, profile.created_at),
    getDuesForPlayer(user.id),
  ]);
  const onlineFields = await onlineFieldIds(
    dues.filter((d) => d.status === "unpaid").map((d) => d.field_id),
  );
  return <PaymentsClient profile={profile} stats={stats} dues={dues} onlineFields={onlineFields} />;
}
