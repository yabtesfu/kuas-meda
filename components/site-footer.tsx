"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { Mail } from "lucide-react";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/logo";
import { SOCIAL_LINKS, SocialIcon } from "@/components/social-links";
import { logout, useSession } from "@/lib/auth";
import { useT } from "@/lib/i18n";
import type { UserRole } from "@/types/database";

type Column = { title: string; links: { href: string; label: string; logout?: boolean }[] };

/**
 * The footer follows the same rule as the header: it only ever offers links the
 * signed-in role can actually open. A field operator has no business being
 * pointed at "Create a group", and an admin has no business being pointed at a
 * player dashboard.
 */
const GUEST_COLUMNS: Column[] = [
  {
    title: "Explore",
    links: [
      { href: "/fields", label: "Browse fields", },
      { href: "/groups", label: "Open groups", },
      { href: "/about", label: "About", },
      { href: "/support", label: "Support", },
    ],
  },
  {
    title: "Account",
    links: [
      { href: "/signup", label: "Get started", },
      { href: "/login", label: "Log in", },
      { href: "/forgot-password", label: "Forgot password", },
    ],
  },
  {
    title: "Play",
    links: [
      { href: "/fields", label: "Find a time slot", },
      { href: "/groups", label: "Join a game", },
      { href: "/support", label: "Help center", },
    ],
  },
];

const PLAYER_COLUMNS: Column[] = [
  {
    title: "Play",
    links: [
      { href: "/fields", label: "Browse fields", },
      { href: "/groups", label: "Open groups", },
      { href: "/groups/create", label: "Create a group", },
    ],
  },
  {
    title: "You",
    links: [
      { href: "/dashboard/player", label: "Dashboard", },
      { href: "/dashboard/player/matches?tab=applications", label: "My applications", },
      { href: "/profile", label: "Profile", },
    ],
  },
  {
    title: "Help",
    links: [
      { href: "/about", label: "About", },
      { href: "/support", label: "Support", },
    ],
  },
];

const OPERATOR_COLUMNS: Column[] = [
  {
    title: "Your fields",
    links: [
      { href: "/dashboard/operator", label: "My fields", },
      { href: "/dashboard/operator/groups", label: "Groups & dues", },
      { href: "/dashboard/operator/reports", label: "Escalations", },
    ],
  },
  {
    title: "You",
    links: [{ href: "/profile", label: "Profile", }],
  },
  {
    title: "Help",
    links: [{ href: "/support", label: "Support", }],
  },
];

const ADMIN_COLUMNS: Column[] = [
  {
    title: "Platform",
    links: [
      { href: "/dashboard/admin", label: "Overview", },
      { href: "/dashboard/admin/operators", label: "Field operators", },
      { href: "/dashboard/admin/fields", label: "Fields", },
    ],
  },
  {
    title: "People",
    links: [
      { href: "/dashboard/admin/users", label: "Users", },
      { href: "/dashboard/admin/reports", label: "Disputes", },
    ],
  },
  {
    title: "You",
    links: [
      { href: "/profile", label: "Profile", },
      { href: "/support", label: "Support", },
    ],
  },
];

/** The player console ends on the guest footer, with the player's own account links. */
const CONSOLE_COLUMNS: Column[] = [
  GUEST_COLUMNS[0],
  {
    title: "Account",
    links: [
      { href: "/profile", label: "My profile" },
      { href: "/settings", label: "Settings" },
      { href: "/", label: "Log out", logout: true },
    ],
  },
  {
    title: "Play",
    links: [
      { href: "/fields#fields", label: "Find a time slot" },
      { href: "/groups", label: "Join a game" },
      { href: "/support", label: "Help center" },
    ],
  },
];

function columnsFor(role: UserRole | undefined): Column[] {
  switch (role) {
    case "admin":
      return ADMIN_COLUMNS;
    case "field_operator":
      return OPERATOR_COLUMNS;
    case "player":
      return PLAYER_COLUMNS;
    default:
      return GUEST_COLUMNS;
  }
}

/**
 * The oversized wordmark under Support's footer. It rises in once on screen,
 * and with a mouse a metallic shine follows the pointer, eased a tenth of the
 * way each frame and written straight to the style, so React never renders.
 */
function Wordmark({ text = "KuasMeda" }: { text?: string }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const box = boxRef.current;
    const text = textRef.current;
    if (!box || !text) return;
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        box.dataset.in = "";
        seen.disconnect();
      },
      { threshold: 0.1 },
    );
    seen.observe(box);

    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!fine || reduce) return () => seen.disconnect();

    let x = 50;
    let y = 30;
    let toX = 50;
    let toY = 30;
    let hovering = false;
    let frame = 0;
    const paint = () => {
      x += (toX - x) * 0.1;
      y += (toY - y) * 0.1;
      text.style.setProperty("--sx", `${x.toFixed(1)}%`);
      text.style.setProperty("--sy", `${y.toFixed(1)}%`);
      const moving = Math.abs(toX - x) > 0.05 || Math.abs(toY - y) > 0.05;
      frame = hovering || moving ? requestAnimationFrame(paint) : 0;
    };
    const move = (event: PointerEvent) => {
      const r = text.getBoundingClientRect();
      toX = ((event.clientX - r.left) / r.width) * 100;
      toY = ((event.clientY - r.top) / r.height) * 100;
      hovering = true;
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const leave = () => {
      hovering = false;
      toX = 50;
      toY = 30;
      if (!frame) frame = requestAnimationFrame(paint);
    };
    box.addEventListener("pointermove", move);
    box.addEventListener("pointerleave", leave);
    return () => {
      seen.disconnect();
      cancelAnimationFrame(frame);
      box.removeEventListener("pointermove", move);
      box.removeEventListener("pointerleave", leave);
    };
  }, []);

  return (
    <div ref={boxRef} aria-hidden className="site-footer-wordmark">
      <span ref={textRef}>{text}</span>
    </div>
  );
}

export function SiteFooter({
  console: inConsole = false,
  wordmark,
  role: consoleRole,
}: {
  console?: boolean;
  /** The console's role, so its columns hold before the session loads. */
  role?: UserRole;
  /** The oversized word under the legal line, such as ADMIN in the admin console. */
  wordmark?: string;
} = {}) {
  const { user } = useSession();
  const t = useT();
  const router = useRouter();
  const role = consoleRole ?? user?.role;
  const columns = inConsole && role !== "admin" ? CONSOLE_COLUMNS : columnsFor(role);
  // Support closes on its own darker template: a heading in place of the
  // logo and the oversized wordmark under the legal line, in the same layout.
  const support = usePathname() === "/support";

  return (
    <footer className={cn("site-footer-surface", support && "site-footer--support", inConsole && "site-footer--console")}>
      <div className="relative mx-auto w-full max-w-[1760px] px-4 py-12 sm:px-8 sm:py-14 lg:px-12">
        <div className="site-footer-grid">
          <div className="max-w-sm">
            {support ? (
              <h2 className="site-footer-heading-lg">{t("Still stuck? We're around.")}</h2>
            ) : (
              <Logo className="site-footer-logo" markClassName="h-7 w-7" wordClassName="text-base" idPrefix="site-foot" />
            )}
            <p className="mt-4 text-sm leading-6 opacity-60">
              {t(
                "Find nearby football fields, join open groups, and book fair time slots across Addis Ababa. Built for players, organizers, and field operators.",
              )}
            </p>
            <ul aria-label={t("Kuas Meda on social media")} className="site-footer-icons">
              {SOCIAL_LINKS.map((s) => (
                <li key={s.key}>
                  <a
                    href={s.href}
                    aria-label={s.label}
                    title={s.label}
                    {...(s.key === "email" ? {} : { target: "_blank", rel: "noopener noreferrer" })}
                  >
                    {s.key === "email" ? <Mail aria-hidden /> : <SocialIcon name={s.key} />}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {columns.map((column) => (
            <div key={column.title}>
              <h2 className="site-footer-heading">{t(column.title)}</h2>
              <ul className="site-footer-list mt-4 space-y-2.5 text-sm">
                {column.links.map((link) => (
                  <li key={`${column.title}-${link.label}`}>
                    {link.logout ? (
                      <button
                        type="button"
                        className="site-footer-link"
                        onClick={async () => {
                          await logout();
                          router.push("/");
                          router.refresh();
                        }}
                      >
                        {t(link.label)}
                      </button>
                    ) : (
                      <Link href={link.href} className="site-footer-link">
                        {t(link.label)}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="site-footer-bottom">
          <p className="site-footer-legal">
            <span>© 2026 Kuas Meda.</span>
            <span className="site-footer-rights">
              <span aria-hidden>·</span>
              <span>{t("All rights reserved.")}</span>
            </span>
            <span aria-hidden>·</span>
            <span>{t("Built for Addis Ababa.")}</span>
            <span aria-hidden>·</span>
            <Link href="/privacy" className="site-footer-link">
              {t("Privacy")}
            </Link>
            <span aria-hidden>·</span>
            <Link href="/terms" className="site-footer-link">
              {t("Terms")}
            </Link>
          </p>
          <div className="site-footer-social">
            <a href="mailto:ethiookuasmeda@gmail.com">
              {t("Contact us @")} ethiookuasmeda@gmail.com
            </a>
          </div>
        </div>
      </div>
      {support ? <Wordmark /> : wordmark ? <Wordmark text={wordmark} /> : null}
    </footer>
  );
}
