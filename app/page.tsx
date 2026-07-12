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
import { Reveal } from "@/components/reveal";
import { getFields, getAdminStats } from "@/lib/mock-data";

export default function HomePage() {
  const featuredFields = getFields().slice(0, 3);
  const stats = getAdminStats();

  return (
    <>
      {/* Hero ---------------------------------------------------------- */}
      <section className="bg-pitch-gradient text-white">
        <div className="container grid gap-12 py-20 lg:grid-cols-2 lg:items-center lg:py-28">
          <div className="animate-fade-up">
            <Badge variant="success" className="mb-5">
              <Sparkles className="h-3.5 w-3.5" /> Now in Addis Ababa
            </Badge>
            <h1 className="text-balance text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
              Find a field. Join a game.{" "}
              <span className="text-pitch-light">Play more football.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg text-white/75">
              Addis Ababa is building new pitches everywhere - but finding an
              open slot or a team to play with is still a guessing game. Kuas
              Meda gives players fair time slots, open groups to join, and one
              clear place to book.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/fields">
                  Browse fields <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="border-white/20 bg-white/5 text-white hover:bg-white/10"
              >
                <Link href="/groups">Find an open group</Link>
              </Button>
            </div>

            <dl className="mt-10 grid max-w-md grid-cols-3 gap-4">
              {[
                { label: "Fields", value: `${stats.fields}+` },
                { label: "Open groups", value: stats.openGroups },
                { label: "Sub-cities", value: "6" },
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
            <Badge variant="danger" className="mb-3">The problem</Badge>
            <h2 className="text-3xl font-extrabold tracking-tight">
              Great new pitches, chaotic old system
            </h2>
            <ul className="mt-6 space-y-4">
              {[
                "You show up to the nearest field and it's already taken by other groups.",
                "There's no digital schedule, so time is handed out first-come, first-shout.",
                "No fair queue means the loudest group plays, not the one who waited.",
                "If you don't have a full team, there's no easy way to find one.",
              ].map((t) => (
                <li key={t} className="flex gap-3 text-muted-foreground">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-red-500" />
                  {t}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <Badge className="mb-3">The Kuas Meda way</Badge>
            <h2 className="text-3xl font-extrabold tracking-tight">
              One app for slots, teams, and bookings
            </h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {[
                { icon: MapPin, t: "Nearby fields", d: "See pitches around you with type, price, and open slots." },
                { icon: CalendarClock, t: "Clear time slots", d: "Book a real time slot instead of racing to the gate." },
                { icon: Users, t: "Open groups", d: "Join a group that needs your position and skill level." },
                { icon: ShieldCheck, t: "Fair & reliable", d: "Ratings and reliability keep games friendly and on-time." },
              ].map((f) => (
                <Card key={f.t} className="p-4">
                  <f.icon className="h-6 w-6 text-pitch" />
                  <h3 className="mt-3 font-bold">{f.t}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{f.d}</p>
                </Card>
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
              Built for everyone on the pitch
            </h2>
            <p className="mt-3 text-muted-foreground">
              Whether you play, organize, or run a field - Kuas Meda has a home
              for you.
            </p>
          </div>

          <div className="mt-12 grid gap-6 lg:grid-cols-3">
            {[
              {
                icon: Search,
                tag: "For players",
                title: "Just want to play?",
                points: [
                  "Browse nearby fields and open groups",
                  "Filter by skill level and position",
                  "Apply to join with one tap",
                  "Track your upcoming matches",
                ],
                cta: { href: "/groups", label: "Find a game" },
              },
              {
                icon: UserPlus,
                tag: "For group organizers",
                title: "Running a weekly game?",
                points: [
                  "Create a session on any field & slot",
                  "Set max players, skill level & price",
                  "Review and accept applicants",
                  "Manage your squad in one place",
                ],
                cta: { href: "/groups/create", label: "Create a group" },
              },
              {
                icon: Building2,
                tag: "For field operators",
                title: "Own or manage a field?",
                points: [
                  "List your field with photos & pricing",
                  "Publish available time slots",
                  "Approve or cancel bookings",
                  "See a simple daily schedule",
                ],
                cta: { href: "/dashboard/operator", label: "Operator dashboard" },
              },
            ].map((c, i) => (
              <Reveal key={c.tag} delay={i * 120} className="flex">
              <Card className="flex flex-1 flex-col p-6 transition-shadow hover:shadow-md">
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
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* How it works -------------------------------------------------- */}
      <section className="container py-20">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-extrabold tracking-tight">How it works</h2>
          <p className="mt-3 text-muted-foreground">
            From “I want to play” to on the pitch in four steps.
          </p>
        </div>
        <div className="mt-12 grid gap-6 md:grid-cols-4">
          {[
            { n: 1, t: "Find a field", d: "Search pitches near you by area, type, and price." },
            { n: 2, t: "Pick a slot or group", d: "Choose an open time slot or join an existing group." },
            { n: 3, t: "Apply & get accepted", d: "Send a quick application; the organizer confirms you." },
            { n: 4, t: "Show up & play", d: "Get your booking details and enjoy the game." },
          ].map((s, i) => (
            <Reveal key={s.n} delay={i * 120} className="relative">
              <div className="grid h-11 w-11 place-items-center rounded-full bg-navy text-lg font-extrabold text-white">
                {s.n}
              </div>
              <h3 className="mt-4 font-bold">{s.t}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{s.d}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Featured fields ---------------------------------------------- */}
      <section className="container pb-20">
        <div className="mb-8 flex items-end justify-between">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight">
              Popular fields this week
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              A few of the pitches players are booking right now.
            </p>
          </div>
          <Button asChild variant="ghost" size="sm">
            <Link href="/fields">
              See all <ArrowRight className="h-4 w-4" />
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
        <Reveal className="overflow-hidden rounded-3xl bg-pitch-gradient px-8 py-14 text-center text-white">
          <Trophy className="mx-auto h-10 w-10 text-pitch-light" />
          <h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
            Ready to play more football?
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-white/75">
            Join the Kuas Meda demo, browse fields around Addis Ababa, and find
            your next game today.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button asChild size="lg">
              <Link href="/signup">
                Get started free <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="border-white/20 bg-white/5 text-white hover:bg-white/10"
            >
              <Link href="/about">See how it works</Link>
            </Button>
          </div>
        </Reveal>
      </section>
    </>
  );
}
