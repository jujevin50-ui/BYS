import type { Trade, Trader } from "@/lib/types";

/** Score du setup : somme des points des confluences cochées, sur le maximum possible du trader. */
export function setupScore(ids: string[] | undefined, trader: Trader) {
  const picked = trader.confluences.filter((c) => ids?.includes(c.id));
  const score = picked.reduce((s, c) => s + c.points, 0);
  const max = trader.confluences.reduce((s, c) => s + Math.max(0, c.points), 0);
  return { score, max, ratio: max > 0 ? Math.max(0, Math.min(1, score / max)) : 0, picked };
}

/**
 * % P&L de chaque trade : P&L net / solde du compte juste avant le trade.
 * Calculé pour tous les trades en une passe (ordre chronologique, par trader).
 */
export function pnlPercentMap(trades: Trade[], traders: Trader[]) {
  const out = new Map<string, number>();
  for (const trader of traders) {
    let balance = trader.account.initialBalance;
    const own = trades.filter((t) => t.traderId === trader.id).sort((a, b) => a.date.localeCompare(b.date));
    for (const t of own) {
      out.set(t.id, balance > 0 ? t.pnl / balance : 0);
      balance += t.pnl;
    }
  }
  return out;
}
