import Link from "next/link";
import {
  ArrowRight,
  MapPin,
  Users,
  CalendarClock,
  ShieldCheck,
  Trophy,
  Search,
  UserPlus,
  Building2,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { FieldCard } from "@/components/field-card";
import { TiltCard } from "@/components/tilt-card";
import { Reveal } from "@/components/reveal";
import { getFields, getAdminStats } from "@/lib/mock-data";
import { getServerT } from "@/lib/i18n-server";

export default async function HomePage() {
  const { t } = await getServerT();
  const featuredFields = getFields().slice(0, 3);
  const stats = getAdminStats();

  return (
    <>
      {/* Hero ---------------------------------------------------------- */}
      <section className="relative overflow-hidden bg-pitch-gradient text-white">
        <div aria-hidden className="glow-blob -left-16 -top-24 h-72 w-72 bg-pitch-light" />
        <div aria-hidden className="glow-blob -bottom-28 right-0 h-80 w-80 bg-pitch" />
        <div aria-hidden className="grain pointer-events-none absolute inset-0 z-0" />
        <div className="container relative z-10 grid gap-12 py-20 lg:grid-cols-2 lg:items-center lg:py-28">
          <div className="animate-fade-up">
            <Badge variant="success" className="mb-5">
              <Sparkles className="h-3.5 w-3.5" /> {t("Now in Addis Ababa", "አሁን በአዲስ አበባ")}
            </Badge>
            <h1 className="text-balance text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
              <span className="km-line block" style={{ animationDelay: "0.08s" }}>
                {t("Find a field", "ሜዳ ያግኙ")}
              </span>
              <span className="km-line block" style={{ animationDelay: "0.22s" }}>
                {t("Join a game", "ጨዋታ ይቀላቀሉ")}
              </span>
              <span
                className="km-line block text-pitch-light"
                style={{ animationDelay: "0.36s" }}
              >
                {t("Play more football", "ተጨማሪ እግር ኳስ ይጫወቱ")}
              </span>
            </h1>
            <p className="mt-5 max-w-xl text-lg text-white/75">
              {t(
                "Addis Ababa is building new pitches everywhere, but finding an open slot or a team to play with is still a guessing game. Kuas Meda gives players fair time slots, open groups to join, and one clear place to book.",
                "አዲስ አበባ በየቦታው አዳዲስ ሜዳዎችን እየገነባች ነው፣ ነገር ግን ክፍት የሰዓት ክፍተት ወይም አብሮ የሚጫወት ቡድን ማግኘት አሁንም የመገመት ጨዋታ ነው። Kuas Meda ለተጫዋቾች ፍትሃዊ የሰዓት ክፍተቶችን፣ የሚቀላቀሏቸው ክፍት ቡድኖችን እና አንድ ግልጽ የማስያዣ ቦታ ይሰጣል",
              )}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/fields">
                  {t("Browse fields", "ሜዳዎችን ይመልከቱ")} <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="border-white/20 bg-white/5 text-white hover:bg-white/10"
              >
                <Link href="/groups">{t("Find an open group", "ክፍት ቡድን ያግኙ")}</Link>
              </Button>
            </div>

            <dl className="mt-10 grid max-w-md grid-cols-3 gap-4">
              {[
                { label: t("Fields", "ሜዳዎች"), value: `${stats.fields}+` },
                { label: t("Open groups", "ክፍት ቡድኖች"), value: stats.openGroups },
                { label: t("Sub-cities", "ክፍለ ከተሞች"), value: "6" },
              ].map((s) => (
                <div key={s.label}>
                  <dt className="text-2xl font-extrabold">{s.value}</dt>
                  <dd className="text-xs uppercase tracking-wide text-white/50">
                    {s.label}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          {/* Floating field preview */}
          <div className="animate-fade-up lg:justify-self-end">
            <div className="grid gap-4 sm:grid-cols-2">
              {featuredFields.slice(0, 2).map((field, i) => (
                <div
                  key={field.id}
                  className={`animate-float ${i === 1 ? "sm:mt-10" : ""}`}
                  style={{ animationDelay: `${i * 1.3}s` }}
                >
                  <div className="rounded-2xl bg-white p-1 shadow-2xl shadow-black/40">
                    <FieldCard field={field} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Problem / Solution ------------------------------------------- */}
      <section className="container py-20">
        <Reveal className="grid gap-10 lg:grid-cols-2">
          <div>
            <Badge variant="danger" className="mb-3">
              {t("The problem", "ችግሩ")}
            </Badge>
            <h2 className="text-3xl font-extrabold tracking-tight">
              {t(
                "Great new pitches, chaotic old system",
                "ጥሩ አዳዲስ ሜዳዎች፣ የተመሰቃቀለ የቆየ ስርዓት",
              )}
            </h2>
            <ul className="mt-6 space-y-4">
              {[
                t(
                  "You show up to the nearest field and it's already taken by other groups.",
                  "ወደ ቅርብ ሜዳ ትሄዳለህ፣ ግን ቀድሞውኑ በሌሎች ቡድኖች ተይዟል",
                ),
                t(
                  "There's no digital schedule, so time is handed out first-come, first-shout.",
                  "ዲጂታል መርሃ ግብር የለም፣ ስለዚህ ሰዓት 'ቀድሞ የመጣ፣ ቀድሞ የጮኸ' በሚል ይሰጣል",
                ),
                t(
                  "No fair queue means the loudest group plays, not the one who waited.",
                  "ፍትሃዊ ወረፋ አለመኖሩ የጠበቀው ሳይሆን ጮክ ብሎ የተናገረው ቡድን እንዲጫወት ያደርጋል",
                ),
                t(
                  "If you don't have a full team, there's no easy way to find one.",
                  "ሙሉ ቡድን ከሌለዎት፣ አንድ ለማግኘት ቀላል መንገድ የለም",
                ),
              ].map((item) => (
                <li key={item} className="flex gap-3 text-muted-foreground">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-red-500" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <Badge className="mb-3">{t("The Kuas Meda way", "የ Kuas Meda መንገድ")}</Badge>
            <h2 className="text-3xl font-extrabold tracking-tight">
              {t(
                "One app for slots, teams, and bookings",
                "ለክፍተቶች፣ ለቡድኖች እና ለማስያዣዎች አንድ መተግበሪያ",
              )}
            </h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {[
                {
                  icon: MapPin,
                  t: t("Nearby fields", "በአቅራቢያ ያሉ ሜዳዎች"),
                  d: t(
                    "See pitches around you with type, price, and open slots.",
                    "በዙሪያዎ ያሉ ሜዳዎችን ከአይነት፣ ከዋጋ እና ከክፍት ክፍተቶች ጋር ይመልከቱ",
                  ),
                },
                {
                  icon: CalendarClock,
                  t: t("Clear time slots", "ግልጽ የሰዓት ክፍተቶች"),
                  d: t(
                    "Book a real time slot instead of racing to the gate.",
                    "ወደ በሩ ከመሮጥ ይልቅ ትክክለኛ የሰዓት ክፍተት ያስይዙ",
                  ),
                },
                {
                  icon: Users,
                  t: t("Open groups", "ክፍት ቡድኖች"),
                  d: t(
                    "Join a group that matches your skill level and schedule.",
                    "ከክህሎት ደረጃዎ እና ከመርሃ ግብርዎ ጋር የሚስማማ ቡድን ይቀላቀሉ",
                  ),
                },
                {
                  icon: ShieldCheck,
                  t: t("Fair & reliable", "ፍትሃዊ እና አስተማማኝ"),
                  d: t(
                    "Ratings and reliability keep games friendly and on-time.",
                    "ደረጃዎች እና ታማኝነት ጨዋታዎችን ወዳጃዊ እና በሰዓቱ ያደርጋሉ",
                  ),
                },
              ].map((f, i) => (
                <TiltCard
                  key={f.t}
                  className="rounded-2xl"
                  rest={i % 2 === 0 ? -1.3 : 1.3}
                  max={7}
                >
                  <Card className="h-full p-4">
                    <f.icon className="h-6 w-6 text-pitch" />
                    <h3 className="mt-3 font-bold">{f.t}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">{f.d}</p>
                  </Card>
                </TiltCard>
              ))}
            </div>
          </div>
        </Reveal>
      </section>

      {/* Audience sections -------------------------------------------- */}
      <section className="bg-muted py-20">
        <div className="container">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-extrabold tracking-tight">
              {t("Built for everyone on the pitch", "በሜዳ ላይ ላለ ሁሉም ሰው የተሰራ")}
            </h2>
            <p className="mt-3 text-muted-foreground">
              {t(
                "Whether you play, organize, or run a field, Kuas Meda has a home for you.",
                "ይጫወቱ፣ ያደራጁ፣ ወይም ሜዳ ያንቀሳቅሱ፤ Kuas Meda ለእርስዎ ቦታ አለው",
              )}
            </p>
          </div>

          <div className="mt-12 grid gap-6 lg:grid-cols-3">
            {[
              {
                icon: Search,
                tag: t("For players", "ለተጫዋቾች"),
                title: t("Just want to play?", "መጫወት ብቻ ይፈልጋሉ?"),
                points: [
                  t(
                    "Browse nearby fields and open groups",
                    "በአቅራቢያ ያሉ ሜዳዎችን እና ክፍት ቡድኖችን ይመልከቱ",
                  ),
                  t("Filter by skill level and area", "በክህሎት ደረጃ እና በአካባቢ ያጣሩ"),
                  t("Apply to join with one tap", "በአንድ ጠቅታ ለመቀላቀል ያመልክቱ"),
                  t("Track your upcoming matches", "የሚመጡ ጨዋታዎችዎን ይከታተሉ"),
                ],
                cta: { href: "/groups", label: t("Find a game", "ጨዋታ ያግኙ") },
              },
              {
                icon: UserPlus,
                tag: t("For group organizers", "ለቡድን አዘጋጆች"),
                title: t("Running a weekly game?", "ሳምንታዊ ጨዋታ ያካሂዳሉ?"),
                points: [
                  t(
                    "Create a session on any field & slot",
                    "በማንኛውም ሜዳ እና ክፍተት ላይ ክፍለ ጊዜ ይፍጠሩ",
                  ),
                  t(
                    "Set max players, skill level & price",
                    "ከፍተኛ ተጫዋቾችን፣ የክህሎት ደረጃን እና ዋጋን ያዘጋጁ",
                  ),
                  t("Review and accept applicants", "አመልካቾችን ይገምግሙ እና ይቀበሉ"),
                  t("Manage your squad in one place", "ቡድንዎን በአንድ ቦታ ያስተዳድሩ"),
                ],
                cta: { href: "/groups/create", label: t("Create a group", "ቡድን ይፍጠሩ") },
              },
              {
                icon: Building2,
                tag: t("For field operators", "ለሜዳ አንቀሳቃሾች"),
                title: t("Own or manage a field?", "ሜዳ ባለቤት ነዎት ወይም ያስተዳድራሉ?"),
                points: [
                  t(
                    "List your field with photos & pricing",
                    "ሜዳዎን ከፎቶዎች እና ከዋጋ ጋር ያስመዝግቡ",
                  ),
                  t("Publish available time slots", "ክፍት የሰዓት ክፍተቶችን ያሳዩ"),
                  t("Approve or cancel bookings", "ማስያዣዎችን ያጽድቁ ወይም ይሰርዙ"),
                  t("See a simple daily schedule", "ቀላል ዕለታዊ መርሃ ግብር ይመልከቱ"),
                ],
                cta: {
                  href: "/dashboard/operator",
                  label: t("Operator dashboard", "የአንቀሳቃሽ ዳሽቦርድ"),
                },
              },
            ].map((c, i) => (
              <Reveal key={c.tag} delay={i * 120} className="flex">
              <TiltCard
                className="flex flex-1 rounded-2xl"
                rest={[-1.6, 0, 1.6][i] ?? 0}
                max={8}
              >
              <Card className="flex flex-1 flex-col p-6">
                <span className="grid h-12 w-12 place-items-center rounded-xl bg-pitch-100 text-pitch-dark">
                  <c.icon className="h-6 w-6" />
                </span>
                <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-pitch-dark">
                  {c.tag}
                </p>
                <h3 className="mt-1 text-xl font-bold">{c.title}</h3>
                <ul className="mt-4 flex-1 space-y-2 text-sm text-muted-foreground">
                  {c.points.map((p) => (
                    <li key={p} className="flex gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-pitch" />
                      {p}
                    </li>
                  ))}
                </ul>
                <Button asChild variant="outline" className="mt-6 w-full">
                  <Link href={c.cta.href}>{c.cta.label}</Link>
                </Button>
              </Card>
              </TiltCard>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* How it works -------------------------------------------------- */}
      <section className="container py-20">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-extrabold tracking-tight">
            {t("How it works", "እንዴት እንደሚሰራ")}
          </h2>
          <p className="mt-3 text-muted-foreground">
            {t(
              "From “I want to play” to on the pitch in four steps.",
              "ከ 'መጫወት እፈልጋለሁ' ወደ ሜዳ በአራት ደረጃዎች",
            )}
          </p>
        </div>
        <div className="mt-12 grid gap-5 sm:grid-cols-2 md:grid-cols-4">
          {[
            {
              n: 1,
              icon: Search,
              t: t("Find a field", "ሜዳ ያግኙ"),
              d: t(
                "Search pitches near you by area, type, and price.",
                "በአካባቢዎ ያሉ ሜዳዎችን በአካባቢ፣ በአይነት እና በዋጋ ይፈልጉ",
              ),
            },
            {
              n: 2,
              icon: CalendarClock,
              t: t("Pick a slot or group", "ክፍተት ወይም ቡድን ይምረጡ"),
              d: t(
                "Choose an open time slot or join an existing group.",
                "ክፍት የሰዓት ክፍተት ይምረጡ ወይም ነባር ቡድን ይቀላቀሉ",
              ),
            },
            {
              n: 3,
              icon: UserPlus,
              t: t("Apply & get accepted", "ያመልክቱ እና ይቀበሉ"),
              d: t(
                "Send a quick application; the organizer confirms you.",
                "ፈጣን ማመልከቻ ይላኩ፤ አዘጋጁ ያረጋግጥዎታል",
              ),
            },
            {
              n: 4,
              icon: Trophy,
              t: t("Show up & play", "ይምጡ እና ይጫወቱ"),
              d: t(
                "Get your booking details and enjoy the game.",
                "የማስያዣ ዝርዝሮችዎን ያግኙ እና ጨዋታውን ይደሰቱ",
              ),
            },
          ].map((s, i) => (
            <Reveal key={s.n} delay={i * 110} className="flex">
              <TiltCard
                className="flex flex-1 rounded-2xl"
                rest={[-1.4, 0.9, -0.9, 1.4][i] ?? 0}
                max={8}
              >
                <div className="group relative flex flex-1 flex-col overflow-hidden rounded-2xl border border-white/10 p-6 text-white">
                  <div
                    aria-hidden
                    className="absolute inset-0 bg-gradient-to-br from-[#15442e] via-[#0d3521] to-[#06121c]"
                  />
                  <span
                    aria-hidden
                    className="pointer-events-none absolute -right-3 -top-5 select-none text-8xl font-black leading-none text-white/[0.06]"
                  >
                    {s.n}
                  </span>
                  <div className="relative z-10">
                    <span className="inline-grid h-12 w-12 place-items-center rounded-xl bg-pitch/20 text-pitch-light ring-1 ring-inset ring-white/10 transition-all duration-300 group-hover:scale-110 group-hover:bg-pitch/30">
                      <s.icon className="h-6 w-6" />
                    </span>
                    <h3 className="mt-4 text-lg font-bold">{s.t}</h3>
                    <p className="mt-1.5 text-sm text-white/60">{s.d}</p>
                  </div>
                </div>
              </TiltCard>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Featured fields ---------------------------------------------- */}
      <section className="container pb-20">
        <div className="mb-8 flex items-end justify-between">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight">
              {t("Popular fields this week", "በዚህ ሳምንት ተወዳጅ ሜዳዎች")}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {t(
                "A few of the pitches players are booking right now.",
                "ተጫዋቾች አሁን እያስያዙ ያሉ ጥቂት ሜዳዎች",
              )}
            </p>
          </div>
          <Button asChild variant="ghost" size="sm">
            <Link href="/fields">
              {t("See all", "ሁሉንም ይመልከቱ")} <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {featuredFields.map((field, i) => (
            <Reveal key={field.id} delay={i * 120}>
              <FieldCard field={field} />
            </Reveal>
          ))}
        </div>
      </section>

      {/* Final CTA ----------------------------------------------------- */}
      <section className="container pb-24">
        <Reveal className="sheen overflow-hidden rounded-3xl bg-pitch-gradient px-8 py-14 text-center text-white">
          <Trophy className="mx-auto h-10 w-10 text-pitch-light" />
          <h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
            {t("Ready to play more football?", "ተጨማሪ እግር ኳስ ለመጫወት ዝግጁ ነዎት?")}
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-white/75">
            {t(
              "Join the Kuas Meda demo, browse fields around Addis Ababa, and find your next game today.",
              "የ Kuas Meda ማሳያን ይቀላቀሉ፣ በአዲስ አበባ ዙሪያ ሜዳዎችን ይመልከቱ፣ እና ዛሬ የሚቀጥለውን ጨዋታዎን ያግኙ",
            )}
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button asChild size="lg">
              <Link href="/signup">
                {t("Get started free", "በነጻ ይጀምሩ")} <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="border-white/20 bg-white/5 text-white hover:bg-white/10"
            >
              <Link href="/about">{t("See how it works", "እንዴት እንደሚሰራ ይመልከቱ")}</Link>
            </Button>
          </div>
        </Reveal>
      </section>
    </>
  );
}
