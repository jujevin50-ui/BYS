"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { RefreshLogo } from "./refresh-logo";
import {
  ALL_NAV,
  JOURNAL_NAV,
  MAIN_NAV,
  MANAGE_NAV,
  SETTINGS_NAV,
  type NavItem,
} from "./nav";
import { TraderSwitcher, TraderSwitcherCompact } from "./trader-switcher";

const isActive = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(href + "/");

const ITEMS: NavItem[] = [
  ...MAIN_NAV,
  ...JOURNAL_NAV,
  ...MANAGE_NAV,
  SETTINGS_NAV,
];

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
  // Boutons plutôt que liens : pas d'adresse affichée par le navigateur en bas de l'écran au survol
  const router = useRouter();
  const linkRefs = useRef(new Map<string, HTMLButtonElement>());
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
    <header className="topbar-enter relative z-20 hidden h-[64px] shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-4 border-b border-border/60 bg-background/80 px-4 backdrop-blur-xl md:grid lg:px-6">
      <RefreshLogo className="-ml-1.5 justify-self-start text-[17px]" />

      <nav
        aria-label="Navigation principale"
        className="navbar-shell dark relative flex items-center gap-0.5 rounded-full border p-1"
        onMouseLeave={() => setHover(null)}
      >
        {/* Pastille de survol : suit la souris */}
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-y-1 left-0 rounded-full bg-white/[0.05] transition-[transform,width,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
            hover ? "opacity-100" : "opacity-0",
          )}
          style={
            hover
              ? { width: hover.width, transform: `translateX(${hover.left}px)` }
              : {
                  width: active?.width ?? 0,
                  transform: `translateX(${active?.left ?? 0}px)`,
                }
          }
        />
        {/* Pastille active : glisse vers la page ouverte avec un léger rebond */}
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-y-1 left-0 rounded-full bg-white/[0.1] shadow-[inset_0_1px_0_rgb(255_255_255/0.08),inset_0_0_0_1px_rgb(255_255_255/0.06)]",
            ready &&
              "transition-[transform,width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
            active ? "opacity-100" : "opacity-0",
          )}
          style={{
            width: active?.width ?? 0,
            transform: `translateX(${active?.left ?? 0}px)`,
          }}
        />

        {ITEMS.map((item) => {
          const on = item.href === activeHref;
          const Icon = item.icon;
          const delay = index++ * 35;
          return (
            <button
                key={item.href}
                type="button"
                onClick={() => router.push(item.href)}
                ref={(el) => {
                  if (el) linkRefs.current.set(item.href, el);
                  else linkRefs.current.delete(item.href);
                }}
                aria-current={on ? "page" : undefined}
                aria-label={item.label}
                onMouseEnter={(e) => {
                  router.prefetch(item.href);
                  setHover(measure(e.currentTarget));
                }}
                onFocus={(e) => setHover(measure(e.currentTarget))}
                style={{ animationDelay: `${delay + 120}ms` }}
                className={cn(
                  "nav-item-enter relative z-10 flex h-9 shrink-0 items-center gap-2 rounded-full px-3 text-[13px] font-medium text-white transition-[color,opacity,transform] duration-200 active:scale-[0.94] focus-visible:outline-none min-[1360px]:px-3.5",
                  on ? "opacity-100" : "opacity-55 hover:opacity-90",
                )}
              >
                <Icon
                  className="size-[15px] shrink-0"
                  strokeWidth={1.8}
                />
                <span className="hidden whitespace-nowrap min-[1360px]:inline">
                  {item.label}
                </span>
              </button>
          );
        })}
      </nav>

      <div className="flex items-center gap-2 justify-self-end">
        <div className="navbar-shell dark w-[176px] rounded-full border p-1 [&>div]:rounded-full [&>div]:bg-transparent [&_button]:rounded-full [&_span[aria-hidden]]:rounded-full [&_span[aria-hidden]]:bg-white/[0.1]">
          <TraderSwitcher />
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
              isActive(pathname, i.href)
                ? "bg-foreground text-background"
                : "text-muted-foreground hover:bg-accent",
            )}
          >
            {i.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
