"use client";

import type { LucideIcon } from "lucide-react";
import { DisplayTitle } from "@/components/display-title";
import type { UserRole } from "@/types/database";
import { cn } from "@/lib/utils";

export interface DashboardNavItem {
  href: string;
  label: string;
  labelAm: string;
  icon: LucideIcon;
  /** Shorter label for tight chrome (the admin console's bottom tab bar). */
  mobileLabel?: string;
  mobileLabelAm?: string;
}

/**
 * Layout for authenticated pages: a title header plus the page content.
 *
 * Navigation lives entirely in the top nav (a single, role-scoped source in
 * lib/nav), so there is no left sidebar here and the same links never appear
 * twice. The `nav` and `allow` props are accepted for compatibility with
 * existing callers but are not rendered.
 */
export function DashboardShell({
  title,
  editorial = false,
  description,
  nav: _nav,
  allow: _allow,
  actions,
  children,
}: {
  title: string;
  /** Set the title in the Anton editorial tier, as the admin sections do. */
  editorial?: boolean;
  description?: string;
  nav?: DashboardNavItem[];
  allow?: UserRole[];
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="container py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          {editorial ? (
            <DisplayTitle
              as="h1"
              text={title}
              className="text-[length:clamp(2.1rem,3.2vw,2.8rem)] leading-[1.1]"
            />
          ) : (
            <h1 className="text-2xl font-extrabold tracking-tight">{title}</h1>
          )}
          {description && (
            <p className={cn("text-sm text-muted-foreground", editorial ? "mt-2" : "mt-1")}>
              {description}
            </p>
          )}
        </div>
        {actions}
      </div>
      {children}
    </div>
  );
}
