import Link from "next/link";
import Image from "next/image";
import { Reveal } from "@/components/reveal";
import { DisplayTitle } from "@/components/display-title";
import { WaterSurface } from "@/components/water-surface";
import { AboutStory } from "@/components/about-story";
import { getServerT } from "@/lib/i18n-server";

/**
 * The public About page: the hero and the closing invitation are written for
 * a guest, so only the public route renders this. The consoles compose their
 * own About from AboutStory and their own doors.
 */
export async function AboutContent() {
  const { t } = await getServerT();

  return (
    <main className="about-shopify-type">
      {/* 1. Hero: template: dark canvas, grid, glow, rings, room for overhang */}
      <section className="about-hero kx-canvas-dark">
        <div aria-hidden className="about-hero__grid" />
        <div aria-hidden className="about-hero__glow" />
        <div aria-hidden className="about-hero__ring kx-sd-drift" />
        <div aria-hidden className="about-hero__ring about-hero__ring--dashed kx-sd-drift" />
        <WaterSurface />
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
            <Link href="/signup" className="km-btn km-btn-split">
              {t("Get started", "ይጀምሩ")}
              <span className="km-chip" aria-hidden>→</span>
            </Link>
            <Link href="/fields" className="km-btn km-btn-split km-btn-split-ghost">
              {t("Explore fields", "ሜዳዎችን ይመልከቱ")}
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
            <Link href="/fields" className="km-btn km-btn-split about-final__cta about-final__in">
              {t("Explore fields", "ሜዳዎችን ይመልከቱ")}
              <span className="km-chip" aria-hidden>→</span>
            </Link>
          </div>
        </Reveal>
      </section>
    </main>
  );
}
