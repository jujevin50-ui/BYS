"use client";

import { useTrackRecord } from "@/lib/data/store";
import { cn } from "@/lib/utils";
import { TraderDot } from "./trader-avatar";

/**
 * Sélecteur de membre. Toutes les pages sont à son nom : trade log, calendrier, bilans, stats,
 * stratégies, compte, paramètres et formulaires. Seul le Dashboard a sa propre vue binôme.
 */
export function TraderSwitcher() {
  const { data, trader, setTrader } = useTrackRecord();
  return (
    <div role="radiogroup" aria-label="Membre" className="flex rounded-lg border p-0.5">
      {data.traders.map((t) => {
        const active = trader === t.id;
        return (
          <button
            key={t.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => setTrader(t.id)}
            className={cn(
              "flex h-7 items-center gap-1.5 rounded-md px-2.5 text-[12px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
              active ? "bg-foreground/10 text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <TraderDot id={t.id} />
            <span className="max-w-[90px] truncate">{t.name}</span>
          </button>
        );
      })}
    </div>
  );
}
