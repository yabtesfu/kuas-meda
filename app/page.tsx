import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  ArrowUpRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/reveal";
import { DisplayTitle } from "@/components/display-title";
import { HowItWorks } from "@/components/how-it-works";
import { BuiltForEveryone } from "@/components/built-for-everyone";
import { LandingHero } from "@/components/landing-hero";
import { WayAndProblem } from "@/components/way-and-problem";
import { LANDING_FIELDS } from "@/lib/landing-content";
import { getServerT } from "@/lib/i18n-server";
import { getUserWithProfile } from "@/lib/auth/get-user";
import { dashboardPathForRole } from "@/lib/auth/roles";
import { formatBirr } from "@/lib/utils";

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
  const featuredFields = LANDING_FIELDS;

  return (
    // The landing is its own dark canvas in both themes, the way Support is:
    // the photography, the band and the cards are authored dark, and this
    // class scopes every dark token and dark: rule to the page alone.
    <div className="dark">
      {/* Hero: sticky photo stage + payoff marquee ----------------- */}
      <LandingHero />

      {/* The Kuas Meda way + the problem: one frame, phone flies in --- */}
      <WayAndProblem />

      {/* Built for everyone: draggable rotating cards ---------------- */}
      <BuiltForEveryone />

      {/* How it works: scroll-driven timeline ------------------------- */}
      <HowItWorks />

      {/* Fields: expanding album gallery ----------------------------- */}
      <section className="kx-section kx-canvas-light">
        <div className="container">
          <Reveal className="mx-auto max-w-2xl text-center">
            <DisplayTitle text={t("Fields", "ሜዳዎች")} />
          </Reveal>

          <div className="ff-grid mt-12">
            {/* Featured price card */}
            <Reveal className="reveal-left">
              <div className="ff-card ff-feature">
                <p className="ff-feature__title">
                  {t("Fields by the hour", "ሜዳዎች በሰዓት")}
                </p>
                <div className="ff-feature__list">
                  {featuredFields.map((field) => (
                    <div key={field.id} className="ff-feature__row">
                      <span className="truncate">{field.name}</span>
                      <span>{formatBirr(field.price_per_hour)}</span>
                    </div>
                  ))}
                </div>
                <Link href="/support" className="ff-feature__note">
                  {t("How does booking work?", "ማስያዝ እንዴት ይሰራል?")}
                </Link>
                <Button asChild className="w-full">
                  <Link href="/fields">
                    {t("Find More Fields", "ተጨማሪ ሜዳዎች")}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </div>
            </Reveal>

            {/* Field photo cards */}
            {featuredFields.map((field, index) => (
              <Reveal key={field.id} className="reveal-zoom" delay={(index + 1) * 90}>
                <Link
                  href={`/fields/${field.id}`}
                  className="ff-card ff-photo"
                  aria-label={field.name}
                >
                  <Image
                    src={field.image_url ?? "/field-photos/cmc-football-pitch/card.webp"}
                    alt={field.name}
                    fill
                    sizes="(max-width: 640px) 92vw, (max-width: 1024px) 45vw, 23vw"
                    className="ff-photo__img"
                  />
                  <span className="ff-badge">
                    <span aria-hidden className="ff-badge__dot" />
                    {t("Available", "ክፍት")}
                  </span>
                  <div className="ff-photo__foot">
                    <p className="ff-photo__title">{field.name}</p>
                    <span aria-hidden className="ff-photo__arrow">
                      <ArrowUpRight className="h-5 w-5" />
                    </span>
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA: globe + bold heading ----------------------------- */}
      {/* flow-root keeps the CTA card's top margin inside the section, so the
          canvas runs unbroken from the fields grid to the footer. */}
      <section className="kx-canvas-light flow-root pb-24">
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
                <Link href="/about" className="km-btn km-btn-ghost">
                  {t("See how it works", "እንዴት እንደሚሰራ ይመልከቱ")}
                </Link>
              </div>
            </div>
          </Reveal>
        </div>
      </section>
    </div>
  );
}
