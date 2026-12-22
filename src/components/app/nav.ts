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

/** Barre principale : les pages du quotidien. */
export const MAIN_NAV: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/desk", label: "Desk", icon: Radar },
  { href: "/trades", label: "Trade log", icon: List },
  { href: "/calendar", label: "Calendrier", icon: CalendarDays },
  { href: "/reviews", label: "Bilans", icon: NotebookPen },
  { href: "/stats", label: "Stats", icon: ChartColumn },
];

/** Menu « Gestion » : ce qu'on règle de temps en temps. */
export const MANAGE_NAV: NavItem[] = [
  { href: "/strategies", label: "Stratégie", icon: Target },
  { href: "/account", label: "Compte", icon: Landmark },
  { href: "/settings", label: "Paramètres", icon: Settings },
];

export const ALL_NAV: NavItem[] = [...MAIN_NAV, ...MANAGE_NAV];
