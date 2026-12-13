import type { Review, ReviewInput, Trade, TradeInput, TrackRecord } from "@/lib/types";
import { uid } from "@/lib/utils";

/* Fonctions pures : (état, payload) → nouvel état. Faciles à rejouer côté Supabase. */

const touch = (d: TrackRecord): TrackRecord => ({ ...d, updatedAt: new Date().toISOString() });

export function addTrade(d: TrackRecord, input: TradeInput): { data: TrackRecord; trade: Trade } {
  const now = new Date().toISOString();
  const trade: Trade = { ...input, id: uid("t"), createdAt: now, updatedAt: now };
  const trades = [trade, ...d.trades].sort((a, b) => b.date.localeCompare(a.date));
  const pairs = d.pairs.includes(trade.pair) ? d.pairs : [...d.pairs, trade.pair];
  const setups = !trade.setup || d.setups.includes(trade.setup) ? d.setups : [...d.setups, trade.setup];
  return { data: touch({ ...d, trades, pairs, setups }), trade };
}

export function updateTrade(d: TrackRecord, id: string, patch: Partial<TradeInput>): TrackRecord {
  const trades = d.trades
    .map((t) => (t.id === id ? { ...t, ...patch, updatedAt: new Date().toISOString() } : t))
    .sort((a, b) => b.date.localeCompare(a.date));
  return touch({ ...d, trades });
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

export function renameTrader(d: TrackRecord, id: "a" | "b", name: string): TrackRecord {
  return touch({
    ...d,
    traders: d.traders.map((t) => (t.id === id ? { ...t, name } : t)) as TrackRecord["traders"],
  });
}
