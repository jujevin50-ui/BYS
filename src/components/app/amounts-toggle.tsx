"use client";

import { Eye, EyeOff } from "lucide-react";
import { useTrackRecord } from "@/lib/data/store";
import { cn } from "@/lib/utils";

/** Œil de la barre du haut : masque ou réaffiche tous les montants. */
export function AmountsToggle({ className }: { className?: string }) {
  const { hideAmounts, setHideAmounts } = useTrackRecord();
  const Icon = hideAmounts ? EyeOff : Eye;
  return (
    <button
      type="button"
      aria-label="Masquer les montants"
      aria-pressed={hideAmounts}
      onClick={() => setHideAmounts(!hideAmounts)}
      className={cn(
        "inline-flex size-8 shrink-0 items-center justify-center rounded-md transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
        hideAmounts ? "text-info" : "text-muted-foreground hover:text-foreground",
        className,
      )}
    >
      <Icon className="size-4" strokeWidth={1.75} />
    </button>
  );
}
