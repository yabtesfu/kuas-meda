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
  { href: "/dashboard/player", label: "Overview", labelAm: "አጠቃላይ እይታ", icon: LayoutDashboard },
  { href: "/applications", label: "My applications", labelAm: "የእኔ ማመልከቻዎች", icon: ClipboardList },
  { href: "/groups", label: "Find groups", labelAm: "ቡድኖች ይፈልጉ", icon: Trophy },
  { href: "/profile", label: "Profile", labelAm: "መገለጫ", icon: UserRound },
];

export const operatorNav: DashboardNavItem[] = [
  { href: "/dashboard/operator", label: "Overview", labelAm: "አጠቃላይ እይታ", icon: LayoutDashboard },
  { href: "/fields", label: "Browse fields", labelAm: "ሜዳዎችን ይመልከቱ", icon: Building2 },
  { href: "/profile", label: "Profile", labelAm: "መገለጫ", icon: UserRound },
];

export const adminNav: DashboardNavItem[] = [
  { href: "/dashboard/admin", label: "Overview", labelAm: "አጠቃላይ እይታ", icon: LayoutDashboard },
  { href: "/fields", label: "Fields", labelAm: "ሜዳዎች", icon: Building2 },
  { href: "/groups", label: "Groups", labelAm: "ቡድኖች", icon: Users },
  { href: "/profile", label: "Profile", labelAm: "መገለጫ", icon: UserRound },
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
