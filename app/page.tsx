import localFont from "next/font/local";
import { redirect } from "next/navigation";
import { LandingApp } from "@/components/landing-app";
import { LandingEntry } from "@/components/landing-entry";
import { LandingHero } from "@/components/landing-hero";
import { LandingPromises } from "@/components/landing-promises";
import { LandingQueue } from "@/components/landing-queue";
import { LandingReady } from "@/components/landing-ready";
import styles from "@/components/landing.module.css";
import { getUserWithProfile } from "@/lib/auth/get-user";
import { dashboardPathForRole } from "@/lib/auth/roles";
import { getFieldsForBrowse } from "@/lib/data/fields";
import { ADDIS_TZ, todayInAddis } from "@/lib/fields/availability";
import { LANDING_FIELDS, toLandingFields } from "@/lib/landing-content";

// The user's own display face, metrics rebuilt so its capitals set tight.
// It carries A to Z only; punctuation falls through to Inter 900.
const walpay = localFont({
  src: "./fonts/walpay-tight.woff2",
  variable: "--font-walpay",
  // One face for every weight, so a heavy title never gets a faked bold.
  weight: "100 900",
  display: "swap",
});

// Digits drawn for Walpay's cap height (Walpay has none), derived from
// Bowlby One under the SIL Open Font License.
const numerals = localFont({
  src: "./fonts/kuas-numerals.woff2",
  variable: "--font-numerals",
  weight: "100 900",
  display: "swap",
});

/**
 * The welcome page is for guests only. Once you have an account this is never
 * your landing spot again, you go straight to the dashboard for your role, and
 * you only see this page again after logging out. Middleware does the same
 * redirect at the edge; this is the server-side belt to that braces.
 */
export default async function HomePage() {
  const { user, profile } = await getUserWithProfile();
  if (user && profile) redirect(dashboardPathForRole(profile.role));

  const now = new Intl.DateTimeFormat("en-GB", {
    timeZone: ADDIS_TZ,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date());
  const live = toLandingFields(await getFieldsForBrowse(), todayInAddis(), now);
  const fields = live.length > 0 ? live : LANDING_FIELDS;
  // The phone mock wants one of the bundled photos, which load at once.
  const phoneField = fields.find((f) => f.image_url.startsWith("/")) ?? fields[0];

  return (
    <div className={`${styles.root} ${walpay.variable} ${numerals.variable}`}>
      <main>
        <LandingHero />
        <LandingEntry fields={fields} />
        <LandingQueue fields={fields} />
        <LandingPromises />
        <LandingApp field={phoneField} />
        <LandingReady fields={fields} />
      </main>
    </div>
  );
}
