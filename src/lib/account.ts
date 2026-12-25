import { format, parseISO } from "date-fns";
import { accountsOf, filterAccount, tradesOfAccount } from "@/lib/accounts";
import type { Trade, Trader, TraderFilter } from "@/lib/types";

/** Solde actuel = capital de départ + somme des P&L du trader. */
export function currentBalance(trader: Trader, trades: Trade[]) {
  return trader.account.initialBalance + trades.filter((t) => t.traderId === trader.id).reduce((s, t) => s + t.pnl, 0);
}

/** Montant risqué par trade (1R) selon le solde actuel et le % de risque. */
export function riskAmount(trader: Trader, trades: Trade[]) {
  return Math.round(currentBalance(trader, trades) * (trader.account.riskPercent / 100) * 100) / 100;
}

/**
 * Avancement vers l'objectif de gain, depuis l'ouverture des comptes (la période n'y change rien).
 * Seuls comptent les comptes affichés qui ont un objectif ; null si aucun n'en a.
 */
export function targetProgress(traders: Trader[], trades: Trade[], scope: TraderFilter, accountFilter: string) {
  const goals = filterAccount(
    traders
      .filter((t) => scope === "all" || t.id === scope)
      .flatMap((t) => accountsOf(t).map((a) => ({ traderId: t.id, accountId: a.id, target: a.initialBalance * ((a.targetPercent ?? 0) / 100) }))),
    accountFilter,
  ).filter((g) => g.target > 0);
  if (!goals.length) return null;
  const target = goals.reduce((s, g) => s + g.target, 0);
  const gain = goals.reduce((s, g) => s + tradesOfAccount(trades, g.traderId, g.accountId).reduce((sum, t) => sum + t.pnl, 0), 0);
  return { gain, target, ratio: gain / target };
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
