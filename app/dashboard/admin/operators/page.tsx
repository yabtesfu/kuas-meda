import { requireRole } from "@/lib/auth/require-role";
import { getOperatorsWithFields, getAllProfiles } from "@/lib/data/admin";
import { isAdminApiConfigured } from "@/lib/supabase/admin";
import OperatorsClient from "./operators-client";

export const metadata = { title: "Field operators" };

/**
 * Admin → Field operators. Create operator logins, approve or suspend them,
 * and see the review score and open complaints for each one.
 */
export default async function AdminOperatorsPage() {
  await requireRole("admin");

  const [operators, profiles] = await Promise.all([
    getOperatorsWithFields(),
    getAllProfiles(),
  ]);

  // Players an admin could promote instead of creating a fresh login.
  const promotable = profiles.filter(
    (p) => p.role === "player" && p.account_status === "active",
  );

  return (
    <OperatorsClient
      operators={operators}
      promotable={promotable}
      adminApiReady={isAdminApiConfigured}
    />
  );
}
