"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { useTrackRecord } from "@/lib/data/store";
import { inRange, previousRange, rangeFor } from "@/lib/periods";
import { filterTrader } from "@/lib/stats";
import { filterAccount } from "@/lib/accounts";
import type { TraderFilter, TraderId } from "@/lib/types";
import { readStored, usePersistentState } from "@/lib/use-persistent-state";

/**
 * Réglage d'affichage mémorisé, propre au membre actif : filtre, tri, vue, section dépliée…
 * Tout nouveau réglage d'une page passe par ici, pour que chacun garde les siens.
 * L'ancienne valeur commune aux deux membres (`name` seul) sert de point de départ.
 */
export function useTraderState<T>(name: string, initial: T, valid?: (v: unknown) => v is T, where: "local" | "session" = "local") {
  const { trader } = useTrackRecord();
  return usePersistentState<T>(`${name}-${trader}`, readStored(name, initial, valid, where), valid, where);
}

/**
 * Retire les paramètres de l'adresse une fois appliqués (?setup=, ?day=, ?period=).
 * Sinon ils s'appliqueraient de nouveau, à l'autre membre, en changeant de membre.
 */
export function useConsumedParams(present: boolean) {
  const pathname = usePathname();
  useEffect(() => {
    if (present) window.history.replaceState(null, "", pathname);
  }, [present, pathname]);
}

/** Trades filtrés par la période et le compte de la page + le membre actif (ou un membre forcé). */
export function useFilteredTrades(forceTrader?: TraderFilter) {
  const { data, period, trader, accountFilter: acc } = useTrackRecord();
  const who = forceTrader ?? trader;
  return useMemo(() => {
    const range = rangeFor(period);
    const prev = previousRange(range);
    const scoped = filterAccount(filterTrader(data.trades, who), acc);
    return {
      range,
      trader: who,
      all: scoped,
      trades: scoped.filter((t) => inRange(t.date, range)),
      prevTrades: prev ? scoped.filter((t) => inRange(t.date, prev)) : null,
    };
  }, [data.trades, period, who, acc]);
}

export function useTraders() {
  const { data } = useTrackRecord();
  return useMemo(() => {
    const byId = Object.fromEntries(data.traders.map((t) => [t.id, t])) as Record<
      TraderId,
      (typeof data.traders)[number]
    >;
    return { list: data.traders, byId };
  }, [data.traders]);
}

export function usePrefersReducedMotion() {
  return useMediaQuery("(prefers-reduced-motion: reduce)");
}

export function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(query);
    setMatches(mq.matches);
    const on = () => setMatches(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [query]);
  return matches;
}

/** Couleurs concrètes pour Recharts */
export const GAIN = "hsl(var(--chart-gain))";
export const LOSS = "hsl(var(--chart-loss))";
