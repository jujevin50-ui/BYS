import { format, parseISO } from "date-fns";
import type { Trade, Trader } from "@/lib/types";

/** Solde actuel = capital de départ + somme des P&L du trader. */
export function currentBalance(trader: Trader, trades: Trade[]) {
  return trader.account.initialBalance + trades.filter((t) => t.traderId === trader.id).reduce((s, t) => s + t.pnl, 0);
}

/** Montant risqué par trade (1R) selon le solde actuel et le % de risque. */
export function riskAmount(trader: Trader, trades: Trade[]) {
  return Math.round(currentBalance(trader, trades) * (trader.account.riskPercent / 100) * 100) / 100;
}

export interface BalancePoint {
  day: string;
  balance: number;
}

/** Évolution du solde, un point par jour tradé, en partant du capital initial. */
export function balanceSeries(trader: Trader, trades: Trade[]): BalancePoint[] {
  const mine = trades.filter((t) => t.traderId === trader.id).sort((a, b) => a.date.localeCompare(b.date));
  let bal = trader.account.initialBalance;
  const byDay = new Map<string, number>();
  for (const t of mine) {
    bal += t.pnl;
    byDay.set(format(parseISO(t.date), "yyyy-MM-dd"), Math.round(bal * 100) / 100);
  }
  const start = { day: trader.account.startDate, balance: trader.account.initialBalance };
  const points = [...byDay.entries()].map(([day, balance]) => ({ day, balance }));
  return points.length && points[0].day < start.day ? points : [start, ...points];
}

/** Drawdown max en % du plus haut solde atteint. */
export function maxDrawdownPct(series: BalancePoint[]) {
  let peak = -Infinity;
  let dd = 0;
  for (const p of series) {
    peak = Math.max(peak, p.balance);
    if (peak > 0) dd = Math.max(dd, (peak - p.balance) / peak);
  }
  return dd;
}

/** Rendement mensuel : P&L du mois rapporté au solde de début de mois. */
export function monthlyReturns(trader: Trader, trades: Trade[]) {
  const mine = trades.filter((t) => t.traderId === trader.id).sort((a, b) => a.date.localeCompare(b.date));
  let bal = trader.account.initialBalance;
  const months = new Map<string, { month: string; start: number; pnl: number; count: number }>();
  for (const t of mine) {
    const k = format(parseISO(t.date), "yyyy-MM");
    if (!months.has(k)) months.set(k, { month: k, start: bal, pnl: 0, count: 0 });
    const m = months.get(k)!;
    m.pnl += t.pnl;
    m.count++;
    bal += t.pnl;
  }
  return [...months.values()].map((m) => ({ ...m, pct: m.start ? m.pnl / m.start : 0 })).reverse();
}
