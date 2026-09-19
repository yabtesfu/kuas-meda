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
  // Cancel the console canvas padding so the page runs edge to edge between
  // the controls row and the footer band, like the public route does.
  return (
    <div className="-mx-3 -mb-10 -mt-2 sm:-mx-6 lg:-mb-12 lg:-mt-6">
      <AboutContent embedded />
    </div>
  );
}
