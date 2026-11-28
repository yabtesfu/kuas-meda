import {
  LayoutDashboard,
  Home,
  MapPin,
  ClipboardList,
  UserRound,
  CalendarDays,
  Building2,
  Users,
  ShieldCheck,
  ShieldAlert,
  Trophy,
  Wallet,
  Search,
  MessageCircle,
  History,
  UserPlus,
  ReceiptText,
  Settings,
  Shield,
} from "lucide-react";
import type { UserRole } from "@/types/database";
import type { DashboardNavItem } from "@/components/dashboard-shell";

/**
 * Sidebar navigation, one list per role. These lists never overlap: a field
 * operator has no "browse fields" entry because browsing is a player's job, and
 * an admin works out of the admin section rather than the player pages.
 */

/**
 * The player's nine sections, in the order of the 2026-11-28 player experience
 * reference. Matches is the open group feed (/groups); Schedule is the
 * player's own calendar of matches, bookings and applications.
 */
export const playerNav: DashboardNavItem[] = [
  { href: "/dashboard/player", label: "Home", icon: Home },
  { href: "/network", label: "Network", icon: Users },
  { href: "/fields", label: "Fields", icon: MapPin },
  { href: "/groups", label: "Matches", icon: Shield },
  { href: "/messages", label: "Messages", icon: MessageCircle },
  { href: "/dashboard/player/matches", label: "Schedule", icon: CalendarDays },
  { href: "/dashboard/player/payments", label: "Payments", icon: ReceiptText },
  { href: "/profile", label: "Profile", icon: UserRound },
  { href: "/settings", label: "Settings", icon: Settings },
];

export const operatorNav: DashboardNavItem[] = [
  { href: "/dashboard/operator", label: "My fields", icon: Building2 },
  { href: "/dashboard/operator/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/dashboard/operator/groups", label: "Groups & dues", mobileLabel: "Groups", icon: Wallet },
  { href: "/dashboard/operator/reports", label: "Escalations", icon: ShieldAlert },
  // Inside the console, not the shared /profile route: an operator landing on
  // /profile dropped out of the console chrome into the public site header.
  { href: "/dashboard/operator/profile", label: "Profile", icon: UserRound },
];

export const adminNav: DashboardNavItem[] = [
  { href: "/dashboard/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/dashboard/admin/operators", label: "Field operators", mobileLabel: "Operators", icon: ShieldCheck },
  { href: "/dashboard/admin/fields", label: "Fields", icon: Building2 },
  { href: "/dashboard/admin/users", label: "Users", icon: Users },
  { href: "/dashboard/admin/reports", label: "Disputes", icon: ShieldAlert },
  { href: "/dashboard/admin/payments", label: "Payments", icon: Wallet },
  { href: "/dashboard/admin/activity", label: "Activity log", icon: History },
  // Inside the console, not the shared /profile route: an admin landing on
  // /profile dropped out of the console chrome into the public site header.
  { href: "/dashboard/admin/profile", label: "Profile", icon: UserRound },
];

/** The sidebar for a given role. */
export function navForRole(role: UserRole): DashboardNavItem[] {
  switch (role) {
    case "admin":
      return adminNav;
    case "field_operator":
      return operatorNav;
    case "player":
    default:
      return playerNav;
  }
}

export const iconMap = {
  LayoutDashboard,
  Home,
  MapPin,
  ClipboardList,
  UserRound,
  CalendarDays,
  Building2,
  Users,
  ShieldCheck,
  ShieldAlert,
  Trophy,
  Wallet,
  Search,
};

/**
 * Routes the player rail owns, split by whether the URL alone settles it.
 *
 * The first list is player only at the server gate, so the path is proof and
 * no session read is needed. That matters: the header renders before the
 * client session resolves, and role gating these would flash the marketing
 * chrome over the console on every load.
 *
 * The second list is genuinely public. Browsing fields and finding groups are
 * the same URLs a guest can open, and only the role decides which surface they
 * get, so those two do have to wait for the session.
 */
const PLAYER_ONLY_ROUTES = ["/dashboard/player", "/applications", "/messages", "/players", "/friends", "/network", "/settings", "/more"];
const PLAYER_SHARED_ROUTES = ["/profile", "/fields", "/groups", "/support", "/about"];

const owns = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(`${href}/`);

/** Is this player looking at a page their console rail wraps? */
export function isPlayerConsole(pathname: string, role?: UserRole | null): boolean {
  if (PLAYER_ONLY_ROUTES.some((href) => owns(pathname, href))) return true;
  if (role !== "player") return false;
  return PLAYER_SHARED_ROUTES.some((href) => owns(pathname, href));
}

/** Is this any of the three role consoles, for whoever is signed in? */
export function isConsolePath(pathname: string, role?: UserRole | null): boolean {
  return (
    pathname.startsWith("/dashboard/admin") ||
    pathname.startsWith("/dashboard/operator") ||
    isPlayerConsole(pathname, role)
  );
}
