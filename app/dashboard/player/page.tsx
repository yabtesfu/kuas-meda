"use client";

import Link from "next/link";
import { CalendarDays, ClipboardList, Star, ShieldCheck, Trophy } from "lucide-react";
import { DashboardShell } from "@/components/dashboard-shell";
import { StatCard } from "@/components/stat-card";
import { GroupCard } from "@/components/group-card";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { playerNav } from "@/lib/nav";
import { useT } from "@/lib/i18n";
import {
  getUpcomingMatchesForPlayer,
  getApplicationsForPlayer,
  getProfile,
  DEMO_USERS,
} from "@/lib/mock-data";

export default function PlayerDashboard() {
  const t = useT();
  const playerId = DEMO_USERS.player.id;
  const profile = getProfile(playerId)!;
  const upcoming = getUpcomingMatchesForPlayer(playerId);
  const applications = getApplicationsForPlayer(playerId);
  const pending = applications.filter((a) => a.status === "pending").length;
  const firstName = profile.full_name.split(" ")[0];

  const statusLabel = (s: string) =>
    s === "accepted"
      ? t("accepted", "ተቀባይነት አግኝቷል")
      : s === "rejected"
        ? t("rejected", "ተቀባይነት አላገኘም")
        : t("pending", "በመጠባበቅ ላይ");

  return (
    <DashboardShell
      title={t("Player dashboard", "የተጫዋች ዳሽቦርድ")}
      description={t(
        `Welcome back, ${firstName} - here's your football at a glance.`,
        `${firstName}, እንኳን ደህና መጡ - የእግር ኳስዎ አጠቃላይ እይታ ይኸውና።`,
      )}
      nav={playerNav}
      allow={["player"]}
      actions={
        <Button asChild>
          <Link href="/groups">{t("Find a game", "ጨዋታ ያግኙ")}</Link>
        </Button>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={t("Upcoming matches", "መጪ ግጥሚያዎች")} value={upcoming.length} icon={CalendarDays} />
        <StatCard label={t("Pending applications", "በመጠባበቅ ላይ ያሉ ማመልከቻዎች")} value={pending} icon={ClipboardList} />
        <StatCard
          label={t("Player rating", "የተጫዋች ደረጃ")}
          value={profile.rating.toFixed(1)}
          icon={Star}
          hint={t("Out of 5.0", "ከ5.0")}
        />
        <StatCard
          label={t("Reliability", "ታማኝነት")}
          value={`${profile.reliability_score}%`}
          icon={ShieldCheck}
          hint={t("On-time & payment record", "በሰዓቱ መገኘት እና የክፍያ መዝገብ")}
        />
      </div>

      {/* Upcoming matches */}
      <section className="mt-10">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-xl font-bold">
            <Trophy className="h-5 w-5 text-pitch" /> {t("Upcoming matches", "መጪ ግጥሚያዎች")}
          </h2>
        </div>
        {upcoming.length > 0 ? (
          <div className="grid gap-6 sm:grid-cols-2">
            {upcoming.map((g) => (
              <GroupCard key={g.id} group={g} />
            ))}
          </div>
        ) : (
          <EmptyState
            title={t("No matches yet", "እስካሁን ግጥሚያ የለም")}
            body={t(
              "Join an open group and your upcoming games will show up here.",
              "ክፍት ቡድን ይቀላቀሉ እና መጪ ጨዋታዎችዎ እዚህ ይታያሉ።",
            )}
            href="/groups"
            cta={t("Browse groups", "ቡድኖችን ይመልከቱ")}
          />
        )}
      </section>

      {/* Applications */}
      <section className="mt-10">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-xl font-bold">
            <ClipboardList className="h-5 w-5 text-pitch" /> {t("Recent applications", "የቅርብ ጊዜ ማመልከቻዎች")}
          </h2>
          <Button asChild variant="ghost" size="sm">
            <Link href="/applications">{t("View all", "ሁሉንም ይመልከቱ")}</Link>
          </Button>
        </div>
        {applications.length > 0 ? (
          <div className="space-y-3">
            {applications.slice(0, 4).map((a) => (
              <Card key={a.id}>
                <CardContent className="flex items-center justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <Link
                      href={`/groups/${a.group_id}`}
                      className="font-semibold hover:text-pitch"
                    >
                      {a.group?.title}
                    </Link>
                    <p className="truncate text-sm text-muted-foreground">
                      {a.group?.field?.name} · {a.group?.field?.sub_city}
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
                    {statusLabel(a.status)}
                  </Badge>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <EmptyState
            title={t("No applications", "ማመልከቻ የለም")}
            body={t(
              "Apply to a group to see it tracked here.",
              "ቡድን ላይ ያመልክቱ እዚህ ሲከታተል ለማየት።",
            )}
            href="/groups"
            cta={t("Find groups", "ቡድኖችን ያግኙ")}
          />
        )}
      </section>
    </DashboardShell>
  );
}

function EmptyState({
  title,
  body,
  href,
  cta,
}: {
  title: string;
  body: string;
  href: string;
  cta: string;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-border p-10 text-center">
      <p className="font-semibold">{title}</p>
      <p className="mt-1 text-sm text-muted-foreground">{body}</p>
      <Button asChild className="mt-4" variant="outline">
        <Link href={href}>{cta}</Link>
      </Button>
    </div>
  );
}
