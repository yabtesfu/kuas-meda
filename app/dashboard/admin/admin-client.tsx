"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Users,
  Building2,
  ShieldAlert,
  ShieldCheck,
  UserX,
  MapPin,
  ArrowRight,
  AlertCircle,
  Check,
  Plus,
  Search,
  Sun,
  Moon,
  type LucideIcon,
} from "lucide-react";
import { Reveal } from "@/components/reveal";
import { StatCard } from "@/components/stat-card";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { RoleBadge, AccountStatusBadge } from "@/components/status-badges";
import { useT, useLanguage } from "@/lib/i18n";
import { useTheme } from "@/components/theme-provider";
import { useSession } from "@/lib/auth";
import { cn, formatDateTime } from "@/lib/utils";
import type { AdminOverview } from "@/lib/data/admin";

/** "Nathan Feyisa" -> "NF", "Chinklo" -> "C". */
function initialsOf(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w.charAt(0))
    .join("")
    .toUpperCase();
}

/**
 * Admin overview, per the console redesign: search + controls up top, the
 * "Selam, Admin" editorial hero, stat tiles, a "Waiting on you" task card and
 * the newest users on the left — operators, sub-city coverage, and disputes
 * stacked in a sticky rail on the right.
 */
export default function AdminOverviewClient({
  stats,
  recentUsers,
  fieldsBySubCity,
}: AdminOverview) {
  const t = useT();
  const { lang, toggle: toggleLang } = useLanguage();
  const { toggle: toggleTheme } = useTheme();
  const { user: sessionUser } = useSession();
  const [query, setQuery] = useState("");

  const q = query.trim().toLowerCase();
  const users = q
    ? recentUsers.filter((u) => u.full_name.toLowerCase().includes(q))
    : recentUsers;

  return (
    <>
      {/* Console header: search · language · theme · primary CTA ---------- */}
      <header className="mb-8 flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-[220px] max-w-[360px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-[15px] w-[15px] -translate-y-1/2 text-muted-foreground" />
          <Input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("Search users by name...", "ተጠቃሚ በስም ይፈልጉ...")}
            className="pl-9"
          />
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={toggleLang}
            translate="no"
            className="notranslate"
            aria-label={lang === "am" ? "Switch to English" : "ወደ አማርኛ ቀይር"}
          >
            <span
              className={cn(
                "font-bold",
                lang === "en" ? "text-pitch" : "text-muted-foreground",
              )}
            >
              EN
            </span>
            <span className="text-muted-foreground/40">/</span>
            <span
              className={cn(
                "font-ethiopic font-bold",
                lang === "am" ? "text-pitch" : "text-muted-foreground",
              )}
            >
              አማ
            </span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={toggleTheme}
            aria-label={t("Toggle light or dark theme", "ብርሃን ወይም ጨለማ ገጽታ ቀይር")}
          >
            <Sun className="hidden dark:block" />
            <Moon className="dark:hidden" />
          </Button>
          <span aria-hidden className="h-6 w-px bg-border" />
          <Button
            asChild
            className="shadow-[0_10px_22px_-12px_rgba(22,163,74,0.7)]"
          >
            <Link href="/dashboard/admin/fields">
              <Plus />
              {t("Register field", "ሜዳ ያስመዝግቡ")}
            </Link>
          </Button>
        </div>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_336px]">
        {/* ---------------------------------------------------------------- */}
        {/* Left column                                                      */}
        {/* ---------------------------------------------------------------- */}
        <div className="flex min-w-0 flex-col gap-6">
          {/* Editorial hero */}
          <Reveal as="section">
            {lang === "am" ? (
              <h1
                lang="am"
                className="font-ethiopic text-[length:clamp(1.9rem,3vw,2.5rem)] font-normal leading-[1.2]"
              >
                ሰላም አስተዳዳሪ።
                <br />
                ዛሬ ምን ይፈታሉ?
              </h1>
            ) : (
              <>
                <span className="sr-only">
                  Selam, Admin. What will you settle today?
                </span>
                {/* lang="tr" turns the uppercase i into a dotted İ, matching
                    the editorial tier everywhere else on the site. */}
                <h1
                  aria-hidden="true"
                  lang="tr"
                  className="kx-editorial text-[length:clamp(2.1rem,3.2vw,2.8rem)] text-foreground"
                >
                  Selam, Admin.
                  <br />
                  What will you{" "}
                  <span className="kx-editorial__accent">settle</span> today?
                </h1>
              </>
            )}
            <p className="mt-3 max-w-[52ch] text-[0.95rem] text-muted-foreground [text-wrap:pretty]">
              {t(
                "Operators, fields, users, and disputes across Kuas Meda.",
                "በ Kuas Meda ውስጥ ያሉ አንቀሳቃሾች፣ ሜዳዎች፣ ተጠቃሚዎች እና አለመግባባቶች።",
              )}
            </p>
          </Reveal>

          {/* Stat tiles */}
          <Reveal
            as="section"
            delay={60}
            className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(168px,1fr))]"
          >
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
              hint={
                stats.bannedUsers > 0
                  ? t("Blocked from the platform", "ከመድረኩ ታግደዋል")
                  : t("Clean record so far", "እስካሁን ንጹህ መዝገብ")
              }
            />
            <StatCard
              label={t("Open disputes", "ክፍት አለመግባባቶች")}
              value={stats.pendingReports}
              icon={ShieldAlert}
              hint={
                stats.pendingReports > 0
                  ? t("Needs your ruling", "ውሳኔዎን ይጠብቃል")
                  : t("Nothing waiting", "ምንም የለም")
              }
            />
          </Reveal>

          {/* Waiting on you */}
          <Reveal as="section" delay={120}>
            <Card className="overflow-hidden border-amber-500/40">
              <div className="flex items-center gap-2 border-b border-border px-5 py-4">
                <AlertCircle className="h-[18px] w-[18px] shrink-0 text-amber-800 dark:text-amber-300" />
                <h2 className="text-[1.02rem] font-bold">
                  {t("Waiting on you", "እርስዎን በመጠበቅ ላይ")}
                </h2>
              </div>
              <div className="divide-y divide-border">
                {stats.unassignedFields > 0 && (
                  <TaskRow
                    icon={Building2}
                    text={t(
                      `${stats.unassignedFields} field${stats.unassignedFields > 1 ? "s have" : " has"} no operator assigned`,
                      `${stats.unassignedFields} ሜዳ የተመደበ አንቀሳቃሽ የለውም`,
                    )}
                    badge={stats.unassignedFields}
                    cta={t("Assign", "ይመድቡ")}
                    href="/dashboard/admin/fields"
                  />
                )}
                {stats.operators === 0 ? (
                  <TaskRow
                    icon={ShieldCheck}
                    text={t(
                      "No operator logins created yet",
                      "እስካሁን የአንቀሳቃሽ መለያ አልተፈጠረም",
                    )}
                    cta={t("Create operator", "አንቀሳቃሽ ይፍጠሩ")}
                    href="/dashboard/admin/operators"
                  />
                ) : stats.pendingOperators > 0 ? (
                  <TaskRow
                    icon={ShieldCheck}
                    text={t(
                      `${stats.pendingOperators} operator${stats.pendingOperators > 1 ? "s are" : " is"} waiting for your approval`,
                      `${stats.pendingOperators} አንቀሳቃሽ ማጽደቅዎን በመጠበቅ ላይ ነው`,
                    )}
                    badge={stats.pendingOperators}
                    cta={t("Review", "ይገምግሙ")}
                    href="/dashboard/admin/operators"
                  />
                ) : null}
                {stats.pendingReports > 0 ? (
                  <TaskRow
                    icon={ShieldAlert}
                    tone="danger"
                    text={t(
                      `${stats.pendingReports} dispute${stats.pendingReports > 1 ? "s" : ""} open and unresolved`,
                      `${stats.pendingReports} አለመግባባት ክፍት ሆኖ አልተፈታም`,
                    )}
                    badge={stats.pendingReports}
                    cta={t("Investigate", "ይመርምሩ")}
                    href="/dashboard/admin/reports"
                  />
                ) : (
                  <div className="flex items-center gap-[0.65rem] px-5 py-3 text-[0.85rem] text-muted-foreground">
                    <Check className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-300" />
                    <span>
                      {t("Disputes queue is clear", "የአለመግባባት ወረፋ ባዶ ነው")}
                    </span>
                  </div>
                )}
              </div>
            </Card>
          </Reveal>

          {/* Newest users */}
          <Reveal as="section" delay={180}>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-[1.15rem] font-bold">
                {t("Newest users", "አዲስ ተጠቃሚዎች")}
              </h2>
              <Button asChild variant="link" size="sm">
                <Link href="/dashboard/admin/users">
                  {t("All users", "ሁሉም ተጠቃሚዎች")} <ArrowRight />
                </Link>
              </Button>
            </div>
            <Card className="overflow-hidden">
              {users.length > 0 ? (
                <div className="divide-y divide-border">
                  {users.map((u) => (
                    <div
                      key={u.id}
                      className="flex flex-wrap items-center gap-3 px-5 py-3"
                    >
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[rgba(34,197,94,0.12)] text-xs font-bold tracking-wide text-pitch">
                        {initialsOf(u.full_name)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">
                          {u.full_name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {t("Joined", "የተቀላቀለው")} {formatDateTime(u.created_at)}
                        </p>
                      </div>
                      {sessionUser?.id === u.id && (
                        <span className="whitespace-nowrap text-xs text-muted-foreground">
                          {t("This is you", "ይህ እርስዎ ነዎት")}
                        </span>
                      )}
                      <RoleBadge role={u.role} />
                      <AccountStatusBadge status={u.account_status} />
                    </div>
                  ))}
                </div>
              ) : (
                <p className="p-6 text-center text-sm text-muted-foreground">
                  {q
                    ? t(
                        "No users match your search.",
                        "ከፍለጋዎ ጋር የሚዛመድ ተጠቃሚ የለም።",
                      )
                    : t("No users yet.", "እስካሁን ተጠቃሚ የለም።")}
                </p>
              )}
            </Card>
          </Reveal>
        </div>

        {/* ---------------------------------------------------------------- */}
        {/* Right rail                                                       */}
        {/* ---------------------------------------------------------------- */}
        <aside className="grid gap-5 lg:sticky lg:top-6">
          {/* Field operators */}
          <Reveal delay={80}>
            <Card className="overflow-hidden">
              <div className="flex items-center gap-2 border-b border-border px-5 py-4">
                <h2 className="flex-1 text-base font-bold">
                  {t("Field operators", "የሜዳ አንቀሳቃሾች")}
                </h2>
                <Badge variant="muted">{stats.operators}</Badge>
              </div>
              <div className="px-5 pb-5 pt-4">
                <p className="mb-4 text-xs text-muted-foreground [text-wrap:pretty]">
                  {t(
                    "Operators never sign up: you create their login here, approve them, then assign their fields.",
                    "አንቀሳቃሾች ራሳቸው አይመዘገቡም፣ መለያቸውን እዚህ ይፈጥራሉ፣ ያጸድቃሉ፣ ከዚያም ሜዳዎቻቸውን ይመድባሉ።",
                  )}
                </p>
                {stats.operators === 0 ? (
                  <div className="rounded-xl border border-dashed border-border px-4 py-5 text-center">
                    <p className="text-sm font-semibold">
                      {t("No field operators yet", "እስካሁን የሜዳ አንቀሳቃሽ የለም")}
                    </p>
                    <p className="mb-4 mt-1 text-xs text-muted-foreground">
                      {t(
                        "Create the first operator login, then assign a field.",
                        "የመጀመሪያውን የአንቀሳቃሽ መለያ ይፍጠሩ፣ ከዚያም ሜዳ ይመድቡ።",
                      )}
                    </p>
                    <Button
                      asChild
                      size="sm"
                      className="shadow-[0_10px_22px_-12px_rgba(22,163,74,0.7)]"
                    >
                      <Link href="/dashboard/admin/operators">
                        <Plus />
                        {t("Create operator", "አንቀሳቃሽ ይፍጠሩ")}
                      </Link>
                    </Button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold">
                        {t(
                          `${stats.operators} operator login${stats.operators > 1 ? "s" : ""}`,
                          `${stats.operators} የአንቀሳቃሽ መለያ`,
                        )}
                      </p>
                      {stats.pendingOperators > 0 && (
                        <Badge variant="warning" className="mt-1.5">
                          {t(
                            `${stats.pendingOperators} pending approval`,
                            `${stats.pendingOperators} ማጽደቅ በመጠበቅ ላይ`,
                          )}
                        </Badge>
                      )}
                    </div>
                    <Button asChild variant="outline" size="sm">
                      <Link href="/dashboard/admin/operators">
                        {t("Manage", "ያስተዳድሩ")} <ArrowRight />
                      </Link>
                    </Button>
                  </div>
                )}
              </div>
            </Card>
          </Reveal>

          {/* Coverage by sub-city */}
          <Reveal delay={160}>
            <Card className="overflow-hidden">
              <div className="flex items-center gap-2 border-b border-border px-5 py-4">
                <MapPin className="h-4 w-4 shrink-0 text-pitch" />
                <h2 className="text-base font-bold">
                  {t("Coverage by sub-city", "በክፍለ ከተማ ሽፋን")}
                </h2>
              </div>
              {fieldsBySubCity.length > 0 ? (
                <div className="grid gap-[1.1rem] px-5 py-[1.1rem]">
                  {fieldsBySubCity.map((row) => (
                    <div key={row.sub_city}>
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="text-sm font-semibold">{row.sub_city}</p>
                        <span className="text-xs text-muted-foreground">
                          {t(
                            `${row.available} of ${row.total} available`,
                            `ከ${row.total} ውስጥ ${row.available} ክፍት`,
                          )}
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-emerald-700 dark:bg-emerald-300"
                          style={{
                            width: `${row.total > 0 ? Math.round((row.available / row.total) * 100) : 0}%`,
                          }}
                        />
                      </div>
                      {row.unassigned > 0 && (
                        <Badge variant="warning" className="mt-2">
                          {t(
                            `${row.unassigned} unassigned`,
                            `${row.unassigned} አልተመደበም`,
                          )}
                        </Badge>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="px-5 py-5 text-sm text-muted-foreground">
                  {t(
                    "No fields registered yet.",
                    "እስካሁን የተመዘገበ ሜዳ የለም።",
                  )}
                </p>
              )}
              <div className="border-t border-border px-3.5 py-2.5">
                <Button asChild variant="link" size="sm">
                  <Link href="/dashboard/admin/fields">
                    {t("All fields", "ሁሉም ሜዳዎች")} <ArrowRight />
                  </Link>
                </Button>
              </div>
            </Card>
          </Reveal>

          {/* Disputes */}
          <Reveal delay={240}>
            <Card className="overflow-hidden">
              <div className="flex items-center gap-2 border-b border-border px-5 py-4">
                <ShieldAlert className="h-4 w-4 shrink-0 text-muted-foreground" />
                <h2 className="flex-1 text-base font-bold">
                  {t("Disputes", "አለመግባባቶች")}
                </h2>
                {stats.pendingReports === 0 ? (
                  <Badge variant="success">{t("Queue clear", "ወረፋ ባዶ")}</Badge>
                ) : (
                  <Badge variant="danger">
                    {t(`${stats.pendingReports} open`, `${stats.pendingReports} ክፍት`)}
                  </Badge>
                )}
              </div>
              <div className="px-5 pb-5 pt-4">
                <p className="text-[0.95rem] font-bold">
                  {t(
                    `${stats.pendingReports} open · ${stats.closedReports} closed`,
                    `${stats.pendingReports} ክፍት · ${stats.closedReports} ዝግ`,
                  )}
                </p>
                <p className="mt-1 text-xs text-muted-foreground [text-wrap:pretty]">
                  {t(
                    "Reports from players and escalations from field operators land here.",
                    "ከተጫዋቾች የሚመጡ ሪፖርቶች እና ከሜዳ አንቀሳቃሾች የሚመጡ ጉዳዮች እዚህ ይደርሳሉ።",
                  )}
                </p>
              </div>
            </Card>
          </Reveal>
        </aside>
      </div>
    </>
  );
}

/** One actionable line inside the "Waiting on you" card. */
function TaskRow({
  icon: Icon,
  text,
  badge,
  cta,
  href,
  tone = "warning",
}: {
  icon: LucideIcon;
  text: string;
  badge?: number;
  cta: string;
  href: string;
  tone?: "warning" | "danger";
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
      <span className="flex min-w-0 items-center gap-[0.65rem] text-sm font-medium">
        <Icon
          className={cn(
            "h-4 w-4 shrink-0",
            tone === "danger"
              ? "text-red-600 dark:text-red-300"
              : "text-muted-foreground",
          )}
        />
        <span>{text}</span>
        {badge != null && (
          <Badge variant={tone === "danger" ? "danger" : "warning"}>
            {badge}
          </Badge>
        )}
      </span>
      <Button asChild variant="outline" size="sm">
        <Link href={href}>
          {cta} <ArrowRight />
        </Link>
      </Button>
    </div>
  );
}
