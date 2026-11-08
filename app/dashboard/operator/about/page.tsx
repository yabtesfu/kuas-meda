import { requireRole } from "@/lib/auth/require-role";
import { getServerT } from "@/lib/i18n-server";
import { OpPageHeader } from "@/components/operator/op-page-header";
import { AboutStory } from "@/components/about-story";
import { AboutDoors } from "@/components/about-doors";

export const metadata = { title: "About" };

/**
 * Field operator → About.
 *
 * The platform's story inside the operator console, under the console's own
 * page head and closing on the operator's doors. Open to every operator,
 * approved or still waiting.
 */
export default async function OperatorAboutPage() {
  await requireRole("field_operator");
  const { t } = await getServerT();
  return (
    <>
      <OpPageHeader
        titleEn="About"
        description={t(
          "What Kuas Meda is, and where your fields fit in.",
        )}
      />
      <div className="about-shopify-type overflow-hidden rounded-[1.25rem]">
        <AboutStory />
      </div>
      <AboutDoors
        title={t("Your fields, on the same board.")}
        text={t(
          "What players see about your pitches starts in your console: the slots, the calendar, the bookings.",
        )}
        primary={{ href: "/dashboard/operator", label: t("Your fields") }}
        secondary={{
          href: "/dashboard/operator/calendar",
          label: t("Your calendar"),
        }}
      />
    </>
  );
}
