"use client";

import Link from "next/link";
import { useState } from "react";
import { ClipboardList, MapPin, CalendarClock } from "lucide-react";
import { DashboardShell } from "@/components/dashboard-shell";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { playerNav } from "@/lib/nav";
import { getApplicationsForPlayer, DEMO_USERS } from "@/lib/mock-data";
import { formatDate, formatTimeRange } from "@/lib/utils";
import type { ApplicationStatus } from "@/types/database";

export default function ApplicationsPage() {
  const playerId = DEMO_USERS.player.id;
  const [apps, setApps] = useState(() => getApplicationsForPlayer(playerId));

  function withdraw(id: string) {
    setApps((prev) => prev.filter((a) => a.id !== id));
  }

  const statusVariant: Record<ApplicationStatus, "success" | "danger" | "warning"> = {
    accepted: "success",
    rejected: "danger",
    pending: "warning",
  };

  return (
    <DashboardShell
      title="My applications"
      description="Track the groups you've applied to join."
      nav={playerNav}
      allow={["player"]}
    >
      {apps.length > 0 ? (
        <div className="space-y-4">
          {apps.map((a) => (
            <Card key={a.id}>
              <CardContent className="flex flex-wrap items-start justify-between gap-4 p-5">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/groups/${a.group_id}`}
                      className="text-lg font-bold hover:text-pitch"
                    >
                      {a.group?.title}
                    </Link>
                    <Badge variant={statusVariant[a.status]}>{a.status}</Badge>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-4 text-sm text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <MapPin className="h-4 w-4" /> {a.group?.field?.name} ·{" "}
                      {a.group?.field?.sub_city}
                    </span>
                    {a.group?.slot && (
                      <span className="flex items-center gap-1">
                        <CalendarClock className="h-4 w-4" />
                        {formatDate(a.group.slot.date)} ·{" "}
                        {formatTimeRange(
                          a.group.slot.start_time,
                          a.group.slot.end_time,
                        )}
                      </span>
                    )}
                  </div>
                  <p className="mt-3 rounded-lg bg-muted/60 p-3 text-sm text-muted-foreground">
                    “{a.message}”
                  </p>
                </div>
                {a.status === "pending" && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => withdraw(a.id)}
                  >
                    Withdraw
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-border p-12 text-center">
          <ClipboardList className="mx-auto h-10 w-10 text-muted-foreground" />
          <p className="mt-3 font-semibold">No applications</p>
          <p className="mt-1 text-sm text-muted-foreground">
            When you apply to a group, it will show up here.
          </p>
          <Button asChild className="mt-4">
            <Link href="/groups">Find a group</Link>
          </Button>
        </div>
      )}
    </DashboardShell>
  );
}
