import { requireRole } from "@/lib/auth/require-role";
import {
  getAllProfiles,
  getFieldCoverage,
  getOperatorsWithFields,
  getUserEmails,
} from "@/lib/data/admin";
import { isAdminApiConfigured } from "@/lib/supabase/admin";
import OperatorsClient from "./operators-client";

export const metadata = { title: "Field operators" };

/**
 * Admin → Field operators. Create operator logins, approve or suspend them,
 * and see the review score and open complaints for each one.
 */
export default async function AdminOperatorsPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  await requireRole("admin");
  const params = await searchParams;

  const [operators, profiles, coverage, emails] = await Promise.all([
    getOperatorsWithFields(),
    getAllProfiles(),
    getFieldCoverage(),
    getUserEmails(),
  ]);

  // Players an admin could promote instead of creating a fresh login, with
  // the email the note about it will go to.
  const promotable = profiles
    .filter((p) => p.role === "player" && p.account_status === "active")
    .map((p) => ({ id: p.id, name: p.full_name, email: emails[p.id] ?? null }));

  return (
    <OperatorsClient
      operators={operators}
      promotable={promotable}
      coverage={coverage}
      adminApiReady={isAdminApiConfigured}
      initialCreate={params.new === "1"}
    />
  );
}
