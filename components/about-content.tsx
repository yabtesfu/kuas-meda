import Link from "next/link";
import Image from "next/image";
import { Search, CalendarClock, UserPlus, Check, Ticket } from "lucide-react";
import { LogoMark } from "@/components/logo";
import { TiltCard } from "@/components/tilt-card";
import { ScaleField } from "@/components/scale-field";
import { PointerGlow } from "@/components/pointer-glow";
import { Reveal } from "@/components/reveal";
import { DisplayTitle } from "@/components/display-title";
import { WhyKuasMeda } from "@/components/why-kuas-meda";
import { FourSteps } from "@/components/four-steps";
import { SmartMatchingSignals } from "@/components/smart-matching-signals";
import { WaterSurface } from "@/components/water-surface";
import { getServerT } from "@/lib/i18n-server";
import { cn } from "@/lib/utils";

/**
 * The About page body, shared by the public /about route and both consoles.
 * `embedded` keeps the editorial page but swaps the <main> for a <div> (the
 * console shell already owns the page's <main>) and rounds it off as one
 * block on the canvas.
 */
export async function AboutContent({
  embedded = false,
}: {
  embedded?: boolean;
}) {
  const { t } = await getServerT();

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
        <Reveal className="relative mx-auto flex max-w-4xl flex-col items-center text-center">
          <span className="kx-eyebrow about-eyebrow-glow dark:border-white/15 dark:bg-white/10 dark:text-pitch-light">
            {t("About Kuas Meda", "ስለ Kuas Meda")}
          </span>
          <DisplayTitle
            as="h1"
            className="about-hero__title mt-9 text-slate-900 dark:text-white"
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

      {/* 2. City matchboard: template: card overhangs into both dark neighbors */}
      <section className="about-matchboard kx-canvas-light">
        <div className="about-matchboard__inner">
        <div className="about-matchboard__panel">
        <ScaleField />
        <Reveal className="about-matchboard__intro kx-sd-left">
          <span className="kx-eyebrow about-eyebrow-glow">
            {t("The city matchboard", "የከተማው የጨዋታ ሰሌዳ")}
          </span>
          <DisplayTitle
            className="about-matchboard__title mt-6"
            text={t("One live view for", "ለእያንዳንዱ ጨዋታ")}
            accent={t("every game", "አንድ ቀጥታ እይታ")}
            accentClassName="text-pitch dark:text-pitch-light"
          />
          <p className="about-matchboard__lead mt-6">
            {t(
              "See what is nearby, what is open, and who is ready, without chasing calls or racing to the gate.",
              "ስልክ ሳያደርጉ ወይም ወደ በሩ ሳይሮጡ ቅርብ ያለውን፣ ክፍት የሆነውን እና ዝግጁ የሆነውን ይመልከቱ።",
            )}
          </p>
        </Reveal>

        <div className="about-matchboard__card kx-sd-right">
          <TiltCard className="about-console-tilt" max={4.5} rest={-0.45} lift={7} scale={1.012}>
          <div className="about-console">
            <div className="about-console__header">
              <div className="flex items-center gap-3">
                <span className="about-console__logo">
                  <LogoMark className="h-6 w-6" idPrefix="about-console" />
                </span>
                <div>
                  <p className="text-lg font-extrabold tracking-tight">Kuas Meda</p>
                  <p className="text-xs opacity-60">
                    {t("City matchboard", "የከተማ ጨዋታ ሰሌዳ")}
                  </p>
                </div>
              </div>
              <span className="about-live-pill">
                <span aria-hidden />
                {t("Live in Addis", "በአዲስ ቀጥታ")}
              </span>
            </div>

            <div className="about-console__title-row">
              <div>
                <span className="about-kicker">{t("Tonight", "ዛሬ ማታ")}</span>
                <h3>{t("Your route to kick off", "ወደ ጨዋታ መጀመሪያ መንገድዎ")}</h3>
              </div>
              <span className="about-console__count">04</span>
            </div>

            <PointerGlow className="about-console__rows">
              {[
                {
                  icon: Search,
                  // One hue per step, so the four read as a route rather than
                  // four copies of the same row. Pitch green lands on the last
                  // one, the step that is the product's promise.
                  hue: "56, 189, 248",
                  title: t("Find the nearest pitch", "ቅርብ ሜዳውን ያግኙ"),
                  meta: t("Bole · 1.8 km away", "ቦሌ · 1.8 ኪ.ሜ ርቀት"),
                },
                {
                  icon: CalendarClock,
                  hue: "245, 158, 11",
                  title: t("Pick a clear time slot", "ክፍት ሰዓት ይምረጡ"),
                  meta: t("18:30 · 7v7 pitch", "18:30 · 7v7 ሜዳ"),
                },
                {
                  icon: UserPlus,
                  hue: "167, 139, 250",
                  title: t("Join the right group", "ተስማሚውን ቡድን ይቀላቀሉ"),
                  meta: t("2 places still open", "2 ቦታዎች ክፍት ናቸው"),
                },
                {
                  icon: Ticket,
                  hue: "34, 197, 94",
                  title: t("Book and play", "ያስይዙ እና ይጫወቱ"),
                  meta: t("Booking confirmed", "ማስያዣ ተረጋግጧል"),
                },
              ].map((row, index) => (
                <div
                  className="about-console__row"
                  data-glow
                  key={row.title}
                  style={{ "--row-hue": row.hue } as React.CSSProperties}
                >
                  <span className="about-console__row-icon">
                    <row.icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="about-console__row-title">{row.title}</p>
                    <p className="about-console__row-meta">{row.meta}</p>
                  </div>
                  <span aria-hidden className="about-console__row-number">
                    0{index + 1}
                  </span>
                  <span className="about-console__check">
                    <Check className="h-4 w-4" />
                  </span>
                </div>
              ))}
            </PointerGlow>
          </div>
          </TiltCard>
        </div>
        </div>
        </div>
      </section>

      {/* 3. Why Kuas Meda: DARK: ported animated section */}
      <WhyKuasMeda />

      {/* 4. The 4 Steps: DARK: cycling line draw icons */}
      <FourSteps />

      {/* 5. Smart matching: white in light theme, dark in dark theme */}
      <section className="kx-section bg-white dark:bg-navy">
        <div className="container">
          <Reveal className="kx-sd-stagger flex flex-col items-center text-center">
            <div className="kx-sd-pop flex flex-wrap items-center justify-center gap-2">
              <DisplayTitle
                className="max-w-[16ch] text-slate-900 dark:text-white"
                text={t("The Smart", "ብልጥ የማዛመድ")}
                accent={t("Matching Idea", "ሀሳብ")}
                accentClassName="text-pitch dark:text-pitch-light"
              />
              <span aria-hidden className="inline-block align-middle">
                <svg
                  width={32}
                  height={32}
                  viewBox="0 0 48 48"
                  fill="none"
                  stroke="#4ade80"
                  strokeWidth={3}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M24 14 a10 10 0 0 1 6 18 c-1.5 1.2 -2 2.5 -2 4 h-8 c0 -1.5 -.5 -2.8 -2 -4 a10 10 0 0 1 6 -18 z" />
                  <line x1={20} y1={41} x2={28} y2={41} />
                  <line x1={24} y1={2} x2={24} y2={8} className="km-bulb-ray" />
                  <line x1={10} y1={7} x2={14} y2={11} className="km-bulb-ray" style={{ animationDelay: "0.2s" }} />
                  <line x1={38} y1={7} x2={34} y2={11} className="km-bulb-ray" style={{ animationDelay: "0.4s" }} />
                  <line x1={2} y1={22} x2={8} y2={22} className="km-bulb-ray" style={{ animationDelay: "0.6s" }} />
                  <line x1={46} y1={22} x2={40} y2={22} className="km-bulb-ray" style={{ animationDelay: "0.8s" }} />
                </svg>
              </span>
            </div>
            <div className="kx-sd-rise mt-5 text-[0.68rem] font-semibold uppercase tracking-[0.3em] text-pitch dark:text-pitch-light">
              {t("Transparent matching", "ግልጽ ማዛመድ")}
            </div>
          </Reveal>

          <SmartMatchingSignals />
        </div>
      </section>

      {/* 6. Closing CTA: dark card with the pitch artwork overhanging the top */}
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
            <p className="about-final__sub about-final__in">
              {t(
                "We are building a smarter way for players to find fields, join groups, reserve time slots, and turn everyday football into a better organized community experience.",
                "ተጫዋቾች ሜዳዎችን እንዲያገኙ፣ ቡድኖችን እንዲቀላቀሉ፣ የሰዓት ክፍተቶችን እንዲይዙ እና የዕለት ተዕለት እግር ኳስን ወደ በተሻለ የተደራጀ የማህበረሰብ ተሞክሮ እንዲቀይሩ ብልጥ መንገድ እየገነባን ነው",
              )}
            </p>
            <Link href="/fields" className="km-btn km-btn-split about-final__cta about-final__in">
              {t("Explore fields", "ሜዳዎችን ይመልከቱ")}
              <span className="km-chip" aria-hidden>→</span>
            </Link>
          </div>
        </Reveal>
      </section>
    </Root>
  );
}

