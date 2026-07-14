import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * Kuas Meda mark: a map pin whose face is a football pitch (rounded card +
 * halfway line) with a ball at the centre spot. Transparent background so it
 * drops onto any surface / the reveal animation cleanly. `idPrefix` keeps the
 * gradient/clip ids unique when several marks render on one page.
 */
export function LogoMark({
  className,
  idPrefix = "km",
}: {
  className?: string;
  idPrefix?: string;
}) {
  const grad = `${idPrefix}-pin-grad`;
  const clip = `${idPrefix}-pin-clip`;
  return (
    <svg viewBox="0 0 64 64" className={className} role="img" aria-hidden="true" fill="none">
      <defs>
        <linearGradient id={grad} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3cc177" />
          <stop offset="1" stopColor="#178a49" />
        </linearGradient>
        <clipPath id={clip}>
          <circle cx="32" cy="26" r="19" />
          <polygon points="17.5,37 46.5,37 32,58" />
        </clipPath>
      </defs>
      <circle cx="32" cy="26" r="19" fill={`url(#${grad})`} />
      <polygon points="17.5,37 46.5,37 32,58" fill="#178a49" />
      <g clipPath={`url(#${clip})`} fill="#ffffff" opacity="0.08">
        <rect x="13" y="0" width="6" height="64" />
        <rect x="25" y="0" width="6" height="64" />
        <rect x="37" y="0" width="6" height="64" />
      </g>
      <rect x="19" y="16.5" width="26" height="19" rx="4.5" fill="none" stroke="#ffffff" strokeWidth="3.4" />
      <line x1="32" y1="16.5" x2="32" y2="35.5" stroke="#ffffff" strokeWidth="3.4" />
      <circle cx="32" cy="26" r="4.6" fill="#ffffff" />
      <circle cx="32" cy="26" r="1.8" fill="#06121c" />
    </svg>
  );
}

/**
 * Full lockup used in the header/footer: mark + wordmark. With `showAmharic`
 * it also shows the Amharic name beneath.
 */
export function Logo({
  className,
  href = "/",
  markClassName = "h-9 w-9",
  wordClassName = "text-lg",
  showAmharic = false,
}: {
  className?: string;
  href?: string;
  markClassName?: string;
  wordClassName?: string;
  showAmharic?: boolean;
}) {
  return (
    <Link
      href={href}
      aria-label="Kuas Meda"
      translate="no"
      className={cn("notranslate group inline-flex items-center gap-2 font-extrabold", className)}
    >
      <LogoMark className={cn("shrink-0", markClassName)} />
      <span className="inline-flex flex-col leading-none">
        <span className={cn("tracking-tight", wordClassName)}>
          Kuas<span className="text-pitch">Meda</span>
        </span>
        {showAmharic && (
          <span className="font-ethiopic text-[0.7em] font-medium tracking-wide text-muted-foreground">
            ኳስ ሜዳ
          </span>
        )}
      </span>
    </Link>
  );
}
