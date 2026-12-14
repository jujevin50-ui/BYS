"use client";

import { Check, Users } from "lucide-react";
import { useTrackRecord } from "@/lib/data/store";
import type { TraderFilter } from "@/lib/types";
import { cn } from "@/lib/utils";
import { TraderAvatar } from "./trader-avatar";

/**
 * Sélecteur d'espace. Choisir un trader met TOUTE l'app à son nom :
 * dashboard, trade log, calendrier, bilans, stats, stratégies, compte et formulaire de trade.
 */
export function TraderSwitcher() {
  const { data, trader, setTrader } = useTrackRecord();
  const items: { id: TraderFilter; label: string }[] = [
    { id: "all", label: "Binôme" },
    ...data.traders.map((t) => ({ id: t.id, label: t.name })),
  ];
  return (
    <div role="radiogroup" aria-label="Espace" className="space-y-0.5">
      {items.map((it) => {
        const active = trader === it.id;
        const t = it.id === "all" ? null : data.traders.find((x) => x.id === it.id)!;
        return (
          <button
            key={it.id}
            role="radio"
            aria-checked={active}
            onClick={() => setTrader(it.id)}
            className={cn(
              "flex h-8 w-full items-center gap-2.5 rounded-md px-2 text-left text-[13px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
              active
                ? "bg-black/[0.07] font-medium text-foreground dark:bg-white/10"
                : "text-foreground/75 hover:bg-black/[0.04] hover:text-foreground dark:hover:bg-white/5",
            )}
          >
            {t ? (
              <TraderAvatar trader={t} size={18} />
            ) : (
              <span className="flex size-[18px] items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-blue-500 text-white">
                <Users className="size-2.5" strokeWidth={2.5} />
              </span>
            )}
            <span className="flex-1 truncate">{it.label}</span>
            {active && <Check className="size-3.5 text-primary" strokeWidth={2.25} />}
          </button>
        );
      })}
    </div>
  );
}

/** Version compacte (mobile). */
export function TraderSwitcherCompact() {
  const { data, trader, setTrader } = useTrackRecord();
  const items: { id: TraderFilter; label: string }[] = [
    { id: "all", label: "Binôme" },
    ...data.traders.map((t) => ({ id: t.id, label: t.name })),
  ];
  return (
    <div role="radiogroup" aria-label="Espace" className="inline-flex rounded-[9px] bg-black/[0.05] p-0.5 dark:bg-white/[0.07]">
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
