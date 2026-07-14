import Link from "next/link";
import { Logo } from "@/components/logo";

const FOOTER_COLUMNS = [
  {
    title: "Explore",
    links: [
      { href: "/fields", label: "Browse fields" },
      { href: "/groups", label: "Open groups" },
      { href: "/about", label: "About" },
      { href: "/support", label: "Support" },
    ],
  },
  {
    title: "Account",
    links: [
      { href: "/signup", label: "Get started" },
      { href: "/login", label: "Log in" },
      { href: "/dashboard/player", label: "Player dashboard" },
      { href: "/dashboard/operator", label: "Operator dashboard" },
    ],
  },
  {
    title: "Play",
    links: [
      { href: "/groups/create", label: "Create a group" },
      { href: "/fields", label: "Find a time slot" },
      { href: "/groups", label: "Join a game" },
      { href: "/support", label: "Help center" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="site-footer-surface">
      <div aria-hidden className="site-footer-texture" />
      <div className="container relative max-w-[1240px] py-12 sm:py-14">
        <div className="site-footer-grid">
          <div className="max-w-sm">
            <Logo className="site-footer-logo" markClassName="h-10 w-10" wordClassName="text-xl" />
            <p className="mt-4 text-sm leading-6 opacity-60">
              Find nearby football fields, join open groups, and book fair time
              slots across Addis Ababa. Built for players, organizers, and field
              operators.
            </p>
          </div>

          {FOOTER_COLUMNS.map((column) => (
            <div key={column.title}>
              <h2 className="site-footer-heading">{column.title}</h2>
              <ul className="mt-4 space-y-2.5 text-sm">
                {column.links.map((link) => (
                  <li key={`${column.title}-${link.label}`}>
                    <Link href={link.href} className="site-footer-link">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="site-footer-bottom">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>Privacy Policy</span>
            <span aria-hidden>·</span>
            <span>Returns and refunds</span>
            <span aria-hidden>·</span>
            <span>Terms and conditions</span>
          </p>
          <p>© 2026 Kuas Meda. Build for Addis Ababa.</p>
        </div>
      </div>
    </footer>
  );
}
