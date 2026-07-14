"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useSession } from "@/lib/auth";
import { useT } from "@/lib/i18n";
import type { UserRole } from "@/types/database";
import { Button } from "@/components/ui/button";

export interface DashboardNavItem {
  href: string;
  label: string;
  labelAm: string;
  icon: LucideIcon;
}

/**
 * Wraps every authenticated page: guards the route to a demo session, shows a
 * role-scoped sidebar, and renders the page content.
 */
export function DashboardShell({
  title,
  description,
  nav,
  allow,
  actions,
  children,
}: {
  title: string;
  description?: string;
  nav: DashboardNavItem[];
  allow?: UserRole[];
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { user, loading } = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const t = useT();

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  if (loading || !user) {
    return (
      <div className="container grid min-h-[50vh] place-items-center py-20 text-sm text-muted-foreground">
        {t("Loading your dashboard…", "ዳሽቦርድዎ በመጫን ላይ…")}
      </div>
    );
  }

  if (allow && !allow.includes(user.role)) {
    return (
      <div className="container max-w-md py-20 text-center">
        <h1 className="text-2xl font-bold">
          {t("Wrong workspace", "የተሳሳተ የስራ ቦታ")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t("You are signed in as", "እንደ")}{" "}
          <strong>{user.role.replace("_", " ")}</strong>
          {t(
            ". This area is for a different role.",
            " ገብተዋል። ይህ ክፍል ለተለየ ሚና ነው",
          )}
        </p>
        <Button asChild className="mt-6">
          <Link href="/dashboard">
            {t("Go to my dashboard", "ወደ ዳሽቦርዴ ይሂዱ")}
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="container grid gap-8 py-8 lg:grid-cols-[220px_1fr]">
      <aside className="animate-fade-up lg:sticky lg:top-24 lg:h-fit">
        <nav className="flex gap-1 overflow-x-auto lg:flex-col">
          {nav.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-[color,background-color,transform,box-shadow] duration-200 hover:-translate-y-0.5 active:scale-[0.98] lg:hover:translate-x-1 lg:hover:translate-y-0",
                  active
                    ? "bg-pitch text-white"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground active:bg-muted active:text-foreground",
                )}
              >
                <item.icon className="h-4 w-4" />
                {t(item.label, item.labelAm)}
              </Link>
            );
          })}
        </nav>
      </aside>

      <main className="min-w-0 animate-fade-up [animation-delay:80ms]">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">{title}</h1>
            {description && (
              <p className="mt-1 text-sm text-muted-foreground">{description}</p>
            )}
          </div>
          {actions}
        </div>
        {children}
      </main>
    </div>
  );
}
