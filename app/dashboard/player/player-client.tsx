"use client";

import Link from "next/link";
import {
  CalendarDays,
  ClipboardList,
  Star,
  ShieldCheck,
  Trophy,
  Wallet,
  AlertCircle,
  UserMinus,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard-shell";
import { StatCard } from "@/components/stat-card";
import { GroupCard } from "@/components/group-card";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DuesStatusBadge, ApplicationStatusBadge } from "@/components/status-badges";
import { playerNav } from "@/lib/nav";
import { useT } from "@/lib/i18n";
import { formatBirr, formatMonth, formatDateTime } from "@/lib/utils";
import type {
  ApplicationWithRelations,
  GroupWithRelations,
  Profile,
} from "@/types/database";
import type { PlayerDue } from "@/lib/data/groups";

export default function PlayerDashboard({
  profile,
  upcoming,
  applications,
  dues,
  removals,
}: {
  profile: Profile;
  upcoming: GroupWithRelations[];
  applications: ApplicationWithRelations[];
  dues: PlayerDue[];
  removals: {
    group: GroupWithRelations | null;
    removal_reason: string | null;
    removed_at: string | null;
  }[];
}) {
  const t = useT();
  const pending = applications.filter((a) => a.status === "pending").length;
  const firstName = profile.full_name.split(" ")[0];
  const owed = dues.filter((d) => d.status === "unpaid");

  return (
    <DashboardShell
      title={t("Player dashboard", "የተጫዋች ዳሽቦርድ")}
      description={t(
        `Welcome back, ${firstName}. Here's your football at a glance.`,
        `${firstName}, እንኳን ደህና መጡ። የእግር ኳስዎ አጠቃላይ እይታ ይኸውና`,
      )}
      nav={playerNav}
      allow={["player"]}
      actions={
        <Button asChild>
          <Link href="/groups">{t("Find a game", "ጨዋታ ያግኙ")}</Link>
        </Button>
      }
    >
      {/* Unpaid dues come first — this is what gets you left out of a game. */}
      {owed.length > 0 && (
        <div className="mb-8 rounded-xl border border-red-200 bg-red-50 p-4 dark:border-red-500/30 dark:bg-red-500/10">
          <p className="flex items-center gap-2 font-semibold text-red-800 dark:text-red-300">
            <AlertCircle className="h-5 w-5" />
            {t(
              `You owe ${owed.length} monthly payment${owed.length > 1 ? "s" : ""}`,
              `${owed.length} ወርሃዊ ክፍያ አለብዎ`,
            )}
          </p>
          <p className="mt-1 text-sm text-red-700 dark:text-red-300/90">
            {t(
              "Even when your group has paid as a whole, the field operator tracks each player separately — and can leave you out until your share is settled.",
              "ቡድንዎ በአጠቃላይ ቢከፍልም፣ የሜዳ አንቀሳቃሹ እያንዳንዱን ተጫዋች ለብቻው ይከታተላል — ድርሻዎ እስኪከፈል ድረስም ሊያስቀርዎ ይችላል።",
            )}
          </p>
          <ul className="mt-3 space-y-1.5">
            {owed.map((d) => (
              <li
                key={d.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-background/70 px-3 py-2 text-sm"
              >
                <span>
                  <span className="font-medium">{d.group?.title ?? t("Group", "ቡድን")}</span>{" "}
                  · {d.field?.name} · {formatMonth(d.period_month)}
                </span>
                <span className="font-semibold">{formatBirr(d.amount)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label={t("Upcoming matches", "መጪ ግጥሚያዎች")}
          value={upcoming.length}
          icon={CalendarDays}
        />
        <StatCard
          label={t("Pending applications", "በመጠባበቅ ላይ ያሉ ማመልከቻዎች")}
          value={pending}
          icon={ClipboardList}
        />
        <StatCard
          label={t("Player rating", "የተጫዋች ደረጃ")}
          value={profile.rating.toFixed(1)}
          icon={Star}
          hint={
            profile.rating_count > 0
              ? t(
                  `From ${profile.rating_count} team-mate review${profile.rating_count > 1 ? "s" : ""}`,
                  `ከ${profile.rating_count} የቡድን አጋር ግምገማ`,
                )
              : t("No reviews yet", "እስካሁን ግምገማ የለም")
          }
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
            <Trophy className="h-5 w-5 text-pitch" />{" "}
            {t("Upcoming matches", "መጪ ግጥሚያዎች")}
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
              "ክፍት ቡድን ይቀላቀሉ እና መጪ ጨዋታዎችዎ እዚህ ይታያሉ",
            )}
            href="/groups"
            cta={t("Browse groups", "ቡድኖችን ይመልከቱ")}
          />
        )}
      </section>

      {/* Payment history */}
      {dues.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-4 flex items-center gap-2 text-xl font-bold">
            <Wallet className="h-5 w-5 text-pitch" />
            {t("Your monthly payments", "ወርሃዊ ክፍያዎችዎ")}
          </h2>
          <Card>
            <CardContent className="p-0">
              <div className="divide-y divide-border">
                {dues.map((d) => (
                  <div
                    key={d.id}
                    className="flex flex-wrap items-center justify-between gap-3 p-4"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold">
                        {d.group?.title ?? t("Group", "ቡድን")}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {d.field?.name} · {formatMonth(d.period_month)} ·{" "}
                        {formatBirr(d.amount)}
                      </p>
                      {d.note && (
                        <p className="mt-1 text-xs text-muted-foreground">{d.note}</p>
                      )}
                    </div>
                    <DuesStatusBadge status={d.status} />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </section>
      )}

      {/* Removed from a squad */}
      {removals.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-4 flex items-center gap-2 text-xl font-bold">
            <UserMinus className="h-5 w-5 text-muted-foreground" />
            {t("Squads you were removed from", "ከተወገዱባቸው ቡድኖች")}
          </h2>
          <div className="space-y-3">
            {removals.map((r, i) => (
              <Card key={r.group?.id ?? i}>
                <CardContent className="p-4">
                  <p className="font-semibold">
                    {r.group?.title ?? t("A group", "አንድ ቡድን")}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {r.group?.field?.name}
                    {r.removed_at && ` · ${formatDateTime(r.removed_at)}`}
                  </p>
                  {r.removal_reason && (
                    <p className="mt-2 rounded-lg bg-muted/60 p-3 text-sm">
                      <span className="font-semibold">{t("Reason", "ምክንያት")}:</span>{" "}
                      {r.removal_reason}
                    </p>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      )}

      {/* Applications */}
      <section className="mt-10">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-xl font-bold">
            <ClipboardList className="h-5 w-5 text-pitch" />{" "}
            {t("Recent applications", "የቅርብ ጊዜ ማመልከቻዎች")}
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
                  <ApplicationStatusBadge status={a.status} />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <EmptyState
            title={t("No applications", "ማመልከቻ የለም")}
            body={t(
              "Apply to a group to see it tracked here.",
              "ቡድን ላይ ያመልክቱ እዚህ ሲከታተል ለማየት",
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
