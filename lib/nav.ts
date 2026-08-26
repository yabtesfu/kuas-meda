import {
  LayoutDashboard,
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
} from "lucide-react";
import type { UserRole } from "@/types/database";
import type { DashboardNavItem } from "@/components/dashboard-shell";

/**
 * Sidebar navigation, one list per role. These lists never overlap: a field
 * operator has no "browse fields" entry because browsing is a player's job, and
 * an admin works out of the admin section rather than the player pages.
 */

export const playerNav: DashboardNavItem[] = [
  { href: "/dashboard/player", label: "Overview", labelAm: "አጠቃላይ እይታ", icon: LayoutDashboard },
  { href: "/fields", label: "Browse fields", labelAm: "ሜዳዎችን ይመልከቱ", icon: Search },
  { href: "/groups", label: "Find groups", labelAm: "ቡድኖች ይፈልጉ", icon: Trophy },
  { href: "/applications", label: "My applications", labelAm: "የእኔ ማመልከቻዎች", icon: ClipboardList },
  { href: "/profile", label: "Profile", labelAm: "መገለጫ", icon: UserRound },
];

export const operatorNav: DashboardNavItem[] = [
  { href: "/dashboard/operator", label: "My fields", labelAm: "የእኔ ሜዳዎች", mobileLabelAm: "ሜዳዎቼ", icon: Building2 },
  { href: "/dashboard/operator/calendar", label: "Calendar", labelAm: "የቀን መቁጠሪያ", mobileLabelAm: "ቀን መቁጠሪያ", icon: CalendarDays },
  { href: "/dashboard/operator/groups", label: "Groups & dues", labelAm: "ቡድኖች እና ክፍያ", mobileLabel: "Groups", mobileLabelAm: "ቡድኖች", icon: Wallet },
  { href: "/dashboard/operator/reports", label: "Escalations", labelAm: "ሪፖርቶች", icon: ShieldAlert },
  { href: "/profile", label: "Profile", labelAm: "መገለጫ", icon: UserRound },
];

export const adminNav: DashboardNavItem[] = [
  { href: "/dashboard/admin", label: "Overview", labelAm: "አጠቃላይ እይታ", mobileLabelAm: "አጠቃላይ", icon: LayoutDashboard },
  { href: "/dashboard/admin/operators", label: "Field operators", labelAm: "የሜዳ አንቀሳቃሾች", mobileLabel: "Operators", mobileLabelAm: "አንቀሳቃሾች", icon: ShieldCheck },
  { href: "/dashboard/admin/fields", label: "Fields", labelAm: "ሜዳዎች", icon: Building2 },
  { href: "/dashboard/admin/users", label: "Users", labelAm: "ተጠቃሚዎች", icon: Users },
  { href: "/dashboard/admin/reports", label: "Disputes", labelAm: "አለመግባባቶች", icon: ShieldAlert },
  { href: "/profile", label: "Profile", labelAm: "መገለጫ", icon: UserRound },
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
