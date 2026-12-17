"use client";

import { useTrackRecord } from "@/lib/data/store";
import type { TraderId } from "@/lib/types";
import { cn } from "@/lib/utils";
import { TraderAvatar } from "./trader-avatar";

/**
 * Sélecteur de membre. Toutes les pages sont à son nom : trade log, calendrier, bilans, stats,
 * stratégies, compte, paramètres et formulaires. Seul le Dashboard a sa propre vue binôme.
 */
export function TraderSwitcher() {
  const { data, trader, setTrader } = useTrackRecord();
  return (
    <div role="radiogroup" aria-label="Membre" className="relative grid grid-cols-2 gap-0.5 rounded-xl bg-black/[0.06] p-0.5 dark:bg-white/[0.06]">
      {/* Pastille qui glisse sous le membre actif */}
      <span
        aria-hidden
        className="absolute inset-y-0.5 left-0.5 w-[calc(50%-3px)] rounded-[10px] bg-white/[0.16] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.1)] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{ transform: `translateX(${trader === data.traders[1]?.id ? "calc(100% + 2px)" : "0"})` }}
      />
      {data.traders.map((t) => {
        const active = trader === t.id;
        return (
          <button
            key={t.id}
            role="radio"
            aria-checked={active}
            onClick={() => setTrader(t.id)}
            className={cn(
              "relative flex h-7 items-center justify-center gap-1.5 rounded-[10px] px-1.5 text-[12px] text-white transition-all duration-200 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
              active ? "font-semibold" : "opacity-70 hover:opacity-100",
            )}
          >
            <span key={active ? "on" : "off"} className={active ? "nav-pop" : undefined}>
              <TraderAvatar trader={t} size={16} />
            </span>
            <span className="max-w-full truncate">{t.name}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Version compacte (mobile). */
export function TraderSwitcherCompact() {
  const { data, trader, setTrader } = useTrackRecord();
  const items: { id: TraderId; label: string }[] = data.traders.map((t) => ({ id: t.id, label: t.name }));
  return (
    <div role="radiogroup" aria-label="Membre" className="inline-flex rounded-[9px] bg-black/[0.05] p-0.5 dark:bg-white/[0.07]">
      {items.map((it) => (
        <button
          key={it.id}
          role="radio"
          aria-checked={trader === it.id}
          onClick={() => setTrader(it.id)}
          className={cn(
            "h-6 max-w-[90px] truncate rounded-[7px] px-2 text-[11px] font-medium transition-colors",
            trader === it.id ? "bg-card text-foreground shadow-soft dark:bg-white/15" : "text-muted-foreground",
          )}
        >
          {it.label}
        </button>
      ))}
    </div>
  );
}
