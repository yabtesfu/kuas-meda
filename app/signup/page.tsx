"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { User, Building2, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { loginAs, dashboardPathForRole } from "@/lib/auth";
import type { UserRole } from "@/types/database";

// Only player & field_operator can self-serve sign up (admins are seeded).
const SIGNUP_ROLES: {
  value: Extract<UserRole, "player" | "field_operator">;
  label: string;
  icon: typeof User;
  points: string[];
}[] = [
  {
    value: "player",
    label: "I'm a player",
    icon: User,
    points: ["Find nearby fields", "Join open groups", "Track your matches"],
  },
  {
    value: "field_operator",
    label: "I run a field",
    icon: Building2,
    points: ["List your field", "Publish time slots", "Manage bookings"],
  },
];

export default function SignupPage() {
  const router = useRouter();
  const [role, setRole] = useState<"player" | "field_operator">("player");
  const [fullName, setFullName] = useState("");

  function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    const user = loginAs(role, fullName);
    router.push(dashboardPathForRole(user.role));
  }

  return (
    <div className="container flex max-w-lg flex-col justify-center py-16">
      <div className="mb-8 text-center">
        <h1 className="text-3xl font-extrabold tracking-tight">
          Create your account
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Choose your role to get a workspace built for you. It&apos;s a demo, so
          you&apos;ll be signed in instantly.
        </p>
      </div>

      <Card className="p-6">
        <form onSubmit={handleSignup} className="space-y-5">
          <div>
            <Label>I want to…</Label>
            <div className="grid gap-3 sm:grid-cols-2">
              {SIGNUP_ROLES.map((r) => (
                <button
                  key={r.value}
                  type="button"
                  onClick={() => setRole(r.value)}
                  className={cn(
                    "rounded-xl border p-4 text-left transition-colors",
                    role === r.value
                      ? "border-pitch ring-2 ring-pitch/30"
                      : "border-border hover:bg-muted",
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className="grid h-9 w-9 place-items-center rounded-lg bg-pitch-100 text-pitch-dark">
                      <r.icon className="h-5 w-5" />
                    </span>
                    {role === r.value && (
                      <Check className="h-5 w-5 text-pitch" />
                    )}
                  </div>
                  <p className="mt-3 font-bold">{r.label}</p>
                  <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                    {r.points.map((p) => (
                      <li key={p}>· {p}</li>
                    ))}
                  </ul>
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="name">Full name</Label>
              <Input
                id="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Abel Tesfaye"
                required
              />
            </div>
            <div>
              <Label htmlFor="phone">Phone number</Label>
              <Input id="phone" type="tel" placeholder="+251 9.. .. .. .." />
            </div>
          </div>

          {role === "player" && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="position">Preferred position</Label>
                <Select id="position" defaultValue="midfielder">
                  <option value="goalkeeper">Goalkeeper</option>
                  <option value="defender">Defender</option>
                  <option value="midfielder">Midfielder</option>
                  <option value="forward">Forward</option>
                  <option value="any">Any</option>
                </Select>
              </div>
              <div>
                <Label htmlFor="skill">Skill level</Label>
                <Select id="skill" defaultValue="intermediate">
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                </Select>
              </div>
            </div>
          )}

          <div>
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" placeholder="you@example.com" required />
          </div>

          <Button type="submit" size="lg" className="w-full">
            Create account & continue
          </Button>
        </form>
      </Card>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-pitch hover:underline">
          Log in
        </Link>
      </p>
    </div>
  );
}
