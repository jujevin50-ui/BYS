"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, useCallback, useLayoutEffect, useRef, useState } from "react";
import { Tooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { SaveButtonConnected } from "./file-bar";
import { SjLogo } from "./logo";
import { ALL_NAV, JOURNAL_NAV, MAIN_NAV, MANAGE_NAV, SETTINGS_NAV, type NavItem } from "./nav";
import { TraderSwitcher, TraderSwitcherCompact } from "./trader-switcher";
import { useStore } from "@/lib/data/store";

const isActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(href + "/");

const GROUPS: NavItem[][] = [MAIN_NAV, JOURNAL_NAV, [...MANAGE_NAV, SETTINGS_NAV]];

type Box = { left: number; width: number } | null;

/** Mesure la position d'un lien dans la barre (pour les pastilles qui glissent). */
function measure(el: HTMLElement | null | undefined): Box {
  return el ? { left: el.offsetLeft, width: el.offsetWidth } : null;
}

/**
 * Barre de menu centrée (desktop). Une pastille glisse sous la page active,
 * une seconde, plus légère, suit la souris d'un lien à l'autre.
 */
export function TopNav() {
  const pathname = usePathname();
  const { repoLabel } = useStore();
  const linkRefs = useRef(new Map<string, HTMLAnchorElement>());
  const [active, setActive] = useState<Box>(null);
  const [hover, setHover] = useState<Box>(null);
  const [ready, setReady] = useState(false);

  const activeHref = ALL_NAV.find((i) => isActive(pathname, i.href))?.href;

  const sync = useCallback(() => {
    setActive(measure(activeHref ? linkRefs.current.get(activeHref) : null));
  }, [activeHref]);

  useLayoutEffect(() => {
    sync();
    // Pas de glissement à la première mesure : la pastille apparaît directement en place.
    const id = requestAnimationFrame(() => setReady(true));
    const ro = new ResizeObserver(sync);
    linkRefs.current.forEach((el) => ro.observe(el));
    return () => {
      cancelAnimationFrame(id);
      ro.disconnect();
    };
  }, [sync]);

  let index = 0;
  return (
    <header className="topbar-enter relative z-20 hidden h-[68px] shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-4 border-b bg-window px-4 md:grid lg:px-6">
      <p className="flex items-center gap-2 justify-self-start text-[17px] font-bold tracking-tight" title={repoLabel}>
        <SjLogo size={26} />
        BYS
      </p>

      <nav
        aria-label="Navigation principale"
        className="sidebar-shell navbar-shell dark relative flex items-center gap-0.5 rounded-2xl border p-1 shadow-[0_10px_30px_-14px_rgb(0_0_0/0.55)]"
        onMouseLeave={() => setHover(null)}
      >
        {/* Pastille de survol : suit la souris */}
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-y-1 left-0 rounded-xl bg-white/[0.08] transition-[transform,width,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
            hover ? "opacity-100" : "opacity-0",
          )}
          style={hover ? { width: hover.width, transform: `translateX(${hover.left}px)` } : { width: active?.width ?? 0, transform: `translateX(${active?.left ?? 0}px)` }}
        />
        {/* Pastille active : glisse vers la page ouverte avec un léger rebond */}
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-y-1 left-0 rounded-xl bg-white/[0.15] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.1),0_4px_14px_-6px_hsl(var(--sidebar-tint)/0.7)]",
            ready && "transition-[transform,width] duration-500 ease-[cubic-bezier(0.34,1.36,0.64,1)]",
            active ? "opacity-100" : "opacity-0",
          )}
          style={{ width: active?.width ?? 0, transform: `translateX(${active?.left ?? 0}px)` }}
        >
          <span className="absolute inset-x-3 -bottom-[3px] h-[3px] rounded-full bg-[hsl(var(--sidebar-tint))] shadow-[0_0_10px_hsl(var(--sidebar-tint))]" />
        </span>

        {GROUPS.map((group, g) => (
          <Fragment key={g}>
            {g > 0 && <span aria-hidden className="mx-1 h-5 w-px shrink-0 bg-white/10" />}
            {group.map((item) => {
              const on = item.href === activeHref;
              const Icon = item.icon;
              const delay = index++ * 35;
              return (
                <Tooltip key={item.href} content={item.label} side="bottom">
                  <Link
                    href={item.href}
                    ref={(el) => {
                      if (el) linkRefs.current.set(item.href, el);
                      else linkRefs.current.delete(item.href);
                    }}
                    aria-current={on ? "page" : undefined}
                    aria-label={item.label}
                    onMouseEnter={(e) => setHover(measure(e.currentTarget))}
                    onFocus={(e) => setHover(measure(e.currentTarget))}
                    style={{ animationDelay: `${delay + 120}ms` }}
                    className={cn(
                      "nav-item-enter relative z-10 flex h-9 shrink-0 items-center gap-2 rounded-xl px-2.5 text-[13px] font-medium text-white transition-[color,opacity,transform] duration-200 active:scale-[0.94] focus-visible:outline-none min-[1360px]:px-3",
                      on ? "opacity-100" : "opacity-70 hover:opacity-100",
                    )}
                  >
                    <Icon
                      key={on ? "on" : "off"}
                      className={cn("size-4 shrink-0 transition-colors duration-300", on ? "nav-pop text-[hsl(var(--sidebar-tint))]" : "text-white")}
                      strokeWidth={2}
                    />
                    <span className="hidden whitespace-nowrap min-[1360px]:inline">{item.label}</span>
                  </Link>
                </Tooltip>
              );
            })}
          </Fragment>
        ))}
      </nav>

      <div className="flex items-center gap-2 justify-self-end">
        <div className="sidebar-shell navbar-shell dark w-[176px] rounded-2xl border p-1">
          <TraderSwitcher />
        </div>
        <div className="sidebar-shell navbar-shell dark rounded-2xl border p-1">
          <SaveButtonConnected />
        </div>
      </div>
    </header>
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
