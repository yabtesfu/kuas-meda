"use client";

import { useActionState } from "react";
import { Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { formatBirr, formatDate, formatTimeRange } from "@/lib/utils";
import { useT } from "@/lib/i18n";
import type { FieldSlot } from "@/types/database";
import { bookSlot, type BookState } from "@/app/fields/actions";

const STATUS: Record<
  FieldSlot["status"],
  { label: string; labelAm: string; variant: "success" | "muted" | "warning" }
> = {
  available: { label: "Available", labelAm: "ክፍት", variant: "success" },
  booked: { label: "Booked", labelAm: "ተይዟል", variant: "muted" },
  blocked: { label: "Blocked", labelAm: "ታግዷል", variant: "warning" },
};

const INITIAL: BookState = { ok: false };

/** A single time-slot row that requests a real booking. */
export function SlotRow({ slot }: { slot: FieldSlot }) {
  const t = useT();
  const [state, formAction, pending] = useActionState(bookSlot, INITIAL);

  const requested = state.ok;
  const isBookable = slot.status === "available" && !requested;
  const status = requested ? STATUS.booked : STATUS[slot.status];

  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 rounded-xl border border-border p-3",
        !isBookable && "bg-muted/40",
      )}
    >
      <div>
        <p className="text-sm font-semibold">{formatDate(slot.date)}</p>
        <p className="text-sm text-muted-foreground">
          {formatTimeRange(slot.start_time, slot.end_time)} · {formatBirr(slot.price)}
        </p>
        {state.error && (
          <p className="mt-1 text-xs text-red-600 dark:text-red-400">
            {state.error}
          </p>
        )}
      </div>
      <div className="flex items-center gap-2">
        <Badge variant={status.variant}>{t(status.label, status.labelAm)}</Badge>
        {isBookable ? (
          <form action={formAction}>
            <input type="hidden" name="slot_id" value={slot.id} />
            <Button size="sm" type="submit" disabled={pending}>
              {pending && <Loader2 className="h-4 w-4 animate-spin" />}
              {t("Book slot", "ቦታ ማስያዝ")}
            </Button>
          </form>
        ) : requested ? (
          <span className="flex items-center gap-1 text-sm font-medium text-pitch">
            <Check className="h-4 w-4" /> {t("Requested", "ተጠይቋል")}
          </span>
        ) : null}
      </div>
    </div>
  );
}
