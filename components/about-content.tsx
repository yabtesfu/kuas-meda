import Link from "next/link";
import Image from "next/image";
import {
  Search,
  CalendarClock,
  UserPlus,
  ArrowRight,
  Check,
  Ticket,
  Clock3,
  Compass,
  Flag,
  Lightbulb,
  ListChecks,
  MapPin,
  ShieldCheck,
  Sparkles,
  Target,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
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

type Translate = (en: string, am: string) => string;

/**
 * The About page body, shared by the public /about route and both consoles.
 * `embedded` keeps the editorial page but swaps the <main> for a <div> (the
 * operator shell already owns the page's <main>) and rounds it off as one
 * block on the canvas. `inConsole` is the player console's reading: the shell
 * owns the <main> and the headline, so the same sentences become .pk-card
 * blocks instead of dark hero bands.
 */
export async function AboutContent({
  embedded = false,
  inConsole = false,
}: {
  embedded?: boolean;
  inConsole?: boolean;
}) {
  const { t } = await getServerT();

  if (inConsole) return <ConsoleAbout t={t} />;

  const Root = embedded ? "div" : "main";

  return (
    <Root
      className={cn(
        "about-shopify-type",
        embedded && "overflow-hidden rounded-3xl border border-border",
      )}
    >
      {/* 1. Hero: template: dark canvas, grid, glow, rings, room for overhang */}
      <section className="about-hero kx-canvas-dark">
        <div aria-hidden className="about-hero__grid" />
        <div aria-hidden className="about-hero__glow" />
        <div aria-hidden className="about-hero__ring" />
        <div aria-hidden className="about-hero__ring about-hero__ring--dashed" />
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
            <Button asChild size="lg" className="kx-btn-glow kx-btn-wise">
              <Link href="/signup">
                {t("Get started", "ይጀምሩ")}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="kx-btn-wise border-slate-300 bg-transparent text-slate-900 hover:bg-slate-900/5 hover:text-slate-900 active:bg-slate-900/5 dark:border-white/25 dark:text-white dark:hover:bg-white/10 dark:hover:text-white dark:active:bg-white/10"
            >
              <Link href="/fields">{t("Explore fields", "ሜዳዎችን ይመልከቱ")}</Link>
            </Button>
          </div>
        </Reveal>
      </section>

      {/* 2. City matchboard: template: card overhangs into both dark neighbors */}
      <section className="about-matchboard kx-canvas-light">
        <div className="about-matchboard__inner">
        <div className="about-matchboard__panel">
        <ScaleField />
        <Reveal className="about-matchboard__intro">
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

        <div className="about-matchboard__card">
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
                  title: t("Find the nearest pitch", "ቅርብ ሜዳውን ያግኙ"),
                  meta: t("Bole · 1.8 km away", "ቦሌ · 1.8 ኪ.ሜ ርቀት"),
                },
                {
                  icon: CalendarClock,
                  title: t("Pick a clear time slot", "ክፍት ሰዓት ይምረጡ"),
                  meta: t("18:30 · 7v7 pitch", "18:30 · 7v7 ሜዳ"),
                },
                {
                  icon: UserPlus,
                  title: t("Join the right group", "ተስማሚውን ቡድን ይቀላቀሉ"),
                  meta: t("2 places still open", "2 ቦታዎች ክፍት ናቸው"),
                },
                {
                  icon: Ticket,
                  title: t("Book and play", "ያስይዙ እና ይጫወቱ"),
                  meta: t("Booking confirmed", "ማስያዣ ተረጋግጧል"),
                },
              ].map((row, index) => (
                <div className="about-console__row" data-glow key={row.title}>
                  <span className="about-console__row-icon">
                    <row.icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-base font-semibold">{row.title}</p>
                    <p className="truncate text-xs opacity-60">{row.meta}</p>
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
          <Reveal className="flex flex-col items-center text-center">
            <div className="flex flex-wrap items-center justify-center gap-2">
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
            <div className="mt-5 text-[0.68rem] font-semibold uppercase tracking-[0.3em] text-pitch dark:text-pitch-light">
              {t("Transparent matching", "ግልጽ ማዛመድ")}
            </div>
          </Reveal>

          <SmartMatchingSignals />
        </div>
      </section>

      {/* 6. Closing CTA: dark card with the pitch artwork overhanging the top */}
      <section id="about-final" className="about-final">
        <Reveal className="about-final__card">
          <Image
            src="/landing-page-assets/about-icon.png"
            alt=""
            aria-hidden
            width={1536}
            height={1024}
            priority={false}
            className="about-final__art"
          />
          <div aria-hidden className="about-final__glow" />
          <div className="about-final__inner">
            <DisplayTitle
              className="about-final__title"
              text={t("Built for better", "ለተሻለ የተደራጁ")}
              accent={t("organized matches", "ጨዋታዎች የተሰራ")}
            />
            <p className="about-final__sub">
              {t(
                "We are building a smarter way for players to find fields, join groups, reserve time slots, and turn everyday football into a better organized community experience.",
                "ተጫዋቾች ሜዳዎችን እንዲያገኙ፣ ቡድኖችን እንዲቀላቀሉ፣ የሰዓት ክፍተቶችን እንዲይዙ እና የዕለት ተዕለት እግር ኳስን ወደ በተሻለ የተደራጀ የማህበረሰብ ተሞክሮ እንዲቀይሩ ብልጥ መንገድ እየገነባን ነው",
              )}
            </p>
            <Link href="/fields" className="about-final__btn kx-btn-wise">
              {t("Explore fields", "ሜዳዎችን ይመልከቱ")}
            </Link>
          </div>
        </Reveal>
      </section>
    </Root>
  );
}

/**
 * The console reading of the same page. Nothing wraps the sections: the shell's
 * main is already the column, so each card gets the same gap and scroll rise as
 * every other console page.
 */
function ConsoleAbout({ t }: { t: Translate }) {
  const route: { icon: LucideIcon; title: string; meta: string }[] = [
    {
      icon: Search,
      title: t("Find the nearest pitch", "ቅርብ ሜዳውን ያግኙ"),
      meta: t("Bole · 1.8 km away", "ቦሌ · 1.8 ኪ.ሜ ርቀት"),
    },
    {
      icon: CalendarClock,
      title: t("Pick a clear time slot", "ክፍት ሰዓት ይምረጡ"),
      meta: t("18:30 · 7v7 pitch", "18:30 · 7v7 ሜዳ"),
    },
    {
      icon: UserPlus,
      title: t("Join the right group", "ተስማሚውን ቡድን ይቀላቀሉ"),
      meta: t("2 places still open", "2 ቦታዎች ክፍት ናቸው"),
    },
    {
      icon: Ticket,
      title: t("Book and play", "ያስይዙ እና ይጫወቱ"),
      meta: t("Booking confirmed", "ማስያዣ ተረጋግጧል"),
    },
  ];

  const pillars: { icon: LucideIcon; title: string; desc: string }[] = [
    {
      icon: Target,
      title: t("The mission.", "ተልዕኮው።"),
      desc: t(
        "Make every pitch in the city easy to find and fair to book. We turn scattered fields and word of mouth bookings into one clear map, so no slot sits empty and no player is left standing at the gate.",
        "በከተማው ውስጥ ያለ እያንዳንዱ ሜዳ ለማግኘት ቀላል እና ለማስያዝ ፍትሃዊ ማድረግ። የተበታተኑ ሜዳዎችን እና በአፍ የሚተላለፉ ማስያዣዎችን ወደ አንድ ግልጽ ካርታ እንለውጣለን፣ ስለዚህ ምንም ክፍት ሰዓት ባዶ አይቀርም ተጫዋችም በበሩ ላይ አይቀርም።",
      ),
    },
    {
      icon: Users,
      title: t("For the community.", "ለማህበረሰቡ።"),
      desc: t(
        "Help newcomers find a team from their very first week, and give organizers the tools to keep their weekly game alive. Kuas Meda is built for regulars and first timers alike, so the football never stops rolling.",
        "አዲስ መጤዎች ከመጀመሪያ ሳምንታቸው ጀምሮ ቡድን እንዲያገኙ መርዳት፣ እና አዘጋጆች ሳምንታዊ ጨዋታቸውን እንዲቀጥሉ መሳሪያ መስጠት። Kuas Meda ለቋሚ ተጫዋቾችም ሆነ ለአዲስ መጤዎች የተገነባ ነው፣ ስለዚህ እግር ኳሱ ፈጽሞ አያቆምም።",
      ),
    },
    {
      icon: ShieldCheck,
      title: t("Built on trust.", "በመተማመን ላይ የተገነባ።"),
      desc: t(
        "Ratings and reliability scores keep every game friendly, punctual, and paid. When players and operators can see who shows up and settles up, trust becomes the default and the whole city plays better together.",
        "ደረጃዎች እና የታማኝነት ነጥቦች እያንዳንዱን ጨዋታ ወዳጃዊ፣ በሰዓቱ እና የተከፈለ ያደርጋሉ። ተጫዋቾች እና አንቀሳቃሾች ማን እንደሚመጣ እና እንደሚከፍል ማየት ሲችሉ፣ መተማመን የተለመደ ይሆናል መላው ከተማም በተሻለ አብሮ ይጫወታል።",
      ),
    },
  ];

  const steps: { n: string; icon: LucideIcon; title: string; desc: string }[] = [
    {
      n: "01",
      icon: Search,
      title: t("Find a field", "ሜዳ ያግኙ"),
      desc: t(
        "Browse pitches near you by sub city, field type, and price per hour.",
        "በአቅራቢያዎ ያሉ ሜዳዎችን በክፍለ ከተማ፣ በሜዳ አይነት እና በሰዓት ዋጋ ይመልከቱ።",
      ),
    },
    {
      n: "02",
      icon: CalendarClock,
      title: t("See real availability", "ትክክለኛ ክፍትነትን ይመልከቱ"),
      desc: t(
        "Choose a published time slot instead of arriving at a pitch that is already taken.",
        "ቀድሞ ወደተያዘ ሜዳ ከመሄድ ይልቅ የታተመ የሰዓት ክፍተት ይምረጡ።",
      ),
    },
    {
      n: "03",
      icon: UserPlus,
      title: t("Join or create a group", "ቡድን ይቀላቀሉ ወይም ይፍጠሩ"),
      desc: t(
        "Join an open game as a solo player, or create a session for your own squad.",
        "እንደ ብቸኛ ተጫዋች ክፍት ጨዋታ ይቀላቀሉ፣ ወይም ለራስዎ ቡድን ክፍለ ጊዜ ይፍጠሩ።",
      ),
    },
    {
      n: "04",
      icon: Ticket,
      title: t("Book and play", "ያስይዙ እና ይጫወቱ"),
      desc: t(
        "Operators approve the booking and everyone receives one clear set of match details.",
        "አንቀሳቃሾች ማስያዣውን ያጸድቃሉ እና ሁሉም አንድ ግልጽ የጨዋታ ዝርዝር ያገኛሉ።",
      ),
    },
  ];

  const signals: { icon: LucideIcon; label: string; desc: string }[] = [
    {
      icon: MapPin,
      label: t("Distance", "ርቀት"),
      desc: t(
        "Finds groups and fields closest to the player's current or selected location.",
        "ለተጫዋቹ የአሁኑ ወይም የተመረጠ ቦታ ቅርብ የሆኑ ቡድኖችን እና ሜዳዎችን ያገኛል።",
      ),
    },
    {
      icon: Target,
      label: t("Skill match", "የክህሎት ተመሳሳይነት"),
      desc: t(
        "Recommends groups that fit the player's experience level and playing style.",
        "ከተጫዋቹ የልምድ ደረጃ እና የአጨዋወት ስልት ጋር የሚስማሙ ቡድኖችን ይመክራል።",
      ),
    },
    {
      icon: ShieldCheck,
      label: t("Reliability", "ታማኝነት"),
      desc: t(
        "Prioritizes players with good attendance, payment history, and behavior.",
        "ጥሩ የመገኘት፣ የክፍያ ታሪክ እና ባህሪ ያላቸውን ተጫዋቾች ቅድሚያ ይሰጣል።",
      ),
    },
    {
      icon: Clock3,
      label: t("Time fit", "የሰዓት ተስማሚነት"),
      desc: t(
        "Matches players with games that fit their preferred date and playing time.",
        "ተጫዋቾችን ከሚመርጡት ቀን እና የመጫወቻ ሰዓት ጋር ከሚስማሙ ጨዋታዎች ጋር ያዛምዳል።",
      ),
    },
  ];

  return (
    <>
      <section className="pk-tile--pitch relative overflow-hidden rounded-[1.25rem] p-6 text-white sm:p-8">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full border border-white/15"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -right-8 -top-8 h-40 w-40 rounded-full border border-dashed border-white/25"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-32 left-1/3 h-64 w-64 rounded-full bg-white/10 blur-2xl"
        />
        <div className="relative max-w-3xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[0.66rem] font-bold uppercase tracking-[0.14em]">
            <Sparkles className="h-3 w-3" />
            {t("About Kuas Meda", "ስለ Kuas Meda")}
          </span>
          <p className="mt-4 text-[clamp(1.45rem,2.6vw,2.05rem)] font-bold leading-[1.15] tracking-tight">
            {t("Fair football for a", "ለፈጣን እድገት ላለ ከተማ")}{" "}
            <span className="text-white/75">{t("fast growing city", "ፍትሃዊ እግር ኳስ")}</span>
          </p>
          <p className="mt-4 max-w-2xl text-[0.95rem] leading-relaxed text-white/85">
            {t(
              "Addis Ababa is building pitches faster than anyone can keep track of. Kuas Meda turns manual, first come, first shout field management into one clear digital system for slots, teams, and bookings.",
              "አዲስ አበባ ማንም ሊከታተለው ከሚችለው በላይ በፍጥነት ሜዳዎችን እየገነባች ነው። Kuas Meda በእጅ የሚሰራውን የሜዳ አስተዳደር ለሰዓት ክፍተቶች፣ ለቡድኖች እና ለማስያዣዎች ወደ አንድ ግልጽ ዲጂታል ስርዓት ይለውጣል",
            )}
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link href="/fields" className="pk-btn bg-white text-[var(--kx-pitch-dark)]">
              {t("Explore fields", "ሜዳዎችን ይመልከቱ")}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/groups"
              className="pk-btn border-white/40 text-white hover:bg-white/10"
            >
              {t("Join a group", "ቡድን ይቀላቀሉ")}
            </Link>
          </div>
        </div>
      </section>

      <section className="pk-card">
        <div className="pk-card__head pk-card__head--between">
          <div>
            <span className="pk-card__icon">
              <Compass className="h-4 w-4" />
            </span>
            <div>
              <h2 className="pk-card__title">{t("The city matchboard", "የከተማው የጨዋታ ሰሌዳ")}</h2>
              <p className="pk-card__desc">
                {t("One live view for", "ለእያንዳንዱ ጨዋታ")} {t("every game", "አንድ ቀጥታ እይታ")}
              </p>
            </div>
          </div>
          <span className="pk-badge pk-badge--success gap-1.5">
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current" />
            {t("Live in Addis", "በአዲስ ቀጥታ")}
          </span>
        </div>
        <p className="text-[0.9rem] leading-relaxed text-[var(--pk-muted)]">
          {t(
            "See what is nearby, what is open, and who is ready, without chasing calls or racing to the gate.",
            "ስልክ ሳያደርጉ ወይም ወደ በሩ ሳይሮጡ ቅርብ ያለውን፣ ክፍት የሆነውን እና ዝግጁ የሆነውን ይመልከቱ።",
          )}
        </p>
        <div className="mt-5 flex items-end justify-between gap-3">
          <div>
            <p className="pk-card__meta">{t("Tonight", "ዛሬ ማታ")}</p>
            <p className="mt-0.5 text-[0.95rem] font-bold text-[var(--pk-ink-2)]">
              {t("Your route to kick off", "ወደ ጨዋታ መጀመሪያ መንገድዎ")}
            </p>
          </div>
          <span className="font-heavy text-2xl font-black leading-none text-[var(--pk-green)]">
            04
          </span>
        </div>
        <div className="mt-3 grid gap-2">
          {route.map((row, index) => (
            <div
              key={row.title}
              className="flex items-center gap-3 rounded-[0.9rem] bg-[var(--pk-input)] px-3.5 py-3"
            >
              <span className="pk-card__icon">
                <row.icon className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[0.88rem] font-semibold text-[var(--pk-ink-2)]">
                  {row.title}
                </p>
                <p className="truncate text-[0.75rem] text-[var(--pk-faint)]">{row.meta}</p>
              </div>
              <span aria-hidden className="pk-card__meta">
                0{index + 1}
              </span>
              <span className="pk-card__icon !h-6 !w-6">
                <Check className="h-3.5 w-3.5" />
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="pk-card">
        <div className="pk-card__head">
          <span className="pk-card__icon">
            <Flag className="h-4 w-4" />
          </span>
          <div>
            <h2 className="pk-card__title">
              {t("Why", "ለምን")} {t("Kuas Meda", "ኳስ ሜዳ")}
            </h2>
            <p className="pk-card__desc">
              {t(
                "Built around the people who keep Addis playing.",
                "አዲስ አበባን በጨዋታ ላይ በሚያቆዩ ሰዎች ዙሪያ የተገነባ።",
              )}
            </p>
          </div>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          {pillars.map((pillar) => (
            <div key={pillar.title} className="rounded-[0.9rem] bg-[var(--pk-input)] p-4">
              <span className="pk-card__icon pk-card__icon--lg">
                <pillar.icon className="h-5 w-5" />
              </span>
              <p className="mt-3 text-[0.92rem] font-bold text-[var(--pk-ink-2)]">{pillar.title}</p>
              <p className="mt-1.5 text-[0.82rem] leading-relaxed text-[var(--pk-muted)]">
                {pillar.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="pk-card">
        <div className="pk-card__head">
          <span className="pk-card__icon">
            <ListChecks className="h-4 w-4" />
          </span>
          <div>
            <h2 className="pk-card__title">
              {t("The", "አራቱ")} {t("4 Steps", "ደረጃዎች")}
            </h2>
            <p className="pk-card__desc">
              {t("How a match comes together", "አንድ ጨዋታ እንዴት እንደሚሰበሰብ")}
            </p>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {steps.map((step) => (
            <div key={step.n} className="rounded-[0.9rem] bg-[var(--pk-input)] p-4">
              <div className="flex items-center justify-between gap-3">
                <span className="font-heavy text-[1.75rem] font-black leading-none text-[var(--pk-green)]">
                  {step.n}
                </span>
                <span className="pk-card__icon">
                  <step.icon className="h-4 w-4" />
                </span>
              </div>
              <p className="pk-card__meta mt-4">
                {t("Step", "ደረጃ")} {step.n}
              </p>
              <p className="mt-1 text-[0.92rem] font-bold text-[var(--pk-ink-2)]">{step.title}</p>
              <p className="mt-1.5 text-[0.82rem] leading-relaxed text-[var(--pk-muted)]">
                {step.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="pk-card">
        <div className="pk-card__head">
          <span className="pk-card__icon">
            <Lightbulb className="h-4 w-4" />
          </span>
          <div>
            <h2 className="pk-card__title">
              {t("The Smart", "ብልጥ የማዛመድ")} {t("Matching Idea", "ሀሳብ")}
            </h2>
            <p className="pk-card__desc">{t("Transparent matching", "ግልጽ ማዛመድ")}</p>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {signals.map((signal) => (
            <div
              key={signal.label}
              className="flex gap-3 rounded-[0.9rem] bg-[var(--pk-input)] p-4"
            >
              <span className="pk-card__icon pk-card__icon--lg">
                <signal.icon className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-[0.92rem] font-bold text-[var(--pk-ink-2)]">{signal.label}</p>
                <p className="mt-1 text-[0.82rem] leading-relaxed text-[var(--pk-muted)]">
                  {signal.desc}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="pk-card">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 flex-1 basis-[22rem]">
            <div className="pk-card__head">
              <span className="pk-card__icon">
                <Sparkles className="h-4 w-4" />
              </span>
              <h2 className="pk-card__title">
                {t("Built for better", "ለተሻለ የተደራጁ")} {t("organized matches", "ጨዋታዎች የተሰራ")}
              </h2>
            </div>
            <p className="text-[0.9rem] leading-relaxed text-[var(--pk-muted)]">
              {t(
                "We are building a smarter way for players to find fields, join groups, reserve time slots, and turn everyday football into a better organized community experience.",
                "ተጫዋቾች ሜዳዎችን እንዲያገኙ፣ ቡድኖችን እንዲቀላቀሉ፣ የሰዓት ክፍተቶችን እንዲይዙ እና የዕለት ተዕለት እግር ኳስን ወደ በተሻለ የተደራጀ የማህበረሰብ ተሞክሮ እንዲቀይሩ ብልጥ መንገድ እየገነባን ነው",
              )}
            </p>
          </div>
          <Link href="/fields" className="pk-btn pk-btn--primary">
            {t("Explore fields", "ሜዳዎችን ይመልከቱ")}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </>
  );
}
