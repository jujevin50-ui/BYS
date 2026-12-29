import type { Analysis, Review, Trade } from "./types";

/** Étapes du récit d'un trade, dans l'ordre où elles se jouent. */
export type StepKey = "cover" | "htf" | "ltf" | "entry" | `m${number}` | "close" | "after";

export interface Shot {
  src: string;
  step: StepKey;
  label: string;
}

/** Captures d'une même zone : la première, puis les suivantes. */
export const joinShots = (first?: string | null, more?: string[] | null): string[] => [first, ...(more ?? [])].filter((s): s is string => !!s);

/** Inverse de `joinShots` : la première capture à part (elle sert de vignette), les suivantes ensuite. */
export const splitShots = ([first, ...more]: string[]) => ({ first, more: more.length ? more : undefined });

/** Captures « avant » d'un trade : la principale et celles ajoutées à sa suite. */
export const coversOf = (t: Pick<Trade, "analysis" | "screenshot">) => joinShots(t.analysis?.cover ?? t.screenshot, t.analysis?.moreCovers);

/** Toutes les captures d'un trade, la principale en premier, sans doublon. Source unique de la galerie et de la fiche. */
export function shotsOf(trade: Pick<Trade, "id" | "analysis" | "screenshot">, linked?: Analysis, reviews: Review[] = []): Shot[] {
  const an = trade.analysis ?? linked?.detail;
  const zone = (step: StepKey, label: string, first?: string, more?: string[]) =>
    joinShots(first, more).map((src, i) => ({ src, step, label: i ? `${label} ${i + 1}` : label }));
  const all: { src?: string; step: StepKey; label: string }[] = [
    ...zone("cover", "Principale", an?.cover, an?.moreCovers),
    { src: trade.screenshot, step: "cover", label: "Trade" },
    { src: linked?.screenshot, step: "cover", label: "Desk" },
    ...zone("htf", "HTF", an?.htf.screenshot, an?.htf.moreShots),
    ...zone("ltf", "LTF", an?.ltf.screenshot, an?.ltf.moreShots),
    ...zone("entry", "Entry", an?.entry.screenshot, an?.entry.moreShots),
    ...(an?.managementShots ?? []).flatMap((src, i) => zone(`m${i + 1}`, `M${i + 1}`, src, an?.managementMoreShots?.[i])),
    ...zone("close", "Close", an?.close?.screenshot, an?.close?.moreShots),
    ...reviews.map((r) => ({ src: r.tradeShots?.[trade.id], step: "after" as const, label: "Après" })),
  ];
  const seen = new Set<string>();
  return all.filter((s): s is Shot => !!s.src && !seen.has(s.src) && !!seen.add(s.src));
}
