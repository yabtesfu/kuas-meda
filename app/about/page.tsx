import Link from "next/link";
import type { Metadata } from "next";
import {
  Search,
  CalendarClock,
  UserPlus,
  ShieldCheck,
  Building2,
  Users,
  Target,
  MapPin,
  Clock3,
  ArrowRight,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { LogoMark } from "@/components/logo";
import { TiltCard } from "@/components/tilt-card";
import { Reveal } from "@/components/reveal";
import { getServerT } from "@/lib/i18n-server";

export const metadata: Metadata = {
  title: "About",
  description:
    "How Kuas Meda helps players, organizers, and field operators in Addis Ababa manage football fields fairly.",
};

export default async function AboutPage() {
  const { t } = await getServerT();

  const principles = [
    {
      icon: Target,
      number: "01",
      title: t("The mission", "ተልዕኮው"),
      description: t(
        "Make every pitch in the city easy to find, fair to book, and full of players.",
        "በከተማው ውስጥ ያለ እያንዳንዱ ሜዳ ለማግኘት ቀላል፣ ለማስያዝ ፍትሃዊ እና በተጫዋቾች የተሞላ ማድረግ",
      ),
    },
    {
      icon: Users,
      number: "02",
      title: t("For the community", "ለማህበረሰቡ"),
      description: t(
        "Help newcomers find a team and organizers keep their weekly game alive.",
        "አዲስ መጤዎች ቡድን እንዲያገኙ እና አዘጋጆች ሳምንታዊ ጨዋታቸውን እንዲቀጥሉ መርዳት",
      ),
    },
    {
      icon: ShieldCheck,
      number: "03",
      title: t("Built on trust", "በመተማመን ላይ የተገነባ"),
      description: t(
        "Ratings and reliability scores keep games friendly, punctual, and paid.",
        "ደረጃዎች እና የታማኝነት ነጥቦች ጨዋታዎችን ወዳጃዊ፣ በሰዓቱ እና የተከፈለ ያደርጋሉ",
      ),
    },
  ];

  const steps = [
    {
      icon: Search,
      number: "01",
      title: t("Find a field", "ሜዳ ያግኙ"),
      description: t(
        "Browse pitches near you by sub-city, field type, and price per hour.",
        "በአቅራቢያዎ ያሉ ሜዳዎችን በክፍለ ከተማ፣ በሜዳ አይነት እና በሰዓት ዋጋ ይመልከቱ",
      ),
    },
    {
      icon: CalendarClock,
      number: "02",
      title: t("See real availability", "ትክክለኛ ክፍትነትን ይመልከቱ"),
      description: t(
        "Choose a published time slot instead of arriving at a pitch that is already taken.",
        "ቀድሞ ወደተያዘ ሜዳ ከመሄድ ይልቅ የታተመ የሰዓት ክፍተት ይምረጡ",
      ),
    },
    {
      icon: UserPlus,
      number: "03",
      title: t("Join or create a group", "ቡድን ይቀላቀሉ ወይም ይፍጠሩ"),
      description: t(
        "Join an open game as a solo player, or create a session for your own squad.",
        "እንደ ብቸኛ ተጫዋች ክፍት ጨዋታ ይቀላቀሉ፣ ወይም ለራስዎ ቡድን ክፍለ ጊዜ ይፍጠሩ",
      ),
    },
    {
      icon: Building2,
      number: "04",
      title: t("Book and play", "ያስይዙ እና ይጫወቱ"),
      description: t(
        "Operators approve the booking and everyone receives one clear set of match details.",
        "አንቀሳቃሾች ማስያዣውን ያጸድቃሉ እና ሁሉም አንድ ግልጽ የጨዋታ ዝርዝር ያገኛሉ",
      ),
    },
  ];

  return (
    <main className="about-stage">
      <section className="about-hero">
        <div aria-hidden className="about-hero__glow about-hero__glow--left" />
        <div aria-hidden className="about-hero__glow about-hero__glow--right" />
        <div aria-hidden className="about-hero__texture" />
        <div className="container relative max-w-[1180px] py-20 text-center sm:py-24 lg:py-28">
          <div className="animate-fade-up">
            <span className="about-eyebrow">
              <span aria-hidden className="about-eyebrow__dot" />
              {t("About Kuas Meda", "ስለ Kuas Meda")}
            </span>
            <h1 className="about-hero__title text-balance">
              {t(
                "Fair football for a fast-growing city",
                "ለፈጣን እድገት ላለ ከተማ ፍትሃዊ እግር ኳስ",
              )}
            </h1>
            <p className="about-hero__copy">
              {t(
                "Addis Ababa is building pitches faster than anyone can keep track of. Kuas Meda turns manual, first-come-first-shout field management into one clear digital system for slots, teams, and bookings.",
                "አዲስ አበባ ማንም ሊከታተለው ከሚችለው በላይ በፍጥነት ሜዳዎችን እየገነባች ነው። Kuas Meda በእጅ የሚሰራውን የሜዳ አስተዳደር ለሰዓት ክፍተቶች፣ ለቡድኖች እና ለማስያዣዎች ወደ አንድ ግልጽ ዲጂታል ስርዓት ይለውጣል",
              )}
            </p>
            <div className="about-hero__signals" aria-label={t("Platform highlights", "የመድረኩ ዋና ነጥቦች")}>
              <span><MapPin className="h-4 w-4" />{t("Nearby fields", "ቅርብ ሜዳዎች")}</span>
              <span><Clock3 className="h-4 w-4" />{t("Clear slots", "ግልጽ ሰዓቶች")}</span>
              <span><Users className="h-4 w-4" />{t("Open groups", "ክፍት ቡድኖች")}</span>
            </div>
          </div>
        </div>
      </section>

      <section className="container max-w-[1180px] px-4 sm:px-6">
        <Reveal>
          <div className="about-showcase">
            <div aria-hidden className="about-showcase__grid" />
            <div aria-hidden className="about-mesh about-mesh--left" />
            <div aria-hidden className="about-mesh about-mesh--right" />
            <div aria-hidden className="about-showcase__beam" />

            <div className="about-showcase__intro">
              <div>
                <span className="about-kicker">{t("The city matchboard", "የከተማው የጨዋታ ሰሌዳ")}</span>
                <h2 className="mt-3 text-balance text-3xl font-extrabold tracking-[-0.035em] sm:text-4xl lg:text-5xl">
                  {t("One live view for every game.", "ለእያንዳንዱ ጨዋታ አንድ ቀጥታ እይታ።")}
                </h2>
              </div>
              <p>
                {t(
                  "See what is nearby, what is open, and who is ready—without chasing calls or racing to the gate.",
                  "ስልክ ሳያደርጉ ወይም ወደ በሩ ሳይሮጡ ቅርብ ያለውን፣ ክፍት የሆነውን እና ዝግጁ የሆነውን ይመልከቱ።",
                )}
              </p>
            </div>

            <div className="about-console-wrap">
              <TiltCard className="about-console-tilt" max={4.5} rest={-0.45} lift={7} scale={1.012}>
                <div className="about-console">
                  <div className="about-console__header">
                    <div className="flex items-center gap-3">
                      <span className="about-console__logo"><LogoMark className="h-8 w-8" idPrefix="about-console" /></span>
                      <div>
                        <p className="font-extrabold tracking-tight">Kuas Meda</p>
                        <p className="text-xs opacity-60">{t("City matchboard", "የከተማ ጨዋታ ሰሌዳ")}</p>
                      </div>
                    </div>
                    <span className="about-live-pill"><span aria-hidden />{t("Live in Addis", "በአዲስ ቀጥታ")}</span>
                  </div>

                  <div className="about-console__title-row">
                    <div>
                      <span className="about-kicker">{t("Tonight", "ዛሬ ማታ")}</span>
                      <h3>{t("Your route to kick-off", "ወደ ጨዋታ መጀመሪያ መንገድዎ")}</h3>
                    </div>
                    <span className="about-console__count">03</span>
                  </div>

                  <div className="about-console__rows">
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
                    ].map((row, index) => (
                      <div className="about-console__row" key={row.title}>
                        <span className="about-console__row-icon"><row.icon className="h-5 w-5" /></span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold">{row.title}</p>
                          <p className="truncate text-xs opacity-60">{row.meta}</p>
                        </div>
                        <span className="about-console__check"><Check className="h-4 w-4" /></span>
                        <span aria-hidden className="about-console__row-number">0{index + 1}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </TiltCard>
            </div>
          </div>
        </Reveal>
      </section>

      <section className="container max-w-[1120px] py-20 sm:py-24">
        <Reveal className="mx-auto max-w-2xl text-center">
          <span className="about-eyebrow">
            <span aria-hidden className="about-eyebrow__dot" />
            {t("Why Kuas Meda", "ለምን Kuas Meda")}
          </span>
          <h2 className="mt-5 text-balance text-3xl font-extrabold tracking-[-0.035em] sm:text-5xl">
            {t("Built around the people who keep Addis playing.", "አዲስ አበባን በጨዋታ ላይ በሚያቆዩ ሰዎች ዙሪያ የተገነባ።")}
          </h2>
        </Reveal>

        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {principles.map((principle, index) => (
            <Reveal key={principle.title} delay={index * 100} className="flex">
              <TiltCard className="flex flex-1 rounded-[1.75rem]" max={8} rest={[-1.1, 0.7, -0.65][index]} lift={9}>
                <article className="about-principle group">
                  <div className="flex items-start justify-between gap-5">
                    <span className="about-principle__icon"><principle.icon className="h-6 w-6" /></span>
                    <span className="about-principle__number">{principle.number}</span>
                  </div>
                  <h3>{principle.title}</h3>
                  <p>{principle.description}</p>
                  <span aria-hidden className="about-principle__line" />
                </article>
              </TiltCard>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="container max-w-[1180px] px-4 sm:px-6">
        <div className="about-steps-panel">
          <div aria-hidden className="about-steps-panel__texture" />
          <Reveal className="relative max-w-3xl">
            <span className="about-kicker">{t("From search to kick-off", "ከፍለጋ እስከ ጨዋታ")}</span>
            <h2 className="mt-3 text-balance text-3xl font-extrabold tracking-[-0.035em] sm:text-5xl">
              {t("The four steps", "አራቱ ደረጃዎች")}
            </h2>
            <p className="mt-4 max-w-2xl opacity-60">
              {t(
                "Every step stays visible, so players, organizers, and operators always know what happens next.",
                "እያንዳንዱ ደረጃ ግልጽ ስለሆነ ተጫዋቾች፣ አዘጋጆች እና አንቀሳቃሾች ቀጥሎ ምን እንደሚሆን ሁልጊዜ ያውቃሉ።",
              )}
            </p>
          </Reveal>

          <div className="relative mt-10 grid gap-4 md:grid-cols-2">
            {steps.map((step, index) => (
              <Reveal key={step.title} delay={index * 90} className="flex">
                <TiltCard className="flex flex-1 rounded-3xl" max={7} rest={[-0.6, 0.7, 0.5, -0.55][index]} lift={7}>
                  <article className="about-step-card group">
                    <span className="about-step-card__ghost">{step.number}</span>
                    <span className="about-step-card__icon"><step.icon className="h-6 w-6" /></span>
                    <div className="relative">
                      <span className="about-step-card__number">{t("Step", "ደረጃ")} {step.number}</span>
                      <h3>{step.title}</h3>
                      <p>{step.description}</p>
                    </div>
                  </article>
                </TiltCard>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="container max-w-[1120px] py-20 sm:py-24">
        <Reveal>
          <TiltCard className="rounded-[2rem]" max={3.5} rest={-0.25} lift={5} scale={1.008}>
            <div className="about-match-panel">
              <div aria-hidden className="about-match-panel__orb" />
              <div aria-hidden className="about-match-panel__dots" />
              <div className="relative max-w-xl">
                <span className="about-kicker">{t("Transparent matching", "ግልጽ ማዛመድ")}</span>
                <h2 className="mt-3 text-balance text-3xl font-extrabold tracking-[-0.035em] sm:text-4xl">
                  {t("The smart matching idea", "ብልጥ የማዛመድ ሀሳብ")}
                </h2>
                <p className="mt-4 leading-7 opacity-60">
                  {t(
                    "Every open group shows how well it fits you. The score is built from four clear signals, so the recommendation never feels like a black box.",
                    "እያንዳንዱ ክፍት ቡድን ለእርስዎ ምን ያህል እንደሚስማማ ያሳያል። ነጥቡ ከአራት ግልጽ ምልክቶች ስለሚገነባ ምክሩ ምስጢር አይሆንም።",
                  )}
                </p>
              </div>

              <div className="about-match-signals">
                {[
                  { icon: MapPin, label: t("Distance", "ርቀት") },
                  { icon: Target, label: t("Skill match", "የክህሎት ተመሳሳይነት") },
                  { icon: ShieldCheck, label: t("Reliability", "ታማኝነት") },
                  { icon: Clock3, label: t("Time fit", "የሰዓት ተስማሚነት") },
                ].map((signal) => (
                  <div className="about-match-signal group" key={signal.label}>
                    <span className="about-match-signal__icon" aria-hidden>
                      <signal.icon />
                    </span>
                    <p>{signal.label}</p>
                  </div>
                ))}
              </div>
            </div>
          </TiltCard>
        </Reveal>
      </section>

      <section className="container max-w-[1120px] pb-20 sm:pb-24">
        <Reveal>
          <div className="about-cta">
            <div aria-hidden className="about-cta__texture" />
            <div className="relative max-w-2xl">
              <span className="about-kicker">{t("Your next match", "ቀጣይ ጨዋታዎ")}</span>
              <h2 className="mt-3 text-balance text-3xl font-extrabold tracking-[-0.04em] sm:text-5xl">
                {t("Ready to get on the pitch?", "ወደ ሜዳ ለመውጣት ዝግጁ ነዎት?")}
              </h2>
            </div>
            <div className="relative flex flex-wrap gap-3">
              <Button asChild size="lg" className="km-action rounded-full px-6">
                <Link href="/signup">{t("Create an account", "መለያ ይፍጠሩ")}<ArrowRight className="h-4 w-4" /></Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="km-action rounded-full px-6">
                <Link href="/fields">{t("Browse fields", "ሜዳዎችን ይመልከቱ")}</Link>
              </Button>
            </div>
          </div>
        </Reveal>
      </section>
    </main>
  );
}
