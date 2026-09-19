import { requireRole } from "@/lib/auth/require-role";
import { AboutContent } from "@/components/about-content";

export const metadata = { title: "About" };

/**
 * Admin console: About.
 *
 * The public About page, rendered inside the admin console so the rail and
 * the controls stay where they were on the way there and back.
 */
export default async function AdminAboutPage() {
  await requireRole("admin");
  return <AboutContent embedded />;
}
