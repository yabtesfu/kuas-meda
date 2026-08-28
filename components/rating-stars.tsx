"use client";

import { useState } from "react";
import { Star } from "lucide-react";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n";

/** Read only star display. `embedded` swaps the greys for the console tokens. */
export function StarRating({
  score,
  count,
  className,
  size = "sm",
  embedded = false,
}: {
  score: number;
  count?: number;
  className?: string;
  size?: "sm" | "md";
  embedded?: boolean;
}) {
  const t = useT();
  const px = size === "md" ? "h-5 w-5" : "h-3.5 w-3.5";
  const empty = embedded ? "text-[var(--pk-dim)]" : "text-muted-foreground/40";

  return (
    <span className={cn("inline-flex items-center gap-1", className)}>
      <span className="flex" aria-hidden>
        {[1, 2, 3, 4, 5].map((i) => (
          <Star
            key={i}
            className={cn(
              px,
              i <= Math.round(score) ? "fill-amber-400 text-amber-400" : empty,
            )}
          />
        ))}
      </span>
      <span
        className={cn("text-sm font-semibold", embedded && "text-[var(--pk-ink-2)]")}
      >
        {score.toFixed(1)}
      </span>
      {typeof count === "number" && (
        <span
          className={cn(
            "text-xs",
            embedded ? "text-[var(--pk-faint)]" : "text-muted-foreground",
          )}
        >
          {count > 0
            ? t(`(${count} review${count > 1 ? "s" : ""})`, `(${count} ግምገማ)`)
            : t("(no reviews)", "(ግምገማ የለም)")}
        </span>
      )}
    </span>
  );
}

/**
 * Star picker for a form. Writes the chosen score into a hidden input so it
 * submits with a plain Server Action form (no client state plumbing needed).
 */
export function StarInput({
  name,
  defaultValue = 0,
  label,
  embedded = false,
}: {
  name: string;
  defaultValue?: number;
  label?: string;
  embedded?: boolean;
}) {
  const t = useT();
  const [score, setScore] = useState(defaultValue);
  const [hover, setHover] = useState(0);
  const shown = hover || score;
  const empty = embedded ? "text-[var(--pk-dim)]" : "text-muted-foreground/40";

  return (
    <div>
      {label &&
        (embedded ? (
          <p className="pk-label">{label}</p>
        ) : (
          <p className="mb-1.5 text-sm font-medium">{label}</p>
        ))}
      <input type="hidden" name={name} value={score} />
      <div
        className="flex items-center gap-1"
        role="radiogroup"
        aria-label={label ?? t("Rating", "ደረጃ")}
      >
        {[1, 2, 3, 4, 5].map((i) => (
          <button
            key={i}
            type="button"
            role="radio"
            aria-checked={score === i}
            aria-label={t(`${i} out of 5`, `${i} ከ5`)}
            onClick={() => setScore(i)}
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(0)}
            onFocus={() => setHover(i)}
            onBlur={() => setHover(0)}
            className="rounded p-0.5 transition-transform hover:scale-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-pitch"
          >
            <Star
              className={cn(
                "h-6 w-6 transition-colors",
                i <= shown ? "fill-amber-400 text-amber-400" : empty,
              )}
            />
          </button>
        ))}
        {score > 0 && (
          <span
            className={cn(
              "ml-2 text-sm",
              embedded ? "text-[var(--pk-faint)]" : "text-muted-foreground",
            )}
          >
            {score}/5
          </span>
        )}
      </div>
    </div>
  );
}
