import { getServerT } from "@/lib/i18n-server";
import { getBrowsableFields } from "@/lib/data/fields";
import { FieldsBrowser } from "./fields-browser";

/**
 * The field directory. Public — guests can browse pitches, their photos, and
 * open slots. Booking a slot needs an account (the field detail page sends
 * signed-out visitors to log in). Admins and field operators are routed to
 * their own dashboards by middleware.
 */
export default async function FieldsPage() {
  const { t } = await getServerT();
  const fields = await getBrowsableFields();

  return (
    <div>
      {/* Cinematic directory hero */}
      <section className="kx-canvas-dark">
        <div className="container py-16 sm:py-20 lg:py-24">
          <span className="kx-eyebrow kx-eyebrow--on-dark">
            {t("Field directory", "የሜዳ ማውጫ")}
          </span>
          <h1 className="kx-display mt-6 max-w-3xl">
            {t("Football fields in Addis Ababa", "በአዲስ አበባ የእግር ኳስ ሜዳዎች")}
          </h1>
          <p className="kx-lead mt-5 max-w-2xl text-white/70">
            {t(
              "Browse pitches by area, type, and price. Tap a field to see its available time slots.",
              "ሜዳዎችን በአካባቢ፣ በዓይነት እና በዋጋ ያስሱ። ክፍት የሰዓት ክፍተቶቹን ለማየት ሜዳ ይንኩ",
            )}
          </p>
        </div>
      </section>

      {/* Search, filters, and the pitch grid */}
      <section className="kx-canvas-light">
        <div className="container py-12 lg:py-16">
          <FieldsBrowser fields={fields} />
        </div>
      </section>
    </div>
  );
}
