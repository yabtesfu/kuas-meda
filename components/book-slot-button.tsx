"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { formatBirr, formatDate, formatTimeRange } from "@/lib/utils";
import type { FieldSlot } from "@/types/database";

const STATUS: Record<
  FieldSlot["status"],
  { label: string; variant: "success" | "muted" | "warning" }
> = {
  available: { label: "Available", variant: "success" },
  booked: { label: "Booked", variant: "muted" },
  blocked: { label: "Blocked", variant: "warning" },
};

/** A single time-slot row with a demo booking action. */
export function SlotRow({ slot }: { slot: FieldSlot }) {
  const [booked, setBooked] = useState(false);
  const isBookable = slot.status === "available" && !booked;
  const status = booked ? STATUS.booked : STATUS[slot.status];

  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 rounded-xl border border-border p-3",
        !isBookable && "bg-muted/40",
      )}
    >
      <div>
        <p className="text-sm font-semibold">
          {formatDate(slot.date)}
        </p>
        <p className="text-sm text-muted-foreground">
          {formatTimeRange(slot.start_time, slot.end_time)} ·{" "}
          {formatBirr(slot.price)}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <Badge variant={status.variant}>{status.label}</Badge>
        {isBookable ? (
          <Button size="sm" onClick={() => setBooked(true)}>
            Book slot
          </Button>
        ) : booked ? (
          <span className="flex items-center gap-1 text-sm font-medium text-pitch">
            <Check className="h-4 w-4" /> Requested
          </span>
        ) : null}
      </div>
    </div>
  );
}
