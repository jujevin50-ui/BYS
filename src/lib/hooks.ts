"use client";

import { useEffect, useMemo, useState } from "react";
import { useTrackRecord } from "@/lib/data/store";
import { inRange, previousRange, rangeFor } from "@/lib/periods";
import { filterTrader } from "@/lib/stats";
import type { TraderFilter, TraderId } from "@/lib/types";

/** Trades filtrés par la période + le trader de la barre du haut (ou un trader forcé). */
export function useFilteredTrades(forceTrader?: TraderFilter) {
  const { data, period, trader } = useTrackRecord();
  const who = forceTrader ?? trader;
  return useMemo(() => {
    const range = rangeFor(period);
    const prev = previousRange(range);
    const scoped = filterTrader(data.trades, who);
    return {
      range,
      trader: who,
      all: scoped,
      trades: scoped.filter((t) => inRange(t.date, range)),
      prevTrades: prev ? scoped.filter((t) => inRange(t.date, prev)) : null,
    };
  }, [data.trades, period, who]);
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
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const on = () => setReduced(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return reduced;
}

/** Couleurs CSS des traders (pour Recharts qui a besoin de valeurs concrètes). */
export const TRADER_VAR: Record<TraderId, string> = {
  a: "hsl(var(--trader-a))",
  b: "hsl(var(--trader-b))",
};
export const GAIN = "hsl(var(--gain))";
export const LOSS = "hsl(var(--loss))";
