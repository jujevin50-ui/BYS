"use client";

import { endOfMonth, startOfMonth } from "date-fns";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo } from "react";
import { useTrackRecord } from "@/lib/data/store";
import { money, pnlClass } from "@/lib/format";
import { inRange } from "@/lib/periods";
import { cn } from "@/lib/utils";
import { SidebarFileHeader } from "./file-bar";
import { ALL_NAV, JOURNAL_NAV, MAIN_NAV, MANAGE_NAV, SETTINGS_NAV, type NavItem } from "./nav";
import { TraderAvatar } from "./trader-avatar";
import { TraderSwitcher, TraderSwitcherCompact } from "./trader-switcher";

function NavLink({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-7 items-center gap-2.5 rounded-md px-2 text-[13px] transition-colors duration-150",
        active
          ? "bg-black/[0.07] font-medium text-foreground dark:bg-white/10"
          : "text-foreground/75 hover:bg-black/[0.04] hover:text-foreground dark:hover:bg-white/5",
      )}
    >
      <Icon className={cn("size-4", active ? "text-primary" : "text-muted-foreground")} strokeWidth={1.75} />
      <span className="truncate">{item.label}</span>
    </Link>
  );
}

function Section({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-0.5">
      {title && <p className="px-2 pb-1 pt-3 text-[11px] font-semibold text-muted-foreground/80">{title}</p>}
      {children}
    </div>
  );
}

const isActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(href + "/");

export function Sidebar() {
  const pathname = usePathname();
  const { data, trader } = useTrackRecord();

  const monthPnl = useMemo(() => {
    const now = new Date();
    const range = { from: startOfMonth(now), to: endOfMonth(now) };
    const res = { a: 0, b: 0 };
    for (const t of data.trades) if (inRange(t.date, range)) res[t.traderId] += t.pnl;
    return res;
  }, [data.trades]);

  const shown = trader === "all" ? data.traders : data.traders.filter((t) => t.id === trader);

  return (
    <aside className="vibrancy hidden w-[216px] shrink-0 flex-col border-r md:flex">
      <SidebarFileHeader />
      <nav className="flex-1 space-y-1 overflow-y-auto px-2.5 py-2 scrollbar-thin">
        <Section title="Espace">
          <TraderSwitcher />
        </Section>
        <Section title="Vue d'ensemble">
          {MAIN_NAV.map((i) => (
            <NavLink key={i.href} item={i} active={isActive(pathname, i.href)} />
          ))}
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

      <div className="space-y-1 border-t p-2.5">
        <p className="px-2 pb-1 text-[11px] font-semibold text-muted-foreground/80">Ce mois-ci</p>
        {shown.map((t) => (
          <Link
            key={t.id}
            href="/account"
            className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 transition-colors hover:bg-black/[0.04] dark:hover:bg-white/5"
          >
            <TraderAvatar trader={t} size={26} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12px] font-medium">{t.name}</p>
              <p className={cn("tabular text-[12px] font-semibold", pnlClass(monthPnl[t.id]))}>
                {money(monthPnl[t.id], data.currency, { sign: true })}
              </p>
            </div>
          </Link>
        ))}
      </div>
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
