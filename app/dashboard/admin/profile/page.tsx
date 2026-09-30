import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";
import { getAdminActivity, getAdminOverview } from "@/lib/data/admin";
import { todayKey } from "@/lib/utils";
import AdminProfileClient from "./admin-profile-client";

export const metadata = { title: "Profile" };

/**
 * The admin's own profile, inside the console shell.
 *
 * It lives here rather than at /profile so it inherits the console chrome,
 * the shared /profile route sits outside /dashboard/admin, so an admin
 * landing there dropped back to the public site header, which read as a
 * different product mid-session.
 *
 * Nothing here is a player scoreboard: no rating, no reliability score, no
 * stories. An admin is not rated by the people they moderate. Every number is
 * counted live, and the activity is read from the rows that name this admin.
 */
export default async function AdminProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string }>;
}) {
  const { user, profile } = await requireRole("admin");
  const openEditor = (await searchParams).edit === "1";

  const [{ stats }, actions] = await Promise.all([
    getAdminOverview(),
    getAdminActivity(user.id),
  ]);

  // A verified factor is what makes the next level aal2.
  let twoStep = false;
  const supabase = await createClient();
  if (supabase) {
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    twoStep = aal?.nextLevel === "aal2";
  }
  const passkeys = user.app_metadata?.passkeys;

  // The last seven Addis Ababa days, oldest first, with this admin's actions
  // counted into them. Done here so server and browser agree on the days.
  const today = new Date(`${todayKey()}T00:00:00Z`);
  const week = Array.from({ length: 7 }, (_, i) => {
    const day = new Date(today);
    day.setUTCDate(today.getUTCDate() - (6 - i));
    const key = day.toISOString().slice(0, 10);
    return {
      key,
      count: actions.filter((a) => todayKey(new Date(a.at)) === key).length,
    };
  });

  return (
    <AdminProfileClient
      profile={profile}
      email={user.email ?? ""}
      lastSignInAt={user.last_sign_in_at ?? null}
      stats={stats}
      actions={actions.slice(0, 12)}
      week={week}
      openEditor={openEditor}
      security={{
        twoStep,
        passkeys: Array.isArray(passkeys) ? passkeys.length : 0,
      }}
    />
  );
}
