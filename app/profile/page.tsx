"use client";

import { useState } from "react";
import { Star, ShieldCheck, Trophy, Save } from "lucide-react";
import { DashboardShell } from "@/components/dashboard-shell";
import { StatCard } from "@/components/stat-card";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useSession } from "@/lib/auth";
import { playerNav, operatorNav, adminNav } from "@/lib/nav";
import { getProfile, DEMO_USERS } from "@/lib/mock-data";

export default function ProfilePage() {
  const { user } = useSession();

  const role = user?.role ?? "player";
  const nav = role === "field_operator" ? operatorNav : role === "admin" ? adminNav : playerNav;

  const baseProfile =
    role === "field_operator"
      ? getProfile(DEMO_USERS.field_operator.id)!
      : role === "admin"
        ? getProfile(DEMO_USERS.admin.id)!
        : getProfile(DEMO_USERS.player.id)!;

  const [fullName, setFullName] = useState(user?.full_name ?? baseProfile.full_name);
  const [phone, setPhone] = useState(baseProfile.phone_number ?? "");
  const [position, setPosition] = useState(baseProfile.preferred_position);
  const [skill, setSkill] = useState(baseProfile.skill_level);
  const [saved, setSaved] = useState(false);

  return (
    <DashboardShell
      title="My profile"
      description="Your public football profile and reliability record."
      nav={nav}
    >
      <div className="grid gap-8 lg:grid-cols-[1fr_1.4fr]">
        {/* Summary card */}
        <div className="space-y-4">
          <Card>
            <CardContent className="p-6 text-center">
              <div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-pitch text-2xl font-extrabold text-white">
                {fullName
                  .split(" ")
                  .map((n) => n[0])
                  .slice(0, 2)
                  .join("")}
              </div>
              <h2 className="mt-3 text-lg font-bold">{fullName}</h2>
              <Badge variant="muted" className="mt-1 capitalize">
                {role.replace("_", " ")}
              </Badge>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 gap-4">
            <StatCard label="Rating" value={baseProfile.rating.toFixed(1)} icon={Star} hint="Out of 5.0" />
            <StatCard
              label="Reliability score"
              value={`${baseProfile.reliability_score}%`}
              icon={ShieldCheck}
              hint="On-time attendance & payments"
            />
          </div>
        </div>

        {/* Edit form */}
        <Card>
          <CardContent className="p-6">
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <Trophy className="h-5 w-5 text-pitch" /> Profile details
            </h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setSaved(true);
                setTimeout(() => setSaved(false), 2500);
              }}
              className="mt-5 space-y-4"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="name">Full name</Label>
                  <Input id="name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
                </div>
                <div>
                  <Label htmlFor="phone">Phone number</Label>
                  <Input id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
                </div>
              </div>

              {role === "player" && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="position">Preferred position</Label>
                    <Select
                      id="position"
                      value={position}
                      onChange={(e) => setPosition(e.target.value as typeof position)}
                    >
                      <option value="goalkeeper">Goalkeeper</option>
                      <option value="defender">Defender</option>
                      <option value="midfielder">Midfielder</option>
                      <option value="forward">Forward</option>
                      <option value="any">Any</option>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="skill">Skill level</Label>
                    <Select
                      id="skill"
                      value={skill}
                      onChange={(e) => setSkill(e.target.value as typeof skill)}
                    >
                      <option value="beginner">Beginner</option>
                      <option value="intermediate">Intermediate</option>
                      <option value="advanced">Advanced</option>
                      <option value="mixed">Mixed</option>
                    </Select>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-3">
                <Button type="submit">
                  <Save className="h-4 w-4" /> Save changes
                </Button>
                {saved && (
                  <span className="text-sm font-medium text-pitch">
                    Saved!
                  </span>
                )}
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  );
}
