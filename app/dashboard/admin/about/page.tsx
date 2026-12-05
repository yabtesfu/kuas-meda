import { requireRole } from "@/lib/auth/require-role";
import { getServerT } from "@/lib/i18n-server";
import { AboutContent } from "@/components/about-content";

export const metadata = { title: "About" };

/** The public About page inside the admin console, with the admin's own doors in the hero. */
export default async function AdminAboutPage() {
  await requireRole("admin");
  const { t } = await getServerT();
  return (
    <div className="ax-about">
      <AboutContent
        embedded
        doors={{
          primary: { href: "/dashboard/admin", label: t("Open the console") },
          secondary: { href: "/dashboard/admin/operators", label: t("Field operators") },
        }}
      />
    </div>
  );
}
