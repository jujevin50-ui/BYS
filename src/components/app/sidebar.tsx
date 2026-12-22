"use client";

import { ChevronDown, MoreHorizontal, Settings2 } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { AmountsToggle } from "./amounts-toggle";
import { MAIN_NAV, MANAGE_NAV, type NavItem } from "./nav";
import { RefreshLogo } from "./refresh-logo";
import { TraderSwitcher } from "./trader-switcher";

const isActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(href + "/");

/** Menu de pages secondaires (« Gestion » sur ordinateur, « Plus » sur téléphone). */
function PagesMenu({ items, children, side }: { items: NavItem[]; children: React.ReactNode; side?: "top" }) {
  const pathname = usePathname();
  const router = useRouter();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
      <DropdownMenuContent align="end" side={side}>
        {items.map((i) => (
          <DropdownMenuItem key={i.href} onSelect={() => router.push(i.href)} className={cn(isActive(pathname, i.href) && "font-semibold")}>
            <i.icon />
            {i.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Barre du haut (ordinateur) : pages du quotidien à gauche, membre et gestion à droite. */
export function TopNav() {
  const pathname = usePathname();
  // Boutons plutôt que liens : pas d'adresse affichée par le navigateur en bas de l'écran au survol
  const router = useRouter();
  const refs = useRef(new Map<string, HTMLButtonElement>());
  const [line, setLine] = useState<{ left: number; width: number } | null>(null);
  const [ready, setReady] = useState(false);

  const activeHref = MAIN_NAV.find((i) => isActive(pathname, i.href))?.href;
  const managed = MANAGE_NAV.find((i) => isActive(pathname, i.href));

  const sync = useCallback(() => {
    const el = activeHref ? refs.current.get(activeHref) : null;
    setLine(el ? { left: el.offsetLeft, width: el.offsetWidth } : null);
  }, [activeHref]);

  useLayoutEffect(() => {
    sync();
    // Pas de glissement à la première mesure : le trait apparaît directement en place
    const id = requestAnimationFrame(() => setReady(true));
    const ro = new ResizeObserver(sync);
    refs.current.forEach((el) => ro.observe(el));
    return () => {
      cancelAnimationFrame(id);
      ro.disconnect();
    };
  }, [sync]);

  return (
    <header className="topbar-enter relative z-20 hidden h-[60px] shrink-0 items-center gap-4 border-b px-4 md:flex lg:gap-8 lg:px-8">
      <RefreshLogo size={24} className="-ml-1.5 text-[15px]" />

      <nav aria-label="Navigation principale" className="relative flex h-full items-center gap-4 lg:gap-7">
        {MAIN_NAV.map((item) => {
          const on = item.href === activeHref;
          return (
            <button
              key={item.href}
              type="button"
              onClick={() => router.push(item.href)}
              onMouseEnter={() => router.prefetch(item.href)}
              ref={(el) => {
                if (el) refs.current.set(item.href, el);
                else refs.current.delete(item.href);
              }}
              aria-current={on ? "page" : undefined}
              className={cn(
                "h-full whitespace-nowrap text-[13px] font-medium transition-colors focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
                on ? "text-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {item.label}
            </button>
          );
        })}
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute -bottom-px left-0 h-[2px] bg-info",
            ready && "transition-[transform,width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
            !line && "opacity-0",
          )}
          style={{ width: line?.width ?? 0, transform: `translateX(${line?.left ?? 0}px)` }}
        />
      </nav>

      <div className="ml-auto flex items-center gap-2 lg:gap-4">
        <AmountsToggle />
        <TraderSwitcher />
        <PagesMenu items={MANAGE_NAV}>
          <button
            type="button"
            aria-label="Gestion"
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-[13px] font-medium transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
              managed ? "text-info" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Settings2 className="size-4" strokeWidth={1.75} />
            <span className="hidden lg:inline">{managed?.label ?? "Gestion"}</span>
            <ChevronDown className="size-3.5" />
          </button>
        </PagesMenu>
      </div>
    </header>
  );
}

const TAB_HREFS = ["/dashboard", "/desk", "/trades", "/reviews"];
const TABS = MAIN_NAV.filter((i) => TAB_HREFS.includes(i.href));
const MORE = [...MAIN_NAV.filter((i) => !TAB_HREFS.includes(i.href)), ...MANAGE_NAV];

/** Barre du bas (téléphone) : les quatre pages les plus utilisées, le reste sous « Plus ». */
export function MobileNav() {
  const pathname = usePathname();
  const router = useRouter();
  const more = MORE.find((i) => isActive(pathname, i.href));
  const tab = "flex min-w-0 flex-1 flex-col items-center gap-1 pb-2 pt-2.5 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/40";
  return (
    <nav aria-label="Navigation principale" className="flex shrink-0 border-t bg-card pb-[env(safe-area-inset-bottom)] md:hidden">
      {TABS.map((i) => {
        const on = isActive(pathname, i.href);
        return (
          <button key={i.href} type="button" aria-current={on ? "page" : undefined} onClick={() => router.push(i.href)} className={cn(tab, on ? "text-info" : "text-muted-foreground")}>
            <i.icon className="size-5" strokeWidth={1.75} />
            {i.label}
          </button>
        );
      })}
      <PagesMenu items={MORE} side="top">
        <button type="button" className={cn(tab, more ? "text-info" : "text-muted-foreground")}>
          <MoreHorizontal className="size-5" strokeWidth={1.75} />
          <span className="max-w-full truncate">{more?.label ?? "Plus"}</span>
        </button>
      </PagesMenu>
    </nav>
  );
}
