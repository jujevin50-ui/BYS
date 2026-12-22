import type { TradingSession } from "@/lib/types";

/** Session de marché d'après l'heure locale d'ouverture */
export function guessSession(d: Date): TradingSession {
  const h = d.getHours();
  if (h < 7) return "asia";
  if (h < 13) return "london";
  if (h < 16) return "overlap";
  return "newyork";
}
