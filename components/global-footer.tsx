"use client";

import { usePathname } from "next/navigation";
import { SiteFooter } from "@/components/site-footer";
import { useSession } from "@/lib/auth";
import { isConsolePath } from "@/lib/nav";

/** Routes that ship their own footer and must not get the site-wide one. */
const OWN_FOOTER = ["/support"];

/**
 * The site-wide footer, minus the pages that bring their own.
 *
 * Support is its own self-contained dark canvas ending in the oversized
 * wordmark, so stacking the standard footer under it would read as two
 * endings. The layout renders this instead of <SiteFooter /> directly.
 *
 * The three consoles are full height apps that close with their own credit
 * line, so the marketing footer stands down there. That test is shared with
 * the site header, which is what stops a page wearing both sets of chrome.
 */
export function GlobalFooter() {
  const pathname = usePathname();
  const { user } = useSession();
  if (OWN_FOOTER.includes(pathname)) return null;
  if (isConsolePath(pathname, user?.role)) return null;
  return <SiteFooter />;
}
