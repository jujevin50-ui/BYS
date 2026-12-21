"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { SidebarFileHeader } from "./file-bar";
import { ALL_NAV, JOURNAL_NAV, MAIN_NAV, MANAGE_NAV, SETTINGS_NAV, type NavItem } from "./nav";
import { TraderSwitcher, TraderSwitcherCompact } from "./trader-switcher";

function NavLink({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = item.icon;
  const router = useRouter();
  // Bouton plutôt que lien : le navigateur n'affiche pas l'adresse en bas de l'écran au survol
  return (
    <button
      type="button"
      onClick={() => router.push(item.href)}
      onMouseEnter={() => router.prefetch(item.href)}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex h-9 w-full items-center gap-2.5 rounded-xl px-2.5 text-[13.5px] font-medium transition-all duration-200 ease-out active:scale-[0.97]",
        "before:absolute before:left-0 before:top-1/2 before:h-4 before:w-[3px] before:translate-x-0 before:-translate-y-1/2 before:rounded-full before:bg-[hsl(var(--sidebar-tint))] before:transition-transform before:duration-300 before:ease-out",
        active
          ? "bg-white/[0.14] text-white shadow-[inset_0_0_0_1px_rgb(255_255_255/0.08)] before:scale-y-100"
          : "text-white before:scale-y-0 hover:translate-x-0.5 hover:bg-white/[0.07]",
      )}
    >
      <Icon key={active ? "on" : "off"} className={cn("size-4 transition-colors duration-300", active ? "nav-pop text-[hsl(var(--sidebar-tint))]" : "text-white")} strokeWidth={2} />
      <span className="truncate">{item.label}</span>
    </button>
  );
}

function Section({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-0.5">
      {title && <p className="px-2 pb-1 pt-3 text-[10.5px] font-semibold uppercase tracking-wider text-white">{title}</p>}
      {children}
    </div>
  );
}

const isActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(href + "/");

export function Sidebar() {
  const pathname = usePathname();
  return (
    <aside className="sidebar-shell dark relative hidden w-[216px] shrink-0 flex-col overflow-hidden border-r text-foreground shadow-[4px_0_24px_-12px_rgb(0_0_0/0.35)] md:flex">
      <SidebarFileHeader />
      <nav className="flex-1 space-y-1 overflow-y-auto px-2.5 py-2 scrollbar-thin">
        <Section title="Vue d'ensemble">
          {MAIN_NAV.map((i) => (
            <NavLink key={i.href} item={i} active={isActive(pathname, i.href)} />
          ))}
        </Section>
        <Section title="Membre">
          <TraderSwitcher />
        </Section>
        <Section title="Journal">
          {JOURNAL_NAV.map((i) => (
            <NavLink key={i.href} item={i} active={isActive(pathname, i.href)} />
          ))}
        </Section>
        <Section title="Gestion">
          {MANAGE_NAV.map((i) => (
            <NavLink key={i.href} item={i} active={isActive(pathname, i.href)} />
          ))}
          <NavLink item={SETTINGS_NAV} active={isActive(pathname, SETTINGS_NAV.href)} />
        </Section>
      </nav>
    </aside>
  );
}

/** Navigation compacte pour mobile (sous la barre du haut). */
export function MobileNav() {
  const pathname = usePathname();
  return (
    <div className="space-y-2 border-b bg-window px-3 py-2 md:hidden">
      <TraderSwitcherCompact />
      <nav className="flex gap-1 overflow-x-auto scrollbar-thin">
        {ALL_NAV.map((i) => (
          <Link
            key={i.href}
            href={i.href}
            className={cn(
              "shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors",
              isActive(pathname, i.href) ? "bg-foreground text-background" : "text-muted-foreground hover:bg-accent",
            )}
          >
            {i.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
