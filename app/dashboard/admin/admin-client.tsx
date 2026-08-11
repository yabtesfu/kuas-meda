"use client";

import Link from "next/link";
import {
  Users,
  Building2,
  ShieldAlert,
  ShieldCheck,
  MapPin,
  ArrowRight,
  UserX,
  Wrench,
  Trophy,
  Wallet,
} from "lucide-react";
import { DashboardShell } from "@/components/dashboard-shell";
import { StatCard } from "@/components/stat-card";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { RoleBadge, AccountStatusBadge } from "@/components/status-badges";
import { Badge } from "@/components/ui/badge";
import { adminNav } from "@/lib/nav";
import { useT } from "@/lib/i18n";
import { formatDateTime, formatDate, formatBirr } from "@/lib/utils";
import type { AdminOverview } from "@/lib/data/admin";
import type { BookingWithRelations, GroupWithRelations } from "@/types/database";

export default function AdminOverviewClient({
  stats,
  recentUsers,
  recentReports,
  fieldsBySubCity,
  groups,
  bookings,
}: AdminOverview & {
  groups: GroupWithRelations[];
  bookings: BookingWithRelations[];
}) {
  const t = useT();

  return (
    <DashboardShell
      title={t("Admin dashboard", "የአስተዳዳሪ ዳሽቦርድ")}
      description={t(
        "Operators, fields, users, and disputes across Kuas Meda.",
        "በ Kuas Meda ውስጥ ያሉ አንቀሳቃሾች፣ ሜዳዎች፣ ተጠቃሚዎች እና አለመግባባቶች።",
      )}
      nav={adminNav}
      allow={["admin"]}
    >
      {/* Things that need the admin right now -------------------------- */}
      {(stats.pendingOperators > 0 ||
        stats.pendingReports > 0 ||
        stats.unassignedFields > 0) && (
        <div className="mb-8 grid gap-3">
          {stats.pendingOperators > 0 && (
            <ActionBanner
              tone="warning"
              icon={ShieldCheck}
              href="/dashboard/admin/operators"
              text={t(
                `${stats.pendingOperators} field operator${stats.pendingOperators > 1 ? "s are" : " is"} waiting for your approval.`,
                `${stats.pendingOperators} የሜዳ አንቀሳቃሽ ማጽደቅዎን በመጠበቅ ላይ ነው።`,
              )}
              cta={t("Review", "ይገምግሙ")}
            />
          )}
          {stats.pendingReports > 0 && (
            <ActionBanner
              tone="danger"
              icon={ShieldAlert}
              href="/dashboard/admin/reports"
              text={t(
                `${stats.pendingReports} dispute${stats.pendingReports > 1 ? "s" : ""} open and unresolved.`,
                `${stats.pendingReports} አለመግባባት ክፍት ሆኖ አልተፈታም።`,
              )}
              cta={t("Investigate", "ይመርምሩ")}
            />
          )}
          {stats.unassignedFields > 0 && (
            <ActionBanner
              tone="muted"
              icon={Building2}
              href="/dashboard/admin/fields"
              text={t(
                `${stats.unassignedFields} field${stats.unassignedFields > 1 ? "s have" : " has"} no operator assigned.`,
                `${stats.unassignedFields} ሜዳ የተመደበ አንቀሳቃሽ የለውም።`,
              )}
              cta={t("Assign", "ይመድቡ")}
            />
          )}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label={t("Total users", "ጠቅላላ ተጠቃሚዎች")}
          value={stats.users}
          icon={Users}
          hint={t(
            `${stats.players} players · ${stats.operators} operators`,
            `${stats.players} ተጫዋቾች · ${stats.operators} አንቀሳቃሾች`,
          )}
        />
        <StatCard
          label={t("Fields", "ሜዳዎች")}
          value={stats.fields}
          icon={Building2}
          hint={t(
            `${stats.availableFields} available · ${stats.downFields} down`,
            `${stats.availableFields} ክፍት · ${stats.downFields} ዝግ`,
          )}
        />
        <StatCard
          label={t("Banned accounts", "የታገዱ መለያዎች")}
          value={stats.bannedUsers}
          icon={UserX}
        />
        <StatCard
          label={t("Open disputes", "ክፍት አለመግባባቶች")}
          value={stats.pendingReports}
          icon={ShieldAlert}
        />
      </div>

      {/* Fields per sub-city ------------------------------------------ */}
      <section className="mt-10">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-xl font-bold">
            <MapPin className="h-5 w-5 text-pitch" />
            {t("Coverage by sub-city", "በክፍለ ከተማ ሽፋን")}
          </h2>
          <Button asChild variant="ghost" size="sm">
            <Link href="/dashboard/admin/fields">
              {t("All fields", "ሁሉም ሜዳዎች")} <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
        {fieldsBySubCity.length > 0 ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {fieldsBySubCity.map((row) => (
              <Card key={row.sub_city}>
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <p className="font-bold">{row.sub_city}</p>
                    <p className="text-sm text-muted-foreground">
                      {t(
                        `${row.available} of ${row.total} available`,
                        `ከ${row.total} ውስጥ ${row.available} ክፍት`,
                      )}
                    </p>
                  </div>
                  {row.available < row.total && (
                    <Wrench className="h-4 w-4 text-amber-500" />
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <Empty
            text={t(
              "No fields registered yet. Register the first one from the Fields screen.",
              "እስካሁን የተመዘገበ ሜዳ የለም። የመጀመሪያውን ከሜዳዎች ገጽ ያስመዝግቡ።",
            )}
          />
        )}
      </section>

      {/* Newest users ------------------------------------------------- */}
      <section className="mt-10">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold">{t("Newest users", "አዲስ ተጠቃሚዎች")}</h2>
          <Button asChild variant="ghost" size="sm">
            <Link href="/dashboard/admin/users">
              {t("All users", "ሁሉም ተጠቃሚዎች")} <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
        <Card>
          <CardContent className="p-0">
            {recentUsers.length > 0 ? (
              <div className="divide-y divide-border">
                {recentUsers.map((u) => (
                  <div
                    key={u.id}
                    className="flex flex-wrap items-center justify-between gap-3 p-4"
                  >
                    <div>
                      <p className="font-semibold">{u.full_name}</p>
                      <p className="text-xs text-muted-foreground">
                        {t("Joined", "የተቀላቀለው")} {formatDateTime(u.created_at)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <RoleBadge role={u.role} />
                      <AccountStatusBadge status={u.account_status} />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="p-6 text-sm text-muted-foreground">
                {t("No users yet.", "እስካሁን ተጠቃሚ የለም።")}
              </p>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Group & booking activity -------------------------------------- */}
      <section className="mt-10 grid gap-6 lg:grid-cols-2">
        <div>
          <h2 className="mb-4 flex items-center gap-2 text-xl font-bold">
            <Trophy className="h-5 w-5 text-pitch" />
            {t("Recent groups", "የቅርብ ጊዜ ቡድኖች")}
          </h2>
          <Card>
            <CardContent className="p-0">
              {groups.length > 0 ? (
                <div className="max-h-80 divide-y divide-border overflow-y-auto">
                  {groups.map((g) => (
                    <div key={g.id} className="flex items-center justify-between gap-3 p-4">
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{g.title}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {g.field?.name} · {g.current_players}/{g.max_players}{" "}
                          {t("players", "ተጫዋቾች")}
                        </p>
                      </div>
                      <Badge variant={g.status === "open" ? "success" : "muted"}>
                        {g.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="p-6 text-sm text-muted-foreground">
                  {t("No groups yet.", "እስካሁን ቡድን የለም።")}
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        <div>
          <h2 className="mb-4 flex items-center gap-2 text-xl font-bold">
            <Wallet className="h-5 w-5 text-pitch" />
            {t("Recent bookings", "የቅርብ ጊዜ ማስያዣዎች")}
          </h2>
          <Card>
            <CardContent className="p-0">
              {bookings.length > 0 ? (
                <div className="max-h-80 divide-y divide-border overflow-y-auto">
                  {bookings.map((b) => (
                    <div key={b.id} className="flex items-center justify-between gap-3 p-4">
                      <div className="min-w-0">
                        <p className="truncate font-semibold">
                          {b.group?.title ?? b.field?.name ?? t("Booking", "ማስያዣ")}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {b.field?.name}
                          {b.slot && ` · ${formatDate(b.slot.date)}`}
                          {b.slot && ` · ${formatBirr(b.slot.price)}`}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <Badge
                          variant={
                            b.payment_status === "paid"
                              ? "success"
                              : b.payment_status === "partially_paid"
                                ? "warning"
                                : "danger"
                          }
                        >
                          {b.payment_status === "paid"
                            ? t("Paid", "ተከፍሏል")
                            : b.payment_status === "partially_paid"
                              ? t("Part", "በከፊል")
                              : t("Unpaid", "አልተከፈለም")}
                        </Badge>
                        <Badge
                          variant={
                            b.status === "approved"
                              ? "success"
                              : b.status === "cancelled"
                                ? "danger"
                                : "warning"
                          }
                        >
                          {b.status}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="p-6 text-sm text-muted-foreground">
                  {t("No bookings yet.", "እስካሁን ማስያዣ የለም።")}
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Open disputes ------------------------------------------------ */}
      {recentReports.length > 0 && (
        <section className="mt-10">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-xl font-bold">
              <ShieldAlert className="h-5 w-5 text-red-500" />
              {t("Waiting on you", "እርስዎን በመጠበቅ ላይ")}
            </h2>
            <Button asChild variant="ghost" size="sm">
              <Link href="/dashboard/admin/reports">
                {t("All disputes", "ሁሉም አለመግባባቶች")} <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
          <div className="space-y-3">
            {recentReports.map((r) => (
              <Card key={r.id}>
                <CardContent className="p-4">
                  <p className="font-semibold">{r.reason}</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {t("Filed by", "ያቀረበው")} {r.reporter?.full_name ?? t("Unknown", "አይታወቅም")} ·{" "}
                    {t("about", "ስለ")}{" "}
                    {r.target_type === "operator"
                      ? (r.reported_operator?.full_name ?? t("an operator", "አንድ አንቀሳቃሽ"))
                      : (r.reported_player?.full_name ?? t("a player", "አንድ ተጫዋች"))}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      )}
    </DashboardShell>
  );
}

function ActionBanner({
  tone,
  icon: Icon,
  text,
  href,
  cta,
}: {
  tone: "warning" | "danger" | "muted";
  icon: typeof ShieldAlert;
  text: string;
  href: string;
  cta: string;
}) {
  const toneClass =
    tone === "danger"
      ? "border-red-200 bg-red-50 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
      : tone === "warning"
        ? "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300"
        : "border-border bg-muted/60 text-foreground";

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 text-sm ${toneClass}`}
    >
      <span className="flex items-center gap-3 font-medium">
        <Icon className="h-5 w-5 shrink-0" />
        {text}
      </span>
      <Button asChild size="sm" variant="outline">
        <Link href={href}>{cta}</Link>
      </Button>
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
      {text}
    </div>
  );
}
