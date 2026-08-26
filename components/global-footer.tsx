"use client";

import { usePathname } from "next/navigation";
import { SiteFooter } from "@/components/site-footer";

/** Routes that ship their own footer and must not get the site-wide one. */
const OWN_FOOTER = ["/support"];

/**
 * The site-wide footer, minus the pages that bring their own.
 *
 * Support is its own self-contained dark canvas ending in the oversized
 * wordmark, so stacking the standard footer under it would read as two
 * endings. The layout renders this instead of <SiteFooter /> directly.
 */
export function GlobalFooter() {
  const pathname = usePathname();
  if (OWN_FOOTER.includes(pathname)) return null;
  // The admin and operator consoles are full height sidebar apps; no
  // marketing footer there.
  if (
    pathname.startsWith("/dashboard/admin") ||
    pathname.startsWith("/dashboard/operator")
  ) {
    return null;
  }
  return <SiteFooter />;
}
