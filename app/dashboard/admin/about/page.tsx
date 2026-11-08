import { requireRole } from "@/lib/auth/require-role";
import { getServerT } from "@/lib/i18n-server";
import { DashboardShell } from "@/components/dashboard-shell";
import { AboutStory } from "@/components/about-story";
import { AboutDoors } from "@/components/about-doors";

export const metadata = { title: "About" };

/**
 * Admin console: About.
 *
 * The platform's story inside the admin console, under the editorial page
 * head the other admin sections use and closing on the admin's doors.
 */
export default async function AdminAboutPage() {
  await requireRole("admin");
  const { t } = await getServerT();
  return (
    <DashboardShell
      title={t("About us")}
      editorial
      description={t(
        "What Kuas Meda promises players and field operators.",
      )}
    >
      <div className="about-shopify-type overflow-hidden rounded-[1.25rem]">
        <AboutStory />
      </div>
      <AboutDoors
        title={t("The platform runs from your console.")}
        text={t(
          "Fields, operators, players and disputes, in one place.",
        )}
        primary={{ href: "/dashboard/admin", label: t("Open the console") }}
        secondary={{
          href: "/dashboard/admin/operators",
          label: t("Field operators"),
        }}
      />
    </DashboardShell>
  );
}
