import { redirect } from "next/navigation";
import { getUserWithProfile } from "@/lib/auth/get-user";
import { dashboardPathForRole } from "@/lib/auth/roles";

/** Entry point — routes each user to their role-specific dashboard. */
export default async function DashboardIndexPage() {
  const { user, profile } = await getUserWithProfile();

  if (!user || !profile) redirect("/login");

  redirect(dashboardPathForRole(profile.role));
}
