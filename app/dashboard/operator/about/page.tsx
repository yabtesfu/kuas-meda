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
  return <AboutContent embedded />;
}
