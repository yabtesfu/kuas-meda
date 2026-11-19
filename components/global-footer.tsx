"use client";

import { usePathname } from "next/navigation";
import { SiteFooter } from "@/components/site-footer";
import { useSession } from "@/lib/auth";
import { isConsolePath } from "@/lib/nav";

/**
 * The site-wide footer. The layout renders this instead of <SiteFooter />
 * directly.
 *
 * The three consoles are full height apps that close with their own credit
 * line, so the marketing footer stands down there. That test is shared with
 * the site header, which is what stops a page wearing both sets of chrome.
 */
export function GlobalFooter() {
  const pathname = usePathname();
  const { user } = useSession();
  if (isConsolePath(pathname, user?.role)) return null;
  return <SiteFooter />;
}
