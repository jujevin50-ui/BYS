import type { Analysis, Review, Trade } from "./types";

/** Étapes du récit d'un trade, dans l'ordre où elles se jouent. */
export type StepKey = "cover" | "htf" | "ltf" | "entry" | `m${number}` | "close" | "after";

export interface Shot {
  src: string;
  step: StepKey;
  label: string;
}

/** Toutes les captures d'un trade, la principale en premier, sans doublon. Source unique de la galerie et de la fiche. */
export function shotsOf(trade: Pick<Trade, "id" | "analysis" | "screenshot">, linked?: Analysis, reviews: Review[] = []): Shot[] {
  const an = trade.analysis ?? linked?.detail;
  const all: { src?: string; step: StepKey; label: string }[] = [
    { src: an?.cover, step: "cover", label: "Principale" },
    { src: trade.screenshot, step: "cover", label: "Trade" },
    { src: linked?.screenshot, step: "cover", label: "Desk" },
    { src: an?.htf.screenshot, step: "htf", label: "HTF" },
    { src: an?.ltf.screenshot, step: "ltf", label: "LTF" },
    { src: an?.entry.screenshot, step: "entry", label: "Entry" },
    ...(an?.managementShots ?? []).map((src, i) => ({ src, step: `m${i + 1}` as const, label: `M${i + 1}` })),
    { src: an?.close?.screenshot, step: "close", label: "Close" },
    ...reviews.map((r) => ({ src: r.tradeShots?.[trade.id], step: "after" as const, label: "Après" })),
  ];
  const seen = new Set<string>();
  return all.filter((s): s is Shot => !!s.src && !seen.has(s.src) && !!seen.add(s.src));
}
