import type { ReactNode } from "react";
import Link from "next/link";
import { Reveal } from "@/components/reveal";
import { DisplayTitle } from "@/components/display-title";
import { WaterSurface } from "@/components/water-surface";
import { AboutStory } from "@/components/about-story";
import { getServerT } from "@/lib/i18n-server";
import { cn } from "@/lib/utils";

type Door = { href: string; label: string };

/**
 * The About page: hero and story. A guest's buttons invite them to join; a
 * console passes its role's own doors in their place and keeps the same
 * design.
 */
export async function AboutContent({
  embedded = false,
  doors,
  heroChrome,
}: {
  /** Inside a console: a div instead of main, since the shell owns the page's main. */
  embedded?: boolean;
  /** The hero's two buttons, translated by the caller. Without them, the guest's. */
  doors?: { primary: Door; secondary: Door };
  /** Drawn at the hero's top right, such as the player's bell. */
  heroChrome?: ReactNode;
}) {
  const { t } = await getServerT();
  const d = doors ?? {
    primary: { href: "/signup", label: t("Get started") },
    secondary: { href: "/fields", label: t("Explore fields") },
  };

  const Root = embedded ? "div" : "main";

  return (
    <Root data-site-page={embedded ? undefined : ""} className={cn("about-shopify-type", embedded && "overflow-hidden")}>
      {/* 1. Hero: template: dark canvas, grid, glow, rings, room for overhang */}
      <section className="about-hero kx-canvas-dark">
        <div aria-hidden className="about-hero__grid" />
        <div aria-hidden className="about-hero__glow" />
        <div aria-hidden className="about-hero__ring kx-sd-drift" />
        <div aria-hidden className="about-hero__ring about-hero__ring--dashed kx-sd-drift" />
        <WaterSurface />
        {heroChrome && <div className="about-hero__chrome">{heroChrome}</div>}
        <Reveal className="relative mx-auto flex max-w-4xl flex-col items-center text-center">
          <DisplayTitle
            as="h1"
            className="about-hero__title"
            text={t("Fair football for a")}
            accent={t("fast growing city")}
          />
          <p className="mt-7 max-w-2xl text-lg leading-relaxed text-slate-600 dark:text-white/70">
            {t("Addis Ababa is building pitches fast. Kuas Meda puts every slot, team and booking in one fair system.")}
          </p>
          <div className="about-hero__ctas mt-10 flex flex-wrap items-center justify-center gap-3">
            <Link href={d.primary.href} className="km-btn km-btn-split">
              {d.primary.label}
              <span className="km-chip" aria-hidden>→</span>
            </Link>
            <Link href={d.secondary.href} className="km-btn km-btn-split km-btn-split-ghost">
              {d.secondary.label}
              <span className="km-chip" aria-hidden>→</span>
            </Link>
          </div>
        </Reveal>
      </section>

      {/* 2 to 4. The matchboard, How it works and Why Kuas Meda */}
      <AboutStory />
    </Root>
  );
}
