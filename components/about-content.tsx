import type { ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { Reveal } from "@/components/reveal";
import { DisplayTitle } from "@/components/display-title";
import { WaterSurface } from "@/components/water-surface";
import { AboutStory } from "@/components/about-story";
import { getServerT } from "@/lib/i18n-server";
import { cn } from "@/lib/utils";

type Door = { href: string; label: string };

/**
 * The About page: hero, story and closing card. A guest's buttons invite them
 * to join; a console passes its role's own doors in their place and keeps the
 * same design.
 */
export async function AboutContent({
  embedded = false,
  doors,
  heroChrome,
}: {
  /** Inside a console: a div instead of main, since the shell owns the page's main. */
  embedded?: boolean;
  /** The three buttons, translated by the caller. Without them, the guest's. */
  doors?: { primary: Door; secondary: Door; closing: Door };
  /** Drawn at the hero's top right, such as the player's bell. */
  heroChrome?: ReactNode;
}) {
  const { t } = await getServerT();
  const d = doors ?? {
    primary: { href: "/signup", label: t("Get started", "ይጀምሩ") },
    secondary: { href: "/fields", label: t("Explore fields", "ሜዳዎችን ይመልከቱ") },
    closing: { href: "/fields", label: t("Explore fields", "ሜዳዎችን ይመልከቱ") },
  };

  const Root = embedded ? "div" : "main";

  return (
    <Root className={cn("about-shopify-type", embedded && "overflow-hidden")}>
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
            className="about-hero__title text-slate-900 dark:text-white"
            text={t("Fair football for a", "ለፈጣን እድገት ላለ ከተማ")}
            accent={t("fast growing city", "ፍትሃዊ እግር ኳስ")}
            accentClassName="text-pitch dark:text-pitch-light"
          />
          <p className="mt-7 max-w-2xl text-lg leading-relaxed text-slate-600 dark:text-white/70">
            {t(
              "Addis Ababa is building pitches faster than anyone can keep track of. Kuas Meda turns manual, first come, first shout field management into one clear digital system for slots, teams, and bookings.",
              "አዲስ አበባ ማንም ሊከታተለው ከሚችለው በላይ በፍጥነት ሜዳዎችን እየገነባች ነው። Kuas Meda በእጅ የሚሰራውን የሜዳ አስተዳደር ለሰዓት ክፍተቶች፣ ለቡድኖች እና ለማስያዣዎች ወደ አንድ ግልጽ ዲጂታል ስርዓት ይለውጣል",
            )}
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

      {/* 5. Closing CTA: dark card with the pitch artwork overhanging the top */}
      <section id="about-final" className="about-final">
        <Reveal className="about-final__card about-final__in">
          {/* The wrapper takes the scroll entrance; the artwork inside keeps
              its own float and hover transforms. */}
          <span className="about-final__artwrap about-final__in">
            <Image
              src="/landing-page-assets/about-icon.png"
              alt=""
              aria-hidden
              width={1536}
              height={1024}
              priority={false}
              className="about-final__art"
            />
          </span>
          <div aria-hidden className="about-final__glow" />
          <div className="about-final__inner">
            <DisplayTitle
              className="about-final__title about-final__in"
              text={t("Built for better", "ለተሻለ የተደራጁ")}
              accent={t("organized matches", "ጨዋታዎች የተሰራ")}
            />
            <Link href={d.closing.href} className="km-btn km-btn-split about-final__cta about-final__in">
              {d.closing.label}
              <span className="km-chip" aria-hidden>→</span>
            </Link>
          </div>
        </Reveal>
      </section>
    </Root>
  );
}
