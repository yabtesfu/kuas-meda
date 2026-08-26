import type { Metadata } from "next";
import { getServerT } from "@/lib/i18n-server";
import { getUserWithProfile } from "@/lib/auth/get-user";
import { getFieldsForBrowse } from "@/lib/data/fields";
import { todayInAddis } from "@/lib/fields/availability";
import { FieldsBrowser } from "@/components/fields/fields-browser";

export const metadata: Metadata = {
  title: "Fields",
  description:
    "Every bookable football pitch in Addis Ababa in one place, with real photos, honest prices and live availability.",
};

export default async function FieldsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { t } = await getServerT();
  const [{ profile }, fields, { q }] = await Promise.all([
    getUserWithProfile(),
    getFieldsForBrowse(),
    searchParams,
  ]);

  // Resolved server-side so the rendered markup and the first client render
  // agree on which day "today" is, even across a midnight request.
  const todayIso = todayInAddis();

  return (
    <FieldsBrowser
      fields={fields}
      todayIso={todayIso}
      // A signed-in player doesn't need "Login to book" - they get the
      // directory straight away, with the search box first.
      signedIn={!!profile}
      initialQuery={q ?? ""}
      copy={{
        crumbHome: t("Home", "መነሻ"),
        crumbHere: t("Book a field", "ሜዳ ያስይዙ"),
        title: t("Book your field now", "ሜዳዎን አሁን ያስይዙ"),
        lead: t(
          "Every bookable pitch in Addis Ababa in one place, with real photos, honest prices and live availability. Pick a date, see which pitches are open when you like to play, and lock in your game before someone else does.",
          "በአዲስ አበባ የሚያዙ ሜዳዎች በሙሉ በአንድ ቦታ፣ ከእውነተኛ ፎቶዎች፣ ግልጽ ዋጋዎች እና ቀጥታ ክፍት ሰዓቶች ጋር። ቀን ይምረጡ፣ በሚፈልጉት ሰዓት የትኞቹ ሜዳዎች ክፍት እንደሆኑ ይመልከቱ፣ እና ሌላ ሰው ከመያዙ በፊት ጨዋታዎን ያረጋግጡ",
        ),
        ctaBook: t("Login to book your field", "ለማስያዝ ይግቡ"),
        ctaBrowse: t("Browse fields", "ሜዳዎችን ይመልከቱ"),
        ctaSeeOpen: t("See open pitches", "ክፍት ሜዳዎችን ይመልከቱ"),
        allFields: t("All fields", "ሁሉም ሜዳዎች"),
        searchPlaceholder: t("Search fields", "ሜዳዎችን ይፈልጉ"),
        noResults: t(
          "No fields match your filters yet.",
          "ከማጣሪያዎችዎ ጋር የሚዛመድ ሜዳ የለም",
        ),
        clearFilters: t("Clear filters", "ማጣሪያዎችን ያጽዱ"),
      }}
    />
  );
}
