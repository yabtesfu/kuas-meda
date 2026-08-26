import { getUserWithProfile } from "@/lib/auth/get-user";
import { getOperatorBadges, getOperatorNotifications } from "@/lib/data/operator";
import { OperatorShell } from "@/components/operator/operator-shell";

/**
 * Every field operator screen renders inside the console shell: the icon rail
 * on the left (app bar + bottom tabs on mobile), the mist canvas on the right.
 *
 * This layout is chrome only. Role enforcement stays in each page
 * (requireRole / requireApprovedOperator), and RLS means the badge queries
 * return nothing for anyone who is not this operator. An operator who is not
 * approved yet gets the locked shell: holding page, Support, Profile.
 */
export default async function OperatorSectionLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, profile } = await getUserWithProfile();

  const approved =
    !!user &&
    profile?.role === "field_operator" &&
    profile.operator_status === "approved";

  const [badges, notifications] =
    approved && user
      ? await Promise.all([
          getOperatorBadges(user.id),
          getOperatorNotifications(user.id),
        ])
      : [undefined, []];

  return (
    <OperatorShell
      name={profile?.full_name}
      subCity={profile?.operator_sub_city}
      avatarUrl={profile?.avatar_url}
      locked={!approved}
      badges={badges}
      notifications={notifications}
    >
      {children}
    </OperatorShell>
  );
}
