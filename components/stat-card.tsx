import { Card } from "@/components/ui/card";
import { TiltCard } from "@/components/tilt-card";
import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";

export function StatCard({
  label,
  value,
  icon: Icon,
  hint,
  className,
}: {
  label: string;
  /** Usually a number; accepts a node so callers can animate it (CountUp). */
  value: React.ReactNode;
  icon?: LucideIcon;
  hint?: string;
  className?: string;
}) {
  return (
    <TiltCard className={cn("rounded-2xl", className)} max={6} lift={5} glare={false}>
      <Card className="p-5">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-muted-foreground">{label}</p>
          {Icon && (
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-pitch-100 text-pitch-dark dark:bg-pitch/15 dark:text-pitch-light">
              <Icon className="h-4 w-4" />
            </span>
          )}
        </div>
        <p className="mt-2 text-3xl font-extrabold tracking-tight">{value}</p>
        {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
      </Card>
    </TiltCard>
  );
}
