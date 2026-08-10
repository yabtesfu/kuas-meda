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
    <svg
      viewBox="284 79 432 432"
      className={className}
      role="img"
      aria-hidden="true"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id={grad} x1="0.28" y1="0" x2="0.72" y2="1">
          <stop offset="0" stopColor="#3BBE74" />
          <stop offset="1" stopColor="#149049" />
        </linearGradient>
        <clipPath id={clip}>
          <path d="M 357 234 A 143 143 0 1 1 643 234 C 643 330 545 390 500 491 C 455 390 357 330 357 234 Z" />
        </clipPath>
      </defs>
      <path
        d="M 357 234 A 143 143 0 1 1 643 234 C 643 330 545 390 500 491 C 455 390 357 330 357 234 Z"
        fill={`url(#${grad})`}
      />
      <g clipPath={`url(#${clip})`} fill="#000" opacity="0.05">
        <rect x="409" y="60" width="52" height="460" />
        <rect x="513" y="60" width="52" height="460" />
        <rect x="617" y="60" width="40" height="460" />
      </g>
      <path
        d="M 415 161 H 585 A 37 37 0 0 1 622 198 V 200 A 12 12 0 0 1 610 212 H 608 A 12 12 0 0 0 596 224 V 256 A 12 12 0 0 0 608 268 H 610 A 12 12 0 0 1 622 280 V 282 A 37 37 0 0 1 585 319 H 415 A 37 37 0 0 1 378 282 V 280 A 12 12 0 0 1 390 268 H 392 A 12 12 0 0 0 404 256 V 224 A 12 12 0 0 0 392 212 H 390 A 12 12 0 0 1 378 200 V 198 A 37 37 0 0 1 415 161 Z"
        fill="none"
        stroke="#ffffff"
        strokeWidth="26"
      />
      <path d="M500 162 V198 M500 282 V318" stroke="#ffffff" strokeWidth="20" />
      <circle cx="500" cy="240" r="36" fill="none" stroke="#ffffff" strokeWidth="20" />
      <circle cx="500" cy="240" r="17" fill="#0D1625" />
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
