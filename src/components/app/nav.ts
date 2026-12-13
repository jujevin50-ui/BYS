import { CalendarDays, ChartColumn, LayoutDashboard, List, NotebookPen, type LucideIcon } from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export const MAIN_NAV: NavItem[] = [{ href: "/dashboard", label: "Dashboard", icon: LayoutDashboard }];

export const TOOLS_NAV: NavItem[] = [
  { href: "/trades", label: "Trade log", icon: List },
  { href: "/calendar", label: "Calendrier", icon: CalendarDays },
  { href: "/reviews", label: "Bilans", icon: NotebookPen },
  { href: "/stats", label: "Stats", icon: ChartColumn },
];
