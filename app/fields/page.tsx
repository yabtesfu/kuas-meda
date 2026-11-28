import type { Metadata } from "next";
import localFont from "next/font/local";
import Link from "next/link";
import { Users } from "lucide-react";
import { getServerT } from "@/lib/i18n-server";
import { getUserWithProfile } from "@/lib/auth/get-user";
import { getFieldsForBrowse } from "@/lib/data/fields";
import { getConsoleCounts } from "@/lib/data/player";
import { todayInAddis } from "@/lib/fields/availability";
import { FieldsBrowser } from "@/components/fields/fields-browser";
import { FieldsGuest } from "@/components/fields/fields-guest";
import {
  PlayerShell,
  PlayerPageHead,
} from "@/components/player/player-shell";

// The guest page's titles are set in Walpay Tight, as the landing's are.
const walpay = localFont({
  src: "../fonts/walpay-tight.woff2",
  variable: "--font-walpay",
  weight: "100 900",
  display: "swap",
});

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
  searchParams: Promise<{ q?: string; filter?: string }>;
}) {
  const { lang, t } = await getServerT();
  const [{ user, profile }, fields, { q, filter }] = await Promise.all([
    getUserWithProfile(),
    getFieldsForBrowse(),
    searchParams,
  ]);

  // Resolved on the server so the rendered markup and the first client render
  // agree on which day "today" is, even across a midnight request.
  const todayIso = todayInAddis();
  const isPlayer = profile?.role === "player";
  const monthLabel = new Date(`${todayIso}T12:00:00Z`).toLocaleDateString(
    "en-US",
    { month: "long", year: "numeric", timeZone: "UTC" },
  );
  const subCities = new Set(fields.map((f) => f.sub_city)).size;

  const copy = {
    crumbHome: t("Home"),
    crumbHere: t("Book a field"),
    title: t("Book your field now"),
    lead: t(
      "Every bookable pitch in Addis Ababa in one place.",
    ),
    ctaBook: t("Login to book your field"),
    ctaBookShort: t("Login to book"),
    ctaBrowse: t("Browse fields"),
    ctaSeeOpen: t("See open pitches"),
    allFields: t("All fields"),
    searchPlaceholder: t("Search fields"),
    noResults: t("No fields match your filters yet."),
    clearFilters: t("Clear filters"),
  };

  if (isPlayer && user) {
    const { duesOwed, notifCount, friendRequests } = await getConsoleCounts(user.id);
    return (
      <PlayerShell
        profile={profile}
        duesOwed={duesOwed}
        notifCount={notifCount}
        friendRequests={friendRequests}
        title="Browse fields"
      >
        <PlayerPageHead
          location
          eyebrow={`${monthLabel} · ${t(`${subCities} sub cit${subCities === 1 ? "y" : "ies"}`)}`}
          title={t("Browse fields")}
          actions={
            <Link href="/groups" className="pk-btn pk-btn--primary pk-pagehead__cta">
              <Users className="h-4 w-4" aria-hidden />
              {t("Find groups")}
            </Link>
          }
        />
        <FieldsBrowser
          fields={fields}
          todayIso={todayIso}
          signedIn
          embedded
          initialQuery={q ?? ""}
          initialFilter={filter}
          copy={copy}
        />
      </PlayerShell>
    );
  }

  return (
    <div className={walpay.variable}>
      <FieldsGuest
        fields={fields}
        todayIso={todayIso}
        signedIn={!!profile}
        initialQuery={q ?? ""}
        initialFilter={filter}
      />
    </div>
  );
}
