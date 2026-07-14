"use client";

import Link from "next/link";
import { Users, Building2, Trophy, CalendarClock, ShieldAlert } from "lucide-react";
import { DashboardShell } from "@/components/dashboard-shell";
import { StatCard } from "@/components/stat-card";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { adminNav } from "@/lib/nav";
import {
  getAdminStats,
  profiles,
  fields,
  getGroups,
  getBookings,
} from "@/lib/mock-data";
import { formatBirr, formatDate } from "@/lib/utils";
import { useT } from "@/lib/i18n";

export default function AdminDashboard() {
  const t = useT();
  const stats = getAdminStats();
  const groups = getGroups();
  const bookings = getBookings();

  const roleLabel = (r: string) =>
    r === "admin"
      ? t("admin", "አስተዳዳሪ")
      : r === "field_operator"
        ? t("field operator", "የሜዳ አንቀሳቃሽ")
        : t("player", "ተጫዋች");

  const skillLabel = (s: string) =>
    s === "beginner"
      ? t("beginner", "ጀማሪ")
      : s === "intermediate"
        ? t("intermediate", "መካከለኛ")
        : s === "advanced"
          ? t("advanced", "ከፍተኛ")
          : t("mixed", "ድብልቅ");

  const fieldStatusLabel = (s: string) =>
    s === "active" ? t("active", "ንቁ") : t("inactive", "ቦዝኗል");

  const groupStatusLabel = (s: string) =>
    s === "open"
      ? t("open", "ክፍት")
      : s === "full"
        ? t("full", "ሞልቷል")
        : s === "completed"
          ? t("completed", "ተጠናቋል")
          : t("cancelled", "ተሰርዟል");

  const paymentLabel = (s: string) =>
    s === "paid"
      ? t("paid", "ተከፍሏል")
      : s === "partially_paid"
        ? t("partially paid", "በከፊል ተከፍሏል")
        : t("unpaid", "አልተከፈለም");

  const bookingStatusLabel = (s: string) =>
    s === "approved"
      ? t("approved", "ጸድቋል")
      : s === "completed"
        ? t("completed", "ተጠናቋል")
        : s === "cancelled"
          ? t("cancelled", "ተሰርዟል")
          : t("pending", "በመጠባበቅ ላይ");

  return (
    <DashboardShell
      title={t("Admin dashboard", "የአስተዳዳሪ ዳሽቦርድ")}
      description={t(
        "Platform-wide overview of users, fields, groups, and bookings.",
        "የተጠቃሚዎች፣ ሜዳዎች፣ ቡድኖች እና ቦታ ማስያዣዎች አጠቃላይ እይታ",
      )}
      nav={adminNav}
      allow={["admin"]}
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={t("Total users", "ጠቅላላ ተጠቃሚዎች")} value={stats.users} icon={Users} hint={t(`${stats.players} players · ${stats.operators} operators`, `${stats.players} ተጫዋቾች · ${stats.operators} አንቀሳቃሾች`)} />
        <StatCard label={t("Fields", "ሜዳዎች")} value={stats.fields} icon={Building2} />
        <StatCard label={t("Groups", "ቡድኖች")} value={stats.groups} icon={Trophy} hint={t(`${stats.openGroups} open`, `${stats.openGroups} ክፍት`)} />
        <StatCard label={t("Bookings", "ቦታ ማስያዣዎች")} value={stats.bookings} icon={CalendarClock} />
      </div>

      {stats.pendingReports > 0 && (
        <div className="mt-6 flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
          <ShieldAlert className="h-5 w-5" />
          {t(
            `${stats.pendingReports} player report${stats.pendingReports > 1 ? "s" : ""} pending review.`,
            `${stats.pendingReports} የተጫዋች ሪፖርት ግምገማ በመጠባበቅ ላይ`,
          )}
        </div>
      )}

      {/* Users table */}
      <AdminTable title={t("Users", "ተጠቃሚዎች")} cols={[t("Name", "ስም"), t("Role", "ሚና"), t("Skill", "ክህሎት"), t("Rating", "ደረጃ"), t("Reliability", "ታማኝነት")]}>
        {profiles.map((p) => (
          <tr key={p.id} className="border-t border-border">
            <td className="px-4 py-3 font-medium">{p.full_name}</td>
            <td className="px-4 py-3">
              <Badge variant={p.role === "admin" ? "navy" : "muted"} className="capitalize">
                {roleLabel(p.role)}
              </Badge>
            </td>
            <td className="px-4 py-3 capitalize text-muted-foreground">{skillLabel(p.skill_level)}</td>
            <td className="px-4 py-3">{p.rating.toFixed(1)}</td>
            <td className="px-4 py-3">{p.reliability_score}%</td>
          </tr>
        ))}
      </AdminTable>

      {/* Fields table */}
      <AdminTable title={t("Fields", "ሜዳዎች")} cols={[t("Field", "ሜዳ"), t("Sub-city", "ክፍለ ከተማ"), t("Type", "ዓይነት"), t("Price/hr", "ዋጋ/ሰዓት"), t("Status", "ሁኔታ")]}>
        {fields.map((f) => (
          <tr key={f.id} className="border-t border-border">
            <td className="px-4 py-3 font-medium">
              <Link href={`/fields/${f.id}`} className="hover:text-pitch">{f.name}</Link>
            </td>
            <td className="px-4 py-3 text-muted-foreground">{f.sub_city}</td>
            <td className="px-4 py-3">{f.field_type}</td>
            <td className="px-4 py-3">{formatBirr(f.price_per_hour)}</td>
            <td className="px-4 py-3">
              <Badge variant={f.status === "active" ? "success" : "muted"}>{fieldStatusLabel(f.status)}</Badge>
            </td>
          </tr>
        ))}
      </AdminTable>

      {/* Groups table */}
      <AdminTable title={t("Groups", "ቡድኖች")} cols={[t("Title", "ርዕስ"), t("Field", "ሜዳ"), t("Skill", "ክህሎት"), t("Players", "ተጫዋቾች"), t("Status", "ሁኔታ")]}>
        {groups.map((g) => (
          <tr key={g.id} className="border-t border-border">
            <td className="px-4 py-3 font-medium">
              <Link href={`/groups/${g.id}`} className="hover:text-pitch">{g.title}</Link>
            </td>
            <td className="px-4 py-3 text-muted-foreground">{g.field?.name}</td>
            <td className="px-4 py-3 capitalize">{skillLabel(g.skill_level)}</td>
            <td className="px-4 py-3">{g.current_players}/{g.max_players}</td>
            <td className="px-4 py-3">
              <Badge variant={g.status === "open" ? "success" : "muted"}>{groupStatusLabel(g.status)}</Badge>
            </td>
          </tr>
        ))}
      </AdminTable>

      {/* Bookings table */}
      <AdminTable title={t("Bookings", "ቦታ ማስያዣዎች")} cols={[t("Group", "ቡድን"), t("Field", "ሜዳ"), t("Date", "ቀን"), t("Payment", "ክፍያ"), t("Status", "ሁኔታ")]}>
        {bookings.map((b) => (
          <tr key={b.id} className="border-t border-border">
            <td className="px-4 py-3 font-medium">{b.group?.title}</td>
            <td className="px-4 py-3 text-muted-foreground">{b.field?.name}</td>
            <td className="px-4 py-3">{b.slot ? formatDate(b.slot.date) : "-"}</td>
            <td className="px-4 py-3">
              <Badge
                variant={
                  b.payment_status === "paid"
                    ? "success"
                    : b.payment_status === "partially_paid"
                      ? "warning"
                      : "muted"
                }
              >
                {paymentLabel(b.payment_status)}
              </Badge>
            </td>
            <td className="px-4 py-3">
              <Badge variant={b.status === "approved" ? "success" : b.status === "completed" ? "navy" : "warning"}>
                {bookingStatusLabel(b.status)}
              </Badge>
            </td>
          </tr>
        ))}
      </AdminTable>
    </DashboardShell>
  );
}

function AdminTable({
  title,
  cols,
  children,
}: {
  title: string;
  cols: string[];
  children: React.ReactNode;
}) {
  return (
    <section className="mt-10">
      <h2 className="mb-4 text-xl font-bold">{title}</h2>
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead>
                <tr className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
                  {cols.map((c) => (
                    <th key={c} className="px-4 py-3 font-semibold">{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody>{children}</tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
