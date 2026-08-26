import { redirect } from "next/navigation";
import { getUserWithProfile } from "@/lib/auth/get-user";
import { dashboardPathForRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import AdminVerifyClient from "./verify-client";

export const metadata = { title: "Verify it's you" };

/**
 * MFA step-up for the admin console. requireRole("admin") redirects here when
 * the admin has TOTP enrolled but the current session is still AAL1 — so this
 * page deliberately does NOT use requireRole (that would loop) and re-checks
 * the pieces itself. Once the session is AAL2 (or no step-up is needed) it
 * bounces straight back to the console.
 */
export default async function AdminVerifyPage() {
  const { user, profile } = await getUserWithProfile();
  if (!user || !profile) redirect("/login");
  if (profile.account_status === "banned") redirect("/banned");
  if (profile.role !== "admin") redirect(dashboardPathForRole(profile.role));

  const supabase = await createClient();
  if (supabase) {
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (!aal || aal.nextLevel !== "aal2" || aal.currentLevel === "aal2") {
      redirect("/dashboard/admin");
    }
  } else {
    redirect("/dashboard/admin");
  }

  return <AdminVerifyClient />;
}
