import { Badge } from "@/components/ui/badge";
import { matchScoreLabel } from "@/lib/match-score";
import { cn } from "@/lib/utils";

export function MatchScoreBadge({ score }: { score: number }) {
  const { label, tone } = matchScoreLabel(score);
  return (
    <Badge
      variant={tone === "high" ? "success" : tone === "mid" ? "default" : "muted"}
      className="gap-1"
    >
      <span className="font-bold">{score}%</span> {label}
    </Badge>
  );
}

/**
 * Circular score ring used on group detail pages. Inside the player console
 * the track and the arc read from the --pk-* tokens so the ring matches the
 * three dials on the overview.
 */
export function MatchScoreRing({
  score,
  embedded = false,
}: {
  score: number;
  embedded?: boolean;
}) {
  const tone =
    score >= 80 ? "text-pitch" : score >= 60 ? "text-amber-500" : "text-slate-400";
  const arc =
    score >= 80 ? "var(--pk-green)" : score >= 60 ? "#f59e0b" : "var(--pk-dim)";
  const circumference = 2 * Math.PI * 26;
  const offset = circumference - (score / 100) * circumference;
  return (
    <div className="relative h-20 w-20">
      <svg viewBox="0 0 60 60" className="h-20 w-20 -rotate-90">
        <circle
          cx="30"
          cy="30"
          r="26"
          fill="none"
          strokeWidth="6"
          className={embedded ? undefined : "stroke-muted"}
          style={embedded ? { stroke: "var(--pk-track)" } : undefined}
        />
        <circle
          cx="30"
          cy="30"
          r="26"
          fill="none"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className={cn("stroke-current", !embedded && tone)}
          style={embedded ? { color: arc } : undefined}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        <span
          className={cn(
            "text-lg font-extrabold",
            embedded && "text-[var(--pk-ink-2)]",
          )}
        >
          {score}%
        </span>
      </div>
    </div>
  );
}
