import { requireRole } from "@/lib/auth/require-role";
import { AboutContent } from "@/components/about-content";

export const metadata = { title: "About" };

/**
 * Field operator → About.
 *
 * The public About page, rendered inside the operator console so the rail,
 * top bar and bell stay exactly where they were. Open to every operator,
 * approved or still waiting.
 */
export default async function OperatorAboutPage() {
  await requireRole("field_operator");
  // Cancel the console canvas padding so the page runs edge to edge between
  // the controls row and the footer band, like the public route does.
  return (
    <div className="-mx-3 -mb-10 -mt-2 sm:-mx-6 lg:-mb-12 lg:-mt-6">
      <AboutContent embedded />
    </div>
  );
}
