"use client";

import Link from "next/link";
import { setupScore } from "@/lib/score";
import type { Trader } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ScoreRing } from "./score-ring";

/** Coche les confluences du trader (définies dans ses paramètres) ; le score se met à jour en direct. */
export function ConfluencePicker({ trader, value, onChange }: { trader: Trader; value: string[]; onChange: (ids: string[]) => void }) {
  const { score, ratio, max } = setupScore(value, trader);
  if (!trader.confluences.length) {
    return (
      <p className="rounded-md border border-dashed px-3 py-2 text-[12px] text-muted-foreground">
        Aucune confluence définie.{" "}
        <Link href="/settings" className="text-primary hover:underline">
          Les ajouter dans Paramètres
        </Link>
      </p>
    );
  }
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Confluences">
        {trader.confluences.map((c) => {
          const on = value.includes(c.id);
          return (
            <button
              key={c.id}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(on ? value.filter((x) => x !== c.id) : [...value, c.id])}
              className={cn(
                "inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[12px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
                on ? "border-primary/40 bg-primary/10 text-primary" : "bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              {on ? "✓" : "+"} {c.label}
              <span className={cn("rounded-full px-1 text-[10px] tabular", on ? "bg-primary/15" : "bg-muted")}>
                {c.points > 0 ? `+${c.points}` : c.points}
              </span>
            </button>
          );
        })}
      </div>
      <div className="flex items-center gap-2 text-[12px] text-muted-foreground">
        Score du setup
        <ScoreRing score={score} ratio={ratio} className="text-foreground" />
        <span className="tabular">/ {max}</span>
      </div>
    </div>
  );
}
