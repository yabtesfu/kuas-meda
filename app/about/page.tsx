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

export const metadata: Metadata = {
  title: "How it works",
  description:
    "How Kuas Meda helps players, organizers, and field operators in Addis Ababa manage football fields fairly.",
};

export default function AboutPage() {
  return (
    <div className="pb-20">
      <section className="bg-pitch-gradient text-white">
        <div className="container max-w-3xl py-20 text-center">
          <Badge variant="success" className="mb-4">About Kuas Meda</Badge>
          <h1 className="text-balance text-4xl font-extrabold tracking-tight sm:text-5xl">
            Fair football for a fast-growing city
          </h1>
          <p className="mt-5 text-lg text-white/75">
            Addis Ababa is building pitches faster than anyone can keep track of.
            Kuas Meda turns manual, first-come-first-shout field management into a
            simple digital system for slots, teams, and bookings.
          </p>
        </div>
      </section>

      <section className="container max-w-4xl py-16">
        <div className="grid gap-6 sm:grid-cols-3">
          {[
            { icon: Target, t: "The mission", d: "Make every pitch in the city easy to find, fair to book, and full of players." },
            { icon: Users, t: "For the community", d: "Help newcomers find a team and organizers keep their weekly game alive." },
            { icon: ShieldCheck, t: "Built on trust", d: "Ratings and reliability scores keep games friendly, punctual, and paid." },
          ].map((c) => (
            <Card key={c.t} className="p-5">
              <c.icon className="h-6 w-6 text-pitch" />
              <h3 className="mt-3 font-bold">{c.t}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{c.d}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className="container max-w-4xl">
        <h2 className="text-2xl font-extrabold tracking-tight">
          The four steps
        </h2>
        <div className="mt-8 space-y-6">
          {[
            { icon: Search, t: "1. Find a field", d: "Browse pitches near you filtered by sub-city, field type (5v5, 7v7, 11v11), and price per hour." },
            { icon: CalendarClock, t: "2. See real availability", d: "Each field publishes time slots. No more showing up to a field that's already booked." },
            { icon: UserPlus, t: "3. Join or create a group", d: "Solo? Join an open group that needs your position. Have a squad? Create a session and invite applicants." },
            { icon: Building2, t: "4. Book & play", d: "Organizers book the slot, operators approve it, and everyone gets clear match details." },
          ].map((s) => (
            <div key={s.t} className="flex gap-4">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-pitch-100 text-pitch-dark">
                <s.icon className="h-6 w-6" />
              </span>
              <div>
                <h3 className="font-bold">{s.t}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{s.d}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="container max-w-4xl py-16">
        <Card className="bg-navy p-8 text-white sm:p-12">
          <h2 className="text-2xl font-extrabold tracking-tight">
            The smart matching idea
          </h2>
          <p className="mt-3 max-w-2xl text-white/70">
            Every open group shows a <strong>match score</strong> - how well it
            fits you. In this demo it's a transparent placeholder built from five
            simple signals, and it's structured so it can become real matchmaking
            later.
          </p>
          <div className="mt-6 grid gap-3 sm:grid-cols-5">
            {[
              "Distance",
              "Skill match",
              "Position need",
              "Reliability",
              "Time fit",
            ].map((s) => (
              <div
                key={s}
                className="rounded-lg border border-white/10 bg-white/5 px-3 py-3 text-center text-sm font-medium"
              >
                {s}
              </div>
            ))}
          </div>
        </Card>
      </section>

      <section className="container max-w-4xl text-center">
        <h2 className="text-2xl font-extrabold tracking-tight">
          Ready to get on the pitch?
        </h2>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button asChild size="lg">
            <Link href="/signup">Create an account</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href="/fields">Browse fields</Link>
          </Button>
        </div>
      </section>
    </div>
  );
}
