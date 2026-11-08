import { requireApprovedOperator } from "@/lib/auth/require-role";
import { getOperatorFields } from "@/lib/data/operator";
import ReachAdminClient from "./reach-admin-client";

export const metadata = { title: "Reach the admin" };

/**
 * Field operator → Reach the admin.
 *
 * The serious matters door: disputes, ban appeals, money conflicts, a problem
 * with the field itself. It files into the same disputes queue the admin
 * already rules from. Everyday app issues go to /support instead.
 */
export default async function ReachAdminPage() {
  const { user, profile } = await requireApprovedOperator();
  const fields = await getOperatorFields(user.id);

  return (
    <ReachAdminClient
      name={profile.full_name}
      phone={profile.phone_number ?? null}
      fields={fields.map((f) => ({ id: f.id, name: f.name }))}
    />
  );
}
