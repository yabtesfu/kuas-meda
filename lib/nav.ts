import {
  LayoutDashboard,
  ClipboardList,
  UserRound,
  CalendarDays,
  Building2,
  Users,
  ShieldCheck,
  Trophy,
} from "lucide-react";
import type { DashboardNavItem } from "@/components/dashboard-shell";

export const playerNav: DashboardNavItem[] = [
  { href: "/dashboard/player", label: "Overview", icon: LayoutDashboard },
  { href: "/applications", label: "My applications", icon: ClipboardList },
  { href: "/groups", label: "Find groups", icon: Trophy },
  { href: "/profile", label: "Profile", icon: UserRound },
];

export const operatorNav: DashboardNavItem[] = [
  { href: "/dashboard/operator", label: "Overview", icon: LayoutDashboard },
  { href: "/fields", label: "Browse fields", icon: Building2 },
  { href: "/profile", label: "Profile", icon: UserRound },
];

export const adminNav: DashboardNavItem[] = [
  { href: "/dashboard/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/fields", label: "Fields", icon: Building2 },
  { href: "/groups", label: "Groups", icon: Users },
  { href: "/profile", label: "Profile", icon: UserRound },
];

export const iconMap = {
  LayoutDashboard,
  ClipboardList,
  UserRound,
  CalendarDays,
  Building2,
  Users,
  ShieldCheck,
  Trophy,
};
