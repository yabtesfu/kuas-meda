import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";
import AdminProfileClient from "./admin-profile-client";

export const metadata = { title: "Profile" };

/**
 * The admin's own profile, inside the console shell.
 *
 * It lives here rather than at /profile so it inherits the console chrome —
 * the shared /profile route sits outside /dashboard/admin, so an admin
 * landing there dropped back to the public site header, which read as a
 * different product mid-session.
 *
 * Nothing here is a player scoreboard: no rating, no reliability score, no
 * stories. An admin is not rated by the people they moderate.
 */
export default async function AdminProfilePage() {
  const { user, profile } = await requireRole("admin");

  // How much this account actually oversees. Counted live so the numbers
  // can't drift from what the console shows.
  let scope = { operators: 0, fields: 0, users: 0, openDisputes: 0 };
  const supabase = await createClient();
  if (supabase) {
    const [operatorsRes, fieldsRes, usersRes, disputesRes] = await Promise.all([
      supabase
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .eq("role", "field_operator"),
      supabase.from("fields").select("id", { count: "exact", head: true }),
      supabase.from("profiles").select("id", { count: "exact", head: true }),
      supabase
        .from("reports")
        .select("id", { count: "exact", head: true })
        .eq("status", "pending"),
    ]);
    scope = {
      operators: operatorsRes.count ?? 0,
      fields: fieldsRes.count ?? 0,
      users: usersRes.count ?? 0,
      openDisputes: disputesRes.count ?? 0,
    };
  }

  return (
    <AdminProfileClient
      profile={profile}
      email={user.email ?? ""}
      lastSignInAt={user.last_sign_in_at ?? null}
      scope={scope}
    />
  );
}
