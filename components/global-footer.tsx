"use client";

import { usePathname } from "next/navigation";
import { SiteFooter } from "@/components/site-footer";
import { useSession } from "@/lib/auth";
import { isConsolePath } from "@/lib/nav";

export function GlobalFooter() {
  const pathname = usePathname();
  const { user } = useSession();
  if (isConsolePath(pathname, user?.role)) return null;
  return <SiteFooter />;
}
