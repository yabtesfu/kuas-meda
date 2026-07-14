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
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { TiltCard } from "@/components/tilt-card";
import { Reveal } from "@/components/reveal";
import { getServerT } from "@/lib/i18n-server";

export const metadata: Metadata = {
  title: "How it works",
  description:
    "How Kuas Meda helps players, organizers, and field operators in Addis Ababa manage football fields fairly.",
};

export default async function AboutPage() {
  const { t } = await getServerT();

  return (
    <div className="pb-20">
      <section className="relative overflow-hidden bg-pitch-gradient text-foreground">
        <div aria-hidden className="glow-blob -left-20 top-0 h-72 w-72 bg-pitch-light" />
        <div aria-hidden className="glow-blob -bottom-40 right-0 h-96 w-96 bg-pitch" />
        <div aria-hidden className="grain pointer-events-none absolute inset-0" />
        <div className="container relative max-w-3xl animate-fade-up py-20 text-center sm:py-24">
          <Badge variant="success" className="mb-4">
            {t("About Kuas Meda", "ስለ Kuas Meda")}
          </Badge>
          <h1 className="text-balance text-4xl font-extrabold tracking-tight sm:text-5xl">
            {t(
              "Fair football for a fast-growing city",
              "ለፈጣን እድገት ላለ ከተማ ፍትሃዊ እግር ኳስ",
            )}
          </h1>
          <p className="mt-5 text-lg text-muted-foreground dark:text-white/75">
            {t(
              "Addis Ababa is building pitches faster than anyone can keep track of. Kuas Meda turns manual, first-come-first-shout field management into a simple digital system for slots, teams, and bookings.",
              "አዲስ አበባ ማንም ሊከታተለው ከሚችለው በላይ በፍጥነት ሜዳዎችን እየገነባች ነው። Kuas Meda በእጅ የሚሰራውን፣ 'ቀድሞ የመጣ ቀድሞ ይጫወት' የሜዳ አስተዳደር ወደ ቀላል ዲጂታል ስርዓት ለሰዓት ክፍተቶች፣ ለቡድኖች እና ለማስያዣዎች ይለውጣል",
            )}
          </p>
        </div>
      </section>

      <section className="container max-w-4xl py-16">
        <div className="grid gap-6 sm:grid-cols-3">
          {[
            {
              icon: Target,
              t: t("The mission", "ተልዕኮው"),
              d: t(
                "Make every pitch in the city easy to find, fair to book, and full of players.",
                "በከተማው ውስጥ ያለ እያንዳንዱ ሜዳ ለማግኘት ቀላል፣ ለማስያዝ ፍትሃዊ እና በተጫዋቾች የተሞላ ማድረግ",
              ),
            },
            {
              icon: Users,
              t: t("For the community", "ለማህበረሰቡ"),
              d: t(
                "Help newcomers find a team and organizers keep their weekly game alive.",
                "አዲስ መጤዎች ቡድን እንዲያገኙ እና አዘጋጆች ሳምንታዊ ጨዋታቸውን እንዲቀጥሉ መርዳት",
              ),
            },
            {
              icon: ShieldCheck,
              t: t("Built on trust", "በመተማመን ላይ የተገነባ"),
              d: t(
                "Ratings and reliability scores keep games friendly, punctual, and paid.",
                "ደረጃዎች እና የታማኝነት ነጥቦች ጨዋታዎችን ወዳጃዊ፣ በሰዓቱ እና የተከፈለ ያደርጋሉ",
              ),
            },
          ].map((c, index) => (
            <Reveal key={c.t} delay={index * 110} className="flex">
              <TiltCard
                className="flex flex-1 rounded-2xl"
                max={9}
                rest={[-1.4, 0.8, -0.8][index] ?? 0}
                lift={9}
              >
                <Card className="group flex flex-1 flex-col overflow-hidden p-5">
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-pitch-100 text-pitch-dark transition-all duration-300 group-hover:rotate-[-5deg] group-hover:scale-110 group-active:rotate-[-5deg] group-active:scale-110 dark:bg-pitch/15 dark:text-pitch-light">
                    <c.icon className="h-6 w-6" />
                  </span>
                  <h3 className="mt-4 font-bold">{c.t}</h3>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">{c.d}</p>
                </Card>
              </TiltCard>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="container max-w-4xl">
        <Reveal>
          <Badge className="mb-3">{t("Simple by design", "በንድፍ ቀላል")}</Badge>
          <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            {t("The four steps", "አራቱ ደረጃዎች")}
          </h2>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            {t(
              "From discovering a pitch to kick-off, every step stays visible and easy to understand.",
              "ሜዳ ከማግኘት እስከ ጨዋታው መጀመሪያ ድረስ እያንዳንዱ ደረጃ ግልጽ እና ለመረዳት ቀላል ነው።",
            )}
          </p>
        </Reveal>
        <div className="mt-8 grid gap-5 sm:grid-cols-2">
          {[
            {
              icon: Search,
              t: t("1. Find a field", "1. ሜዳ ያግኙ"),
              d: t(
                "Browse pitches near you filtered by sub-city, field type (5v5, 7v7, 11v11), and price per hour.",
                "በአቅራቢያዎ ያሉ ሜዳዎችን በክፍለ ከተማ፣ በሜዳ አይነት (5v5, 7v7, 11v11) እና በሰዓት ዋጋ ተጣርተው ይመልከቱ",
              ),
            },
            {
              icon: CalendarClock,
              t: t("2. See real availability", "2. ትክክለኛ ክፍትነትን ይመልከቱ"),
              d: t(
                "Each field publishes time slots. No more showing up to a field that's already booked.",
                "እያንዳንዱ ሜዳ የሰዓት ክፍተቶችን ያሳያል። ቀድሞ ወደተያዘ ሜዳ መሄድ ቀረ",
              ),
            },
            {
              icon: UserPlus,
              t: t("3. Join or create a group", "3. ቡድን ይቀላቀሉ ወይም ይፍጠሩ"),
              d: t(
                "Solo? Just join an open group as a player, teams are balanced at game time. Have a squad? Create a session and invite applicants.",
                "ብቻዎን ነዎት? እንደ ተጫዋች ክፍት ቡድን ይቀላቀሉ፣ ቡድኖች በጨዋታ ሰዓት ይመጣጠናሉ። ቡድን አለዎት? ክፍለ ጊዜ ይፍጠሩ እና አመልካቾችን ይጋብዙ",
              ),
            },
            {
              icon: Building2,
              t: t("4. Book & play", "4. ያስይዙ እና ይጫወቱ"),
              d: t(
                "Organizers book the slot, operators approve it, and everyone gets clear match details.",
                "አዘጋጆች ክፍተቱን ያስይዛሉ፣ አንቀሳቃሾች ያጸድቁታል፣ እና ሁሉም ግልጽ የጨዋታ ዝርዝሮችን ያገኛል",
              ),
            },
          ].map((s, index) => (
            <Reveal key={s.t} delay={index * 90} className="flex">
              <TiltCard
                className="flex flex-1 rounded-2xl"
                max={8}
                rest={[-1, 1, 0.8, -0.8][index] ?? 0}
                lift={7}
              >
                <Card className="group relative flex flex-1 gap-4 overflow-hidden p-5 sm:p-6">
                  <span aria-hidden className="absolute -right-2 -top-5 text-7xl font-black text-pitch/[0.06]">
                    {index + 1}
                  </span>
                  <span className="relative grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-pitch-100 text-pitch-dark transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3 group-active:scale-110 group-active:rotate-3 dark:bg-pitch/15 dark:text-pitch-light">
                    <s.icon className="h-6 w-6" />
                  </span>
                  <div className="relative">
                    <h3 className="font-bold">{s.t}</h3>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">{s.d}</p>
                  </div>
                </Card>
              </TiltCard>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="container max-w-4xl py-16">
        <Reveal>
        <TiltCard className="rounded-2xl" max={4} lift={5} rest={-0.4}>
        <Card className="relative overflow-hidden bg-gradient-to-br from-pitch-50 via-card to-emerald-50 p-8 text-foreground dark:from-navy dark:via-navy dark:to-navy-800 dark:text-white sm:p-12">
          <div aria-hidden className="glow-blob -right-20 -top-24 h-72 w-72 bg-pitch" />
          <div className="relative">
          <h2 className="text-2xl font-extrabold tracking-tight">
            {t("The smart matching idea", "ብልጥ የማዛመድ ሀሳብ")}
          </h2>
          <p className="mt-3 max-w-2xl text-muted-foreground dark:text-white/70">
            {t("Every open group shows a ", "እያንዳንዱ ክፍት ቡድን ")}
            <strong>{t("match score", "የማዛመድ ነጥብ")}</strong>
            {t(
              ": how well it fits you. In this demo it's a transparent placeholder built from four simple signals, and it's structured so it can become real matchmaking later.",
              " ያሳያል: ለእርስዎ ምን ያህል እንደሚስማማ። በዚህ ማሳያ ውስጥ ከአራት ቀላል ምልክቶች የተገነባ ግልጽ ቦታ ያዥ ነው፣ እና በኋላ እውነተኛ ማዛመድ ሊሆን እንዲችል የተዋቀረ ነው",
            )}
          </p>
          <div className="mt-6 grid gap-3 sm:grid-cols-4">
            {[
              t("Distance", "ርቀት"),
              t("Skill match", "የክህሎት ተመሳሳይነት"),
              t("Reliability", "ታማኝነት"),
              t("Time fit", "የሰዓት ተስማሚነት"),
            ].map((s) => (
              <div
                key={s}
                className="rounded-lg border border-border bg-card/70 px-3 py-3 text-center text-sm font-medium transition-all duration-300 hover:-translate-y-1 hover:border-pitch/40 hover:bg-pitch/10 hover:text-pitch-dark active:-translate-y-1 active:border-pitch/40 active:bg-pitch/10 active:text-pitch-dark dark:border-white/10 dark:bg-white/5 dark:hover:border-pitch-light/40 dark:hover:bg-pitch/15 dark:hover:text-pitch-light dark:active:border-pitch-light/40 dark:active:bg-pitch/15 dark:active:text-pitch-light"
              >
                {s}
              </div>
            ))}
          </div>
          </div>
        </Card>
        </TiltCard>
        </Reveal>
      </section>

      <section className="container max-w-4xl text-center">
        <Reveal>
          <h2 className="text-2xl font-extrabold tracking-tight">
            {t("Ready to get on the pitch?", "ወደ ሜዳ ለመውጣት ዝግጁ ነዎት?")}
          </h2>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button asChild size="lg" className="km-action">
              <Link href="/signup">{t("Create an account", "መለያ ይፍጠሩ")}</Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="km-action">
              <Link href="/fields">{t("Browse fields", "ሜዳዎችን ይመልከቱ")}</Link>
            </Button>
          </div>
        </Reveal>
      </section>
    </div>
  );
}
