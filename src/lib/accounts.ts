import type { Trade, Trader, TraderAccount, TraderFilter, TraderId } from "@/lib/types";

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

/**
 * Choix du filtre de compte d'une page. Un seul membre : la valeur est l'id du compte.
 * Les deux membres : « membre:compte », car chacun a un compte principal.
 */
export function accountOptions(traders: Trader[], scope: TraderFilter) {
  return traders
    .filter((t) => scope === "all" || t.id === scope)
    .flatMap((t) => accountsOf(t).map((a) => ({ value: scope === "all" ? `${t.id}:${a.id}` : a.id, label: a.label, trader: t })));
}

/** Applique le filtre de compte d'une page (all = tous les comptes) */
export function filterAccount<T extends Pick<Trade, "accountId" | "traderId">>(trades: T[], filter: string) {
  if (filter === "all") return trades;
  return trades.filter((t) => filter === accountOfTrade(t) || filter === `${t.traderId}:${accountOfTrade(t)}`);
}

/** Compte à proposer pour un nouveau trade de ce membre, selon le filtre de la page */
export function defaultAccountFor(trader: Trader, filter: string) {
  return accountsOf(trader).find((a) => filter === a.id || filter === `${trader.id}:${a.id}`)?.id ?? MAIN;
}
