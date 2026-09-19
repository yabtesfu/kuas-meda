"use client";

import { useLanguage } from "@/lib/i18n";

/**
 * The header every operator screen opens with: the editorial title (Anton
 * for English through the lang="tr" trick, Balderas for Amharic), the growing
 * accent bar, and room for a page action on the right.
 */
export function OpPageHeader({
  titleEn,
  titleAm,
  description,
  actions,
}: {
  titleEn: string;
  titleAm: string;
  /** Already translated at the call site. */
  description?: string;
  actions?: React.ReactNode;
}) {
  const { lang } = useLanguage();
  return (
    <header className="fo-up mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {lang === "am" ? (
          <h1
            lang="am"
            className="font-ethiopic text-[length:clamp(1.5rem,2.4vw,2.1rem)] font-normal leading-[1.2]"
          >
            {titleAm}
          </h1>
        ) : (
          <>
            <span className="sr-only">{titleEn}</span>
            <h1
              aria-hidden="true"
              lang="tr"
              className="kx-editorial text-[length:clamp(1.7rem,2.6vw,2.3rem)] leading-[1.1] tracking-[0.02em]"
            >
              {titleEn}
            </h1>
          </>
        )}
        <span
          aria-hidden
          className="mt-2 block h-[3px] w-[52px] origin-left rounded-[3px] bg-gradient-to-r from-[#3BBE74] to-[#149049]"
          style={{ animation: "fo-grow 0.6s var(--kx-ease-out) 0.3s both" }}
        />
        {description && (
          <p className="mt-2.5 max-w-[60ch] text-sm text-[var(--pk-muted)] [text-wrap:pretty]">
            {description}
          </p>
        )}
      </div>
      {actions}
    </header>
  );
}
