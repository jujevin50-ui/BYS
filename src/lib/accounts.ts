import type { Trade, Trader, TraderAccount, TraderId } from "@/lib/types";

export const MAIN = "main";
export type AccountRef = TraderAccount & { id: string; name: string; /** « 001 - Nom » */ label: string };

export function accountsOf(trader: Trader): AccountRef[] {
  const list = [
    { ...trader.account, id: MAIN, name: trader.account.name || trader.account.broker || "Compte principal" },
    ...(trader.otherAccounts ?? []).map((a, i) => ({ ...a, id: a.id ?? `acc${i}`, name: a.name || a.broker || `Compte ${i + 2}` })),
  ];
  return list.map((a, i) => ({ ...a, label: `${String(i + 1).padStart(3, "0")} - ${a.name}` }));
}

export const accountOfTrade = (t: Pick<Trade, "accountId">) => t.accountId ?? MAIN;

/** Trader « vu » à travers un de ses comptes : réutilise les calculs de solde / R. */
export function viaAccount(trader: Trader, accountId: string): Trader {
  const acc = accountsOf(trader).find((a) => a.id === accountId);
  return acc ? { ...trader, account: acc } : trader;
}

export function tradesOfAccount<T extends Pick<Trade, "accountId" | "traderId">>(trades: T[], traderId: TraderId, accountId: string) {
  return trades.filter((t) => t.traderId === traderId && accountOfTrade(t) === accountId);
}

/** Filtre de compte des pages (all = tous les comptes) */
export function filterAccount<T extends Pick<Trade, "accountId">>(trades: T[], accountId: string) {
  return accountId === "all" ? trades : trades.filter((t) => accountOfTrade(t) === accountId);
}
