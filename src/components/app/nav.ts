import {
  CalendarDays,
  ChartColumn,
  Landmark,
  LayoutDashboard,
  List,
  NotebookPen,
  Settings,
  Radar,
  Target,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export const MAIN_NAV: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/desk", label: "Desk", icon: Radar },
];

export const JOURNAL_NAV: NavItem[] = [
  { href: "/trades", label: "Trade log", icon: List },
  { href: "/calendar", label: "Calendrier", icon: CalendarDays },
  { href: "/reviews", label: "Bilans", icon: NotebookPen },
  { href: "/stats", label: "Stats", icon: ChartColumn },
];

export const MANAGE_NAV: NavItem[] = [
  { href: "/strategies", label: "Stratégies", icon: Target },
  { href: "/account", label: "Compte", icon: Landmark },
];

export const SETTINGS_NAV: NavItem = { href: "/settings", label: "Paramètres", icon: Settings };

export const ALL_NAV: NavItem[] = [...MAIN_NAV, ...JOURNAL_NAV, ...MANAGE_NAV, SETTINGS_NAV];
