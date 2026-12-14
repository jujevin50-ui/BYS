import type {
  Review,
  ReviewInput,
  Strategy,
  StrategyInput,
  Trade,
  TradeInput,
  TrackRecord,
  Trader,
  TraderId,
} from "@/lib/types";
import { uid } from "@/lib/utils";
import { makeStrategy } from "./schema";

/* Fonctions pures : (état, payload) → nouvel état. Faciles à rejouer côté Supabase. */

const touch = (d: TrackRecord): TrackRecord => ({ ...d, updatedAt: new Date().toISOString() });

/** Crée la stratégie du trader si le setup saisi n'existe pas encore. */
function ensureStrategy(d: TrackRecord, traderId: TraderId, name: string): Strategy[] {
  if (!name || d.strategies.some((s) => s.traderId === traderId && s.name === name)) return d.strategies;
  return [...d.strategies, makeStrategy(traderId, name)];
}

export function addTrade(d: TrackRecord, input: TradeInput): { data: TrackRecord; trade: Trade } {
  const now = new Date().toISOString();
  const trade: Trade = { ...input, id: uid("t"), createdAt: now, updatedAt: now };
  const trades = [trade, ...d.trades].sort((a, b) => b.date.localeCompare(a.date));
  const pairs = d.pairs.includes(trade.pair) ? d.pairs : [...d.pairs, trade.pair];
  const strategies = ensureStrategy(d, trade.traderId, trade.setup);
  return { data: touch({ ...d, trades, pairs, strategies }), trade };
}

export function updateTrade(d: TrackRecord, id: string, patch: Partial<TradeInput>): TrackRecord {
  const trades = d.trades
    .map((t) => (t.id === id ? { ...t, ...patch, updatedAt: new Date().toISOString() } : t))
    .sort((a, b) => b.date.localeCompare(a.date));
  const updated = trades.find((t) => t.id === id);
  const strategies = updated ? ensureStrategy(d, updated.traderId, updated.setup) : d.strategies;
  return touch({ ...d, trades, strategies });
}

export function deleteTrade(d: TrackRecord, id: string): TrackRecord {
  return touch({ ...d, trades: d.trades.filter((t) => t.id !== id) });
}

export function upsertReview(d: TrackRecord, input: ReviewInput): { data: TrackRecord; review: Review } {
  const now = new Date().toISOString();
  const existing = d.reviews.find(
    (r) => r.traderId === input.traderId && r.period === input.period && r.periodKey === input.periodKey,
  );
  const review: Review = existing
    ? { ...existing, ...input, updatedAt: now }
    : { ...input, id: uid("r"), createdAt: now, updatedAt: now };
  const reviews = existing ? d.reviews.map((r) => (r.id === existing.id ? review : r)) : [review, ...d.reviews];
  return { data: touch({ ...d, reviews }), review };
}

export function deleteReview(d: TrackRecord, id: string): TrackRecord {
  return touch({ ...d, reviews: d.reviews.filter((r) => r.id !== id) });
}

/* ------------------------------ Traders ------------------------------ */

export function updateTrader(d: TrackRecord, id: TraderId, patch: Partial<Omit<Trader, "id" | "color">>): TrackRecord {
  return touch({
    ...d,
    traders: d.traders.map((t) =>
      t.id === id ? { ...t, ...patch, account: { ...t.account, ...(patch.account ?? {}) } } : t,
    ) as TrackRecord["traders"],
  });
}

/* ----------------------------- Stratégies ---------------------------- */

export function upsertStrategy(d: TrackRecord, input: StrategyInput, id?: string): TrackRecord {
  const now = new Date().toISOString();
  if (!id) {
    return touch({ ...d, strategies: [...d.strategies, { ...input, id: uid("s"), createdAt: now, updatedAt: now }] });
  }
  const before = d.strategies.find((s) => s.id === id);
  const strategies = d.strategies.map((s) => (s.id === id ? { ...s, ...input, updatedAt: now } : s));
  // Renommage : on répercute sur les trades du trader
  const trades =
    before && before.name !== input.name
      ? d.trades.map((t) => (t.traderId === before.traderId && t.setup === before.name ? { ...t, setup: input.name } : t))
      : d.trades;
  return touch({ ...d, strategies, trades });
}

export function deleteStrategy(d: TrackRecord, id: string): TrackRecord {
  return touch({ ...d, strategies: d.strategies.filter((s) => s.id !== id) });
}

/* ----------------------------- Paramètres ---------------------------- */

export function updateSettings(d: TrackRecord, patch: Partial<Pick<TrackRecord, "name" | "currency" | "pairs">>): TrackRecord {
  return touch({ ...d, ...patch });
}
