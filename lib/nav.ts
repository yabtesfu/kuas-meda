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
} from "lucide-react";
import type { UserRole } from "@/types/database";
import type { DashboardNavItem } from "@/components/dashboard-shell";

/**
 * Sidebar navigation, one list per role. These lists never overlap: a field
 * operator has no "browse fields" entry because browsing is a player's job, and
 * an admin works out of the admin section rather than the player pages.
 */

export const playerNav: DashboardNavItem[] = [
  { href: "/dashboard/player", label: "Home", labelAm: "መነሻ", icon: Home },
  { href: "/fields", label: "Browse fields", labelAm: "ሜዳዎችን ይመልከቱ", mobileLabel: "Fields", mobileLabelAm: "ሜዳዎች", icon: MapPin },
  { href: "/groups", label: "Find groups", labelAm: "ቡድኖች ያግኙ", mobileLabel: "Groups", mobileLabelAm: "ቡድኖች", icon: Users },
  { href: "/friends", label: "Friends", labelAm: "ጓደኞች", icon: UserPlus },
  { href: "/messages", label: "Messages", labelAm: "መልዕክቶች", icon: MessageCircle },
  { href: "/applications", label: "My applications", labelAm: "ማመልከቻዎቼ", mobileLabel: "Applications", mobileLabelAm: "ማመልከቻዎች", icon: ClipboardList },
  { href: "/dashboard/player/matches", label: "Matches", labelAm: "ጨዋታዎች", icon: CalendarDays },
  { href: "/dashboard/player/payments", label: "Payments", labelAm: "ክፍያዎች", icon: Wallet },
  { href: "/profile", label: "Profile", labelAm: "መገለጫ", icon: UserRound },
];

export const operatorNav: DashboardNavItem[] = [
  { href: "/dashboard/operator", label: "My fields", labelAm: "የእኔ ሜዳዎች", mobileLabelAm: "ሜዳዎቼ", icon: Building2 },
  { href: "/dashboard/operator/calendar", label: "Calendar", labelAm: "የቀን መቁጠሪያ", mobileLabelAm: "ቀን መቁጠሪያ", icon: CalendarDays },
  { href: "/dashboard/operator/groups", label: "Groups & dues", labelAm: "ቡድኖች እና ክፍያ", mobileLabel: "Groups", mobileLabelAm: "ቡድኖች", icon: Wallet },
  { href: "/dashboard/operator/reports", label: "Escalations", labelAm: "ሪፖርቶች", icon: ShieldAlert },
  // Inside the console, not the shared /profile route: an operator landing on
  // /profile dropped out of the console chrome into the public site header.
  { href: "/dashboard/operator/profile", label: "Profile", labelAm: "መገለጫ", icon: UserRound },
];

export const adminNav: DashboardNavItem[] = [
  { href: "/dashboard/admin", label: "Dashboard", labelAm: "ዳሽቦርድ", icon: LayoutDashboard },
  { href: "/dashboard/admin/operators", label: "Field operators", labelAm: "የሜዳ አንቀሳቃሾች", mobileLabel: "Operators", mobileLabelAm: "አንቀሳቃሾች", icon: ShieldCheck },
  { href: "/dashboard/admin/fields", label: "Fields", labelAm: "ሜዳዎች", icon: Building2 },
  { href: "/dashboard/admin/users", label: "Users", labelAm: "ተጠቃሚዎች", icon: Users },
  { href: "/dashboard/admin/reports", label: "Disputes", labelAm: "አለመግባባቶች", icon: ShieldAlert },
  { href: "/dashboard/admin/activity", label: "Activity log", labelAm: "የእንቅስቃሴ መዝገብ", icon: History },
  // Inside the console, not the shared /profile route: an admin landing on
  // /profile dropped out of the console chrome into the public site header.
  { href: "/dashboard/admin/profile", label: "Profile", labelAm: "መገለጫ", icon: UserRound },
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
const PLAYER_ONLY_ROUTES = ["/dashboard/player", "/applications", "/messages", "/players", "/friends"];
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
