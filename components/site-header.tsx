"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { Logo } from "@/components/logo";
import { ThemeToggle, LangToggle } from "@/components/site-controls";
import { SupportWidget } from "@/components/support-widget";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n";
import { useSession, logout, dashboardPathForRole } from "@/lib/auth";

const NAV = [
  { href: "/fields", en: "Fields", am: "ሜዳዎች" },
  { href: "/groups", en: "Groups", am: "ቡድኖች" },
  { href: "/about", en: "How it works", am: "እንዴት እንደሚሰራ" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const t = useT();
  const { user } = useSession();
  const [open, setOpen] = useState(false);

  function handleLogout() {
    logout();
    setOpen(false);
    router.push("/");
  }

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border bg-background/80 backdrop-blur">
      <div className="container flex h-16 items-center justify-between gap-4">
        <Logo markClassName="h-8 w-8" />

        {/* Oval capsule nav + support */}
        <nav className="hidden items-center rounded-full border border-border bg-muted/50 p-1 shadow-sm backdrop-blur md:flex">
          {NAV.map((item) => {
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground active:text-foreground",
                )}
              >
                {t(item.en, item.am)}
              </Link>
            );
          })}
          <span aria-hidden className="mx-1 h-5 w-px self-center bg-border" />
          <SupportWidget />
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <LangToggle />
          <ThemeToggle />
          {user ? (
            <>
              <Button asChild variant="ghost" size="sm">
                <Link href={dashboardPathForRole(user.role)}>
                  {t("Dashboard", "ዳሽቦርድ")}
                </Link>
              </Button>
              <Button variant="outline" size="sm" onClick={handleLogout}>
                {t("Log out", "ይውጡ")}
              </Button>
            </>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm">
                <Link href="/login">{t("Log in", "ይግቡ")}</Link>
              </Button>
              <Button asChild size="sm">
                <Link href="/signup">{t("Get started", "ይጀምሩ")}</Link>
              </Button>
            </>
          )}
        </div>

        <div className="flex items-center gap-1 md:hidden">
          <LangToggle />
          <ThemeToggle />
          <button
            className="grid h-10 w-10 place-items-center rounded-md text-foreground transition-transform active:scale-90"
            onClick={() => setOpen((v) => !v)}
            aria-label="Toggle menu"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-border bg-background md:hidden">
          <div className="container flex flex-col gap-1 py-3">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="rounded-md px-3 py-2 text-sm font-medium hover:bg-muted active:bg-muted"
              >
                {t(item.en, item.am)}
              </Link>
            ))}
            <div className="mt-1 rounded-lg border border-border p-1">
              <SupportWidget fullWidth onNavigate={() => setOpen(false)} />
            </div>
            <div className="mt-2 flex flex-col gap-2 border-t border-border pt-3">
              {user ? (
                <>
                  <Button asChild variant="outline" onClick={() => setOpen(false)}>
                    <Link href={dashboardPathForRole(user.role)}>
                      {t("Dashboard", "ዳሽቦርድ")}
                    </Link>
                  </Button>
                  <Button variant="ghost" onClick={handleLogout}>
                    {t("Log out", "ይውጡ")}
                  </Button>
                </>
              ) : (
                <>
                  <Button asChild variant="outline" onClick={() => setOpen(false)}>
                    <Link href="/login">{t("Log in", "ይግቡ")}</Link>
                  </Button>
                  <Button asChild onClick={() => setOpen(false)}>
                    <Link href="/signup">{t("Get started", "ይጀምሩ")}</Link>
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
