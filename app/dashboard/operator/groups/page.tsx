import { requireApprovedOperator } from "@/lib/auth/require-role";
import { getOperatorGroups } from "@/lib/data/operator";
import { monthKey, recentMonthKeys } from "@/lib/utils";
import OperatorGroupsClient from "./groups-client";

export const metadata = { title: "Groups & dues" };

/**
 * Field operator → Groups & dues.
 *
 * The squad list for every group playing on this operator's fields, with each
 * player's monthly payment recorded individually — so "the group paid, but he
 * didn't" is visible, and the operator can remove the player who hasn't.
 */
export default async function OperatorGroupsPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const { user } = await requireApprovedOperator();
  const { month } = await searchParams;

  const months = recentMonthKeys(6);
  const period =
    month && /^\d{4}-\d{2}-01$/.test(month) && months.includes(month)
      ? month
      : monthKey();

  const { groups } = await getOperatorGroups(user.id, period);

  return (
    <OperatorGroupsClient groups={groups} period={period} months={months} />
  );
}
