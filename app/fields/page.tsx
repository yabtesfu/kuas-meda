import type { Metadata } from "next";
import Link from "next/link";
import { Users } from "lucide-react";
import { getServerT } from "@/lib/i18n-server";
import { getUserWithProfile } from "@/lib/auth/get-user";
import { getFieldsForBrowse } from "@/lib/data/fields";
import { getConsoleCounts } from "@/lib/data/player";
import { todayInAddis } from "@/lib/fields/availability";
import { FieldsBrowser } from "@/components/fields/fields-browser";
import {
  PlayerShell,
  PlayerPageHead,
  PlayerFootNote,
} from "@/components/player/player-shell";

export const metadata: Metadata = {
  title: "Fields",
  description:
    "Every bookable football pitch in Addis Ababa in one place, with real photos, honest prices and live availability.",
};

/**
 * Two surfaces, one directory.
 *
 * A guest gets the marketing page: the hero, the pitch for the product, and a
 * prompt to log in before booking. A signed in player gets the same directory
 * inside their console, under the rail they arrived from, because being sold
 * the product and asked to log in is nonsense once you are already a member.
 */
export default async function FieldsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { t } = await getServerT();
  const [{ user, profile }, fields, { q }] = await Promise.all([
    getUserWithProfile(),
    getFieldsForBrowse(),
    searchParams,
  ]);

  // Resolved on the server so the rendered markup and the first client render
  // agree on which day "today" is, even across a midnight request.
  const todayIso = todayInAddis();
  const isPlayer = profile?.role === "player";

  const copy = {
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
    noResults: t("No fields match your filters yet.", "ከማጣሪያዎችዎ ጋር የሚዛመድ ሜዳ የለም"),
    clearFilters: t("Clear filters", "ማጣሪያዎችን ያጽዱ"),
  };

  if (isPlayer && user) {
    const { duesOwed, notifCount } = await getConsoleCounts(user.id);
    return (
      <PlayerShell
        profile={profile}
        duesOwed={duesOwed}
        notifCount={notifCount}
        title="Browse fields"
        titleAm="ሜዳዎችን ይመልከቱ"
      >
        <PlayerPageHead
          title={t("Browse fields", "ሜዳዎችን ይመልከቱ")}
          actions={
            <Link href="/groups" className="pk-ghostbtn">
              <Users className="h-3.5 w-3.5" />
              {t("Find groups", "ቡድኖች ያግኙ")}
            </Link>
          }
        />
        <FieldsBrowser
          fields={fields}
          todayIso={todayIso}
          signedIn
          embedded
          initialQuery={q ?? ""}
          copy={copy}
        />
        <PlayerFootNote />
      </PlayerShell>
    );
  }

  return (
    <FieldsBrowser
      fields={fields}
      todayIso={todayIso}
      signedIn={!!profile}
      initialQuery={q ?? ""}
      copy={copy}
    />
  );
}
