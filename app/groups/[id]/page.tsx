import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import {
  ArrowLeft,
  MapPin,
  CalendarClock,
  Wallet,
  Users,
  Star,
  Crown,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { MatchScoreRing } from "@/components/match-score";
import { ApplyToGroup } from "@/components/apply-to-group";
import { FieldMap } from "@/components/field-map";
import {
  formatBirr,
  formatDate,
  formatTimeRange,
  initials,
} from "@/lib/utils";
import { getGroup, DEMO_USERS } from "@/lib/mock-data";
import { computeMatchScore, computeMatchBreakdown } from "@/lib/match-score";

const SKILL_LABEL: Record<string, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
  mixed: "Mixed level",
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const group = getGroup(id);
  return { title: group ? group.title : "Group" };
}

export default async function GroupDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const group = getGroup(id);
  if (!group) notFound();

  const player = DEMO_USERS.player;
  const score = computeMatchScore(player, group);
  const breakdown = computeMatchBreakdown(player, group);
  const spotsLeft = group.max_players - group.current_players;
  const isFull = spotsLeft <= 0 || group.status !== "open";

  const breakdownRows = [
    { label: "Distance", value: breakdown.distance },
    { label: "Skill match", value: breakdown.skill },
    { label: "Position need", value: breakdown.position },
    { label: "Reliability", value: breakdown.reliability },
    { label: "Time fit", value: breakdown.availability },
  ];

  return (
    <div className="container py-8">
      <Link
        href="/groups"
        className="mb-6 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> All groups
      </Link>

      <div className="grid gap-8 lg:grid-cols-[1.6fr_1fr]">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">{SKILL_LABEL[group.skill_level]}</Badge>
            <Badge variant={group.status === "open" ? "success" : "muted"}>
              {group.status}
            </Badge>
          </div>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight">
            {group.title}
          </h1>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            {group.description}
          </p>

          {/* Key facts */}
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <Fact
              icon={MapPin}
              label="Field"
              value={`${group.field?.name} · ${group.field?.sub_city}`}
              href={`/fields/${group.field_id}`}
            />
            {group.slot && (
              <Fact
                icon={CalendarClock}
                label="Date & time"
                value={`${formatDate(group.slot.date)} · ${formatTimeRange(
                  group.slot.start_time,
                  group.slot.end_time,
                )}`}
              />
            )}
            <Fact
              icon={Users}
              label="Players"
              value={`${group.current_players}/${group.max_players} · ${
                spotsLeft > 0 ? `${spotsLeft} spots left` : "Full"
              }`}
            />
            <Fact
              icon={Wallet}
              label="Price per player"
              value={formatBirr(group.price_per_player)}
            />
          </div>

          {/* Positions needed */}
          {group.positions_needed.length > 0 && (
            <div className="mt-6">
              <p className="text-sm font-semibold">Positions needed</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {group.positions_needed.map((p) => (
                  <Badge key={p} variant="navy" className="capitalize">
                    {p}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {/* Location map */}
          {group.field && (
            <div className="mt-8">
              <h2 className="flex items-center gap-2 text-xl font-bold">
                <MapPin className="h-5 w-5 text-pitch" /> Where you&apos;ll play
              </h2>
              <FieldMap
                className="mt-4"
                latitude={group.field.latitude}
                longitude={group.field.longitude}
                name={group.field.name}
                address={`${group.field.location_name}, ${group.field.sub_city}`}
              />
            </div>
          )}

          {/* Members */}
          <div className="mt-8">
            <h2 className="flex items-center gap-2 text-xl font-bold">
              <Users className="h-5 w-5 text-pitch" /> Current squad (
              {group.members?.length ?? 0})
            </h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {group.members?.map((m) => (
                <Card key={m.id} className="p-4">
                  <div className="flex items-center gap-3">
                    <span className="grid h-10 w-10 place-items-center rounded-full bg-pitch-100 font-bold text-pitch-dark">
                      {m.player ? initials(m.player.full_name) : "?"}
                    </span>
                    <div className="min-w-0">
                      <p className="flex items-center gap-1 truncate font-semibold">
                        {m.player?.full_name}
                        {m.role_in_group === "captain" && (
                          <Crown className="h-3.5 w-3.5 text-amber-500" />
                        )}
                      </p>
                      <p className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                        {m.player?.rating.toFixed(1)} ·{" "}
                        <span className="capitalize">
                          {m.player?.preferred_position}
                        </span>
                      </p>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          </div>

          {/* Applicants (organizer preview) */}
          {group.applications && group.applications.length > 0 && (
            <div className="mt-8">
              <h2 className="text-xl font-bold">
                Pending applicants ({" "}
                {group.applications.filter((a) => a.status === "pending").length})
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Organizer view - accept or reject from your dashboard.
              </p>
              <div className="mt-4 space-y-3">
                {group.applications.map((a) => (
                  <Card key={a.id} className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold">{a.player?.full_name}</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          “{a.message}”
                        </p>
                      </div>
                      <Badge
                        variant={
                          a.status === "accepted"
                            ? "success"
                            : a.status === "rejected"
                              ? "danger"
                              : "warning"
                        }
                      >
                        {a.status}
                      </Badge>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Sidebar */}
        <aside className="space-y-6">
          <Card>
            <CardContent className="p-5">
              <div className="flex items-center gap-4">
                <MatchScoreRing score={score} />
                <div>
                  <p className="text-sm text-muted-foreground">
                    Your match score
                  </p>
                  <p className="text-lg font-bold">
                    {score >= 80
                      ? "Great fit for you"
                      : score >= 60
                        ? "Good fit"
                        : "Possible fit"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    for {player.full_name}
                  </p>
                </div>
              </div>

              <div className="mt-5 space-y-2.5">
                {breakdownRows.map((r) => (
                  <div key={r.label}>
                    <div className="flex justify-between text-xs">
                      <span className="text-muted-foreground">{r.label}</span>
                      <span className="font-semibold">{r.value}%</span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-pitch"
                        style={{ width: `${r.value}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-4 text-[11px] leading-relaxed text-muted-foreground">
                Match score is a placeholder built from five signals. It&apos;s
                structured to become real matchmaking once live location and
                history data are connected.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5">
              <h2 className="font-bold">Join this group</h2>
              <p className="mb-4 mt-1 text-sm text-muted-foreground">
                Organized by {group.organizer?.full_name}.
              </p>
              <ApplyToGroup groupId={group.id} full={isFull} />
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}

function Fact({
  icon: Icon,
  label,
  value,
  href,
}: {
  icon: typeof MapPin;
  label: string;
  value: string;
  href?: string;
}) {
  const body = (
    <div className="flex items-start gap-3 rounded-xl border border-border p-4">
      <Icon className="mt-0.5 h-5 w-5 shrink-0 text-pitch" />
      <div className="min-w-0">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
        <p className="font-semibold">{value}</p>
      </div>
    </div>
  );
  return href ? (
    <Link href={href} className="transition-colors hover:bg-muted/40">
      {body}
    </Link>
  ) : (
    body
  );
}
