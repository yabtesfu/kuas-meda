"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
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
  ChevronRight,
  Plus,
  Search,
  Sun,
  Moon,
  type LucideIcon,
} from "lucide-react";
import { Reveal } from "@/components/reveal";
import { StatCard } from "@/components/stat-card";
import { CountUp } from "@/components/count-up";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { RoleBadge, AccountStatusBadge } from "@/components/status-badges";
import { useT, useLanguage } from "@/lib/i18n";
import { useTheme } from "@/components/theme-provider";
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
 * Admin overview, per the console redesign: controls up top, the "Selam,
 * Admin" editorial hero, four clickable stat tiles that count up, a "Waiting
 * on you" task card and the newest users (with their own search — users are
 * all it filters) on the left; operators, sub-city coverage, and disputes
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
  const [query, setQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);

  // "/" jumps to the user search from anywhere on the page.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
      e.preventDefault();
      searchRef.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const q = query.trim().toLowerCase();
  const users = q
    ? recentUsers.filter((u) => u.full_name.toLowerCase().includes(q))
    : recentUsers;

  return (
    <>
      {/* Console header: language · theme · primary CTA. (The mobile app bar
          already carries language/theme below lg, so they're desktop-only.) */}
      <header className="mb-8 flex flex-wrap items-center justify-end gap-2.5">
        <div className="hidden items-center gap-2 lg:flex">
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
        </div>
        <Button
          asChild
          className="shadow-[0_10px_22px_-12px_rgba(22,163,74,0.7)]"
        >
          <Link href="/dashboard/admin/fields">
            <Plus />
            {t("Register field", "ሜዳ ያስመዝግቡ")}
          </Link>
        </Button>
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
                  {/* The accent's default #22c55e was tuned for dark canvases;
                      on the light mist canvas it fails contrast, so force the
                      darker pitch there (same trick the About page uses). */}
                  <span className="kx-editorial__accent text-pitch dark:text-pitch-light">
                    settle
                  </span>{" "}
                  today?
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

          {/* Stat tiles: each one is a door into its own screen. */}
          <Reveal
            as="section"
            delay={60}
            className="reveal-pop grid gap-3 sm:gap-4 [grid-template-columns:repeat(auto-fit,minmax(150px,1fr))]"
          >
            <StatLink
              href="/dashboard/admin/users"
              label={t("Total users", "ጠቅላላ ተጠቃሚዎች")}
              value={stats.users}
              icon={Users}
              hint={t(
                `${stats.players} players · ${stats.operators} operators`,
                `${stats.players} ተጫዋቾች · ${stats.operators} አንቀሳቃሾች`,
              )}
            />
            <StatLink
              href="/dashboard/admin/fields"
              label={t("Fields", "ሜዳዎች")}
              value={stats.fields}
              icon={Building2}
              hint={t(
                `${stats.availableFields} available · ${stats.downFields} down`,
                `${stats.availableFields} ክፍት · ${stats.downFields} ዝግ`,
              )}
            />
            <StatLink
              href="/dashboard/admin/users?status=banned"
              label={t("Banned accounts", "የታገዱ መለያዎች")}
              value={stats.bannedUsers}
              icon={UserX}
              hint={
                stats.bannedUsers > 0
                  ? t("See who, and why", "እነማን እና ለምን እንደሆነ ይመልከቱ")
                  : t("Clean record so far", "እስካሁን ንጹህ መዝገብ")
              }
            />
            <StatLink
              href="/dashboard/admin/reports"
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
          <Reveal as="section" delay={120} className="reveal-pop">
            <Card className="admin-card overflow-hidden border-amber-500/40">
              <div className="flex items-center gap-2 border-b border-border px-4 py-4 sm:px-5">
                <AlertCircle className="admin-card__icon h-[18px] w-[18px] shrink-0 text-amber-800 dark:text-amber-300" />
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
                  <div className="flex items-center gap-[0.65rem] px-4 py-3 text-[0.85rem] text-muted-foreground sm:px-5">
                    <Check className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-300" />
                    <span>
                      {t("Disputes queue is clear", "የአለመግባባት ወረፋ ባዶ ነው")}
                    </span>
                  </div>
                )}
              </div>
            </Card>
          </Reveal>

          {/* Newest users — the search lives here: users are all it filters. */}
          <Reveal as="section" delay={180} className="reveal-pop">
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
            <Card className="admin-card overflow-hidden">
              <div className="border-b border-border p-3">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-[15px] w-[15px] -translate-y-1/2 text-muted-foreground" />
                  <Input
                    ref={searchRef}
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={t(
                      "Search the newest users...",
                      "አዲስ ተጠቃሚዎችን ይፈልጉ...",
                    )}
                    className="pl-9"
                    aria-label={t(
                      "Search the newest users",
                      "አዲስ ተጠቃሚዎችን ይፈልጉ",
                    )}
                  />
                  <kbd
                    aria-hidden
                    className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded border border-border bg-muted px-1.5 text-[0.68rem] text-muted-foreground sm:block"
                  >
                    /
                  </kbd>
                </div>
              </div>
              {users.length > 0 ? (
                <div className="divide-y divide-border">
                  {users.map((u, i) => (
                    <Link
                      key={u.id}
                      href={`/dashboard/admin/users/${u.id}`}
                      style={{ animationDelay: `${i * 45}ms` }}
                      className="admin-row-in admin-listrow group grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 px-4 py-3 hover:bg-muted/50 sm:grid-cols-[auto_minmax(0,1fr)_auto_auto] sm:px-5"
                    >
                      {u.avatar_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={u.avatar_url}
                          alt=""
                          className="col-start-1 row-start-1 row-span-2 h-9 w-9 shrink-0 rounded-full object-cover sm:row-span-1"
                        />
                      ) : (
                        <span className="col-start-1 row-start-1 row-span-2 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[rgba(34,197,94,0.12)] text-xs font-bold tracking-wide text-pitch sm:row-span-1">
                          {initialsOf(u.full_name)}
                        </span>
                      )}
                      <div className="col-start-2 row-start-1 min-w-0">
                        <p className="truncate text-sm font-semibold">
                          {u.full_name}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {t("Joined", "የተቀላቀለው")} {formatDateTime(u.created_at)}
                        </p>
                      </div>
                      {/* Badges ride under the name on phones, inline from sm up. */}
                      <div className="col-start-2 row-start-2 flex flex-wrap items-center gap-1.5 sm:col-start-3 sm:row-start-1">
                        <RoleBadge role={u.role} />
                        <AccountStatusBadge status={u.account_status} />
                      </div>
                      <ChevronRight className="col-start-3 row-start-1 row-span-2 h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 sm:col-start-4 sm:row-span-1" />
                    </Link>
                  ))}
                </div>
              ) : q ? (
                // This box only holds the newest signups — a miss here is NOT
                // "this user doesn't exist", so hand the query to the full
                // search rather than dead-ending.
                <div className="p-6 text-center">
                  <p className="text-sm text-muted-foreground">
                    {t(
                      "No matches among the newest users.",
                      "ከአዲስ ተጠቃሚዎች መካከል የሚዛመድ የለም።",
                    )}
                  </p>
                  <Button asChild variant="link" size="sm" className="mt-1">
                    <Link
                      href={`/dashboard/admin/users?q=${encodeURIComponent(query.trim())}`}
                    >
                      {t("Search all users instead", "በምትኩ ሁሉንም ተጠቃሚዎች ይፈልጉ")}{" "}
                      <ArrowRight />
                    </Link>
                  </Button>
                </div>
              ) : (
                <p className="p-6 text-center text-sm text-muted-foreground">
                  {t("No users yet.", "እስካሁን ተጠቃሚ የለም።")}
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
          <Reveal delay={80} className="reveal-pop">
            <Card className="admin-card overflow-hidden">
              <div className="flex items-center gap-2 border-b border-border px-4 py-4 sm:px-5">
                <h2 className="flex-1 text-base font-bold">
                  {t("Field operators", "የሜዳ አንቀሳቃሾች")}
                </h2>
                <Badge variant="muted">{stats.operators}</Badge>
              </div>
              <div className="px-4 pb-5 pt-4 sm:px-5">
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
                  <>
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
                    {/* Creating more operators stays one click away even once
                        the first one exists. */}
                    <Button
                      asChild
                      size="sm"
                      className="mt-3 w-full shadow-[0_10px_22px_-12px_rgba(22,163,74,0.7)]"
                    >
                      <Link href="/dashboard/admin/operators">
                        <Plus />
                        {t("Create operator", "አንቀሳቃሽ ይፍጠሩ")}
                      </Link>
                    </Button>
                  </>
                )}
              </div>
            </Card>
          </Reveal>

          {/* Coverage by sub-city */}
          <Reveal delay={160} className="reveal-pop">
            <Card className="admin-card overflow-hidden">
              <div className="flex items-center gap-2 border-b border-border px-4 py-4 sm:px-5">
                <MapPin className="admin-card__icon h-4 w-4 shrink-0 text-pitch" />
                <h2 className="text-base font-bold">
                  {t("Coverage by sub city", "በክፍለ ከተማ ሽፋን")}
                </h2>
              </div>
              {fieldsBySubCity.length > 0 ? (
                <div className="grid gap-[1.1rem] px-4 py-[1.1rem] sm:px-5">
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
                          className="admin-bar-fill h-full rounded-full bg-emerald-700 dark:bg-emerald-300"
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
                <p className="px-4 py-5 text-sm text-muted-foreground sm:px-5">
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
          <Reveal delay={240} className="reveal-pop">
            <Card className="admin-card overflow-hidden">
              <div className="flex items-center gap-2 border-b border-border px-4 py-4 sm:px-5">
                <ShieldAlert className="admin-card__icon h-4 w-4 shrink-0 text-muted-foreground" />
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
              <div className="px-4 pb-5 pt-4 sm:px-5">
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

/** A stat tile that is also a link to its own screen; the value counts up. */
function StatLink({
  href,
  label,
  value,
  icon,
  hint,
}: {
  href: string;
  label: string;
  value: number;
  icon: LucideIcon;
  hint?: string;
}) {
  return (
    <Link
      href={href}
      className="group block rounded-2xl outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-pitch focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      <StatCard
        label={label}
        value={<CountUp value={value} />}
        icon={icon}
        hint={hint}
        className="h-full transition-shadow group-hover:shadow-[0_12px_30px_-12px_rgba(11,18,32,0.25)]"
      />
    </Link>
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
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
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
