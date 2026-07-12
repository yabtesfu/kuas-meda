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

export default function AdminDashboard() {
  const stats = getAdminStats();
  const groups = getGroups();
  const bookings = getBookings();

  return (
    <DashboardShell
      title="Admin dashboard"
      description="Platform-wide overview of users, fields, groups, and bookings."
      nav={adminNav}
      allow={["admin"]}
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total users" value={stats.users} icon={Users} hint={`${stats.players} players · ${stats.operators} operators`} />
        <StatCard label="Fields" value={stats.fields} icon={Building2} />
        <StatCard label="Groups" value={stats.groups} icon={Trophy} hint={`${stats.openGroups} open`} />
        <StatCard label="Bookings" value={stats.bookings} icon={CalendarClock} />
      </div>

      {stats.pendingReports > 0 && (
        <div className="mt-6 flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          <ShieldAlert className="h-5 w-5" />
          {stats.pendingReports} player report{stats.pendingReports > 1 ? "s" : ""} pending review.
        </div>
      )}

      {/* Users table */}
      <AdminTable title="Users" cols={["Name", "Role", "Skill", "Rating", "Reliability"]}>
        {profiles.map((p) => (
          <tr key={p.id} className="border-t border-border">
            <td className="px-4 py-3 font-medium">{p.full_name}</td>
            <td className="px-4 py-3">
              <Badge variant={p.role === "admin" ? "navy" : "muted"} className="capitalize">
                {p.role.replace("_", " ")}
              </Badge>
            </td>
            <td className="px-4 py-3 capitalize text-muted-foreground">{p.skill_level}</td>
            <td className="px-4 py-3">{p.rating.toFixed(1)}</td>
            <td className="px-4 py-3">{p.reliability_score}%</td>
          </tr>
        ))}
      </AdminTable>

      {/* Fields table */}
      <AdminTable title="Fields" cols={["Field", "Sub-city", "Type", "Price/hr", "Status"]}>
        {fields.map((f) => (
          <tr key={f.id} className="border-t border-border">
            <td className="px-4 py-3 font-medium">
              <Link href={`/fields/${f.id}`} className="hover:text-pitch">{f.name}</Link>
            </td>
            <td className="px-4 py-3 text-muted-foreground">{f.sub_city}</td>
            <td className="px-4 py-3">{f.field_type}</td>
            <td className="px-4 py-3">{formatBirr(f.price_per_hour)}</td>
            <td className="px-4 py-3">
              <Badge variant={f.status === "active" ? "success" : "muted"}>{f.status}</Badge>
            </td>
          </tr>
        ))}
      </AdminTable>

      {/* Groups table */}
      <AdminTable title="Groups" cols={["Title", "Field", "Skill", "Players", "Status"]}>
        {groups.map((g) => (
          <tr key={g.id} className="border-t border-border">
            <td className="px-4 py-3 font-medium">
              <Link href={`/groups/${g.id}`} className="hover:text-pitch">{g.title}</Link>
            </td>
            <td className="px-4 py-3 text-muted-foreground">{g.field?.name}</td>
            <td className="px-4 py-3 capitalize">{g.skill_level}</td>
            <td className="px-4 py-3">{g.current_players}/{g.max_players}</td>
            <td className="px-4 py-3">
              <Badge variant={g.status === "open" ? "success" : "muted"}>{g.status}</Badge>
            </td>
          </tr>
        ))}
      </AdminTable>

      {/* Bookings table */}
      <AdminTable title="Bookings" cols={["Group", "Field", "Date", "Payment", "Status"]}>
        {bookings.map((b) => (
          <tr key={b.id} className="border-t border-border">
            <td className="px-4 py-3 font-medium">{b.group?.title}</td>
            <td className="px-4 py-3 text-muted-foreground">{b.field?.name}</td>
            <td className="px-4 py-3">{b.slot ? formatDate(b.slot.date) : "—"}</td>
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
                {b.payment_status.replace("_", " ")}
              </Badge>
            </td>
            <td className="px-4 py-3">
              <Badge variant={b.status === "approved" ? "success" : b.status === "completed" ? "navy" : "warning"}>
                {b.status}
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
