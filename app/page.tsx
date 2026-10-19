import Link from "next/link";
import { redirect } from "next/navigation";
import { Reveal } from "@/components/reveal";
import { DisplayTitle } from "@/components/display-title";
import { BuiltForEveryone } from "@/components/built-for-everyone";
import { LandingHero } from "@/components/landing-hero";
import { KuasMedaWay } from "@/components/kuas-meda-way";
import { LandingFields } from "@/components/landing-fields";
import { getServerT } from "@/lib/i18n-server";
import { getUserWithProfile } from "@/lib/auth/get-user";
import { dashboardPathForRole } from "@/lib/auth/roles";

/**
 * The welcome page is for guests only. Once you have an account this is never
 * your landing spot again, you go straight to the dashboard for your role, and
 * you only see this page again after logging out. Middleware does the same
 * redirect at the edge; this is the server-side belt to that braces.
 */
export default async function HomePage() {
  const { user, profile } = await getUserWithProfile();
  if (user && profile) redirect(dashboardPathForRole(profile.role));

  const { t } = await getServerT();

  return (
    <>
      {/* Hero: framed photo stage, copy centred over it -------------- */}
      <LandingHero />

      {/* The Kuas Meda way: the app phone beside the features ------- */}
      <KuasMedaWay />

      {/* Fields: the hourly card between two photo decks --------- */}
      <LandingFields />

      {/* Built for everyone: the three role cards -------------------- */}
      <BuiltForEveryone />

      {/* Final CTA: the round card with the globe on its crest ------- */}
      {/* flow-root keeps the CTA card's top margin inside the section, so the
          canvas runs unbroken from the role cards to the footer. */}
      <section className="kx-landing-surface flow-root pb-24">
        <div className="container">
          <Reveal className="rf-cta reveal-zoom">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/ready-photos/globe_ball.webp"
              alt=""
              aria-hidden
              className="rf-cta__globe"
            />
            <div aria-hidden className="rf-cta__glow" />
            <div className="rf-cta__inner">
              <DisplayTitle
                className="rf-cta__title"
                text={t("Ready to play", "ተጨማሪ እግር ኳስ")}
                accent={t("more football?", "ለመጫወት ዝግጁ ነዎት?")}
              />
              <p className="rf-cta__sub">
                {t(
                  "Join Kuas Meda, browse fields around Addis Ababa, and find your next game today.",
                  "Kuas Meda ን ይቀላቀሉ፣ በአዲስ አበባ ዙሪያ ሜዳዎችን ይመልከቱ፣ እና ዛሬ የሚቀጥለውን ጨዋታዎን ያግኙ",
                )}
              </p>
              <div className="rf-cta__btns">
                <Link href="/signup" className="km-btn km-btn-primary">
                  {t("Get started free", "በነጻ ይጀምሩ")} <span aria-hidden>→</span>
                </Link>
                <Link href="/about#how-it-works" className="km-btn km-btn-ghost">
                  {t("See how it works", "እንዴት እንደሚሰራ ይመልከቱ")}
                </Link>
              </div>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
