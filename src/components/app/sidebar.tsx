"use client";

import { endOfMonth, startOfMonth } from "date-fns";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo } from "react";
import { useTrackRecord } from "@/lib/data/store";
import { money, pnlClass } from "@/lib/format";
import { inRange } from "@/lib/periods";
import { cn } from "@/lib/utils";
import { MAIN_NAV, TOOLS_NAV, type NavItem } from "./nav";
import { SidebarFileHeader } from "./file-bar";
import { TraderAvatar } from "./trader-avatar";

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

export function Sidebar() {
  const pathname = usePathname();
  const { data } = useTrackRecord();

  const monthPnl = useMemo(() => {
    const now = new Date();
    const range = { from: startOfMonth(now), to: endOfMonth(now) };
    const res = { a: 0, b: 0 };
    for (const t of data.trades) if (inRange(t.date, range)) res[t.traderId] += t.pnl;
    return res;
  }, [data.trades]);

  return (
    <aside className="vibrancy hidden w-[216px] shrink-0 flex-col border-r md:flex">
      <SidebarFileHeader />
      <nav className="flex-1 space-y-1 overflow-y-auto px-2.5 py-3 scrollbar-thin">
        <Section>
          {MAIN_NAV.map((i) => (
            <NavLink key={i.href} item={i} active={pathname === i.href} />
          ))}
        </Section>
        <Section title="Traders">
          {data.traders.map((t) => {
            const href = `/trader/${t.id}`;
            const active = pathname === href;
            return (
              <Link
                key={t.id}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-7 items-center gap-2.5 rounded-md px-2 text-[13px] transition-colors duration-150",
                  active
                    ? "bg-black/[0.07] font-medium dark:bg-white/10"
                    : "text-foreground/75 hover:bg-black/[0.04] hover:text-foreground dark:hover:bg-white/5",
                )}
              >
                <TraderAvatar trader={t} size={16} />
                <span className="truncate">{t.name}</span>
              </Link>
            );
          })}
        </Section>
        <Section title="Journal">
          {TOOLS_NAV.map((i) => (
            <NavLink key={i.href} item={i} active={pathname.startsWith(i.href)} />
          ))}
        </Section>
      </nav>

      <div className="space-y-1 border-t p-2.5">
        <p className="px-2 pb-1 text-[11px] font-semibold text-muted-foreground/80">Ce mois-ci</p>
        {data.traders.map((t) => (
          <Link
            key={t.id}
            href={`/trader/${t.id}`}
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

/** Navigation compacte pour mobile (sous la titlebar). */
export function MobileNav() {
  const pathname = usePathname();
  const { data } = useTrackRecord();
  const items: NavItem[] = [
    ...MAIN_NAV,
    ...data.traders.map((t) => ({ href: `/trader/${t.id}`, label: t.name, icon: MAIN_NAV[0].icon })),
    ...TOOLS_NAV,
  ];
  return (
    <nav className="flex gap-1 overflow-x-auto border-b bg-window/80 px-3 py-2 backdrop-blur-xl scrollbar-thin md:hidden">
      {items.map((i) => {
        const active = pathname === i.href || (i.href !== "/dashboard" && pathname.startsWith(i.href));
        return (
          <Link
            key={i.href}
            href={i.href}
            className={cn(
              "shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors",
              active ? "bg-foreground text-background" : "text-muted-foreground hover:bg-accent",
            )}
          >
            {i.label}
          </Link>
        );
      })}
    </nav>
  );
}
