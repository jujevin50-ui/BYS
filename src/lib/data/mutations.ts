import type {
  Analysis,
  AnalysisFeedback,
  AnalysisInput,
  AnalysisStatus,
  OpenPosition,
  OpenPositionInput,
  Review,
  ReviewInput,
  Strategy,
  StrategyInput,
  Trade,
  TradeInput,
  TrackRecord,
  Trader,
  TraderId, ExitType } from "@/lib/types";
import { uid } from "@/lib/utils";
import { ignoreExternal } from "@/lib/myfxbook/merge";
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
  return touch(ignoreExternal({ ...d, trades: d.trades.filter((t) => t.id !== id) }, d.trades.find((t) => t.id === id)));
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

/* -------------------------- Positions en cours ------------------------- */

export function openPosition(d: TrackRecord, input: OpenPositionInput): { data: TrackRecord; position: OpenPosition } {
  const now = new Date().toISOString();
  const position: OpenPosition = { ...input, id: uid("t"), createdAt: now, updatedAt: now };
  const analyses = input.analysisId
    ? d.analyses.map((a) => (a.id === input.analysisId ? { ...a, status: "triggered" as const, tradeId: position.id, updatedAt: now } : a))
    : d.analyses;
  const pairs = d.pairs.includes(position.pair) ? d.pairs : [...d.pairs, position.pair];
  const strategies = ensureStrategy(d, position.traderId, position.setup);
  return { data: touch({ ...d, openPositions: [position, ...d.openPositions], analyses, pairs, strategies }), position };
}

export function updatePosition(d: TrackRecord, id: string, patch: Partial<OpenPositionInput>): TrackRecord {
  const now = new Date().toISOString();
  return touch({ ...d, openPositions: d.openPositions.map((p) => (p.id === id ? { ...p, ...patch, updatedAt: now } : p)) });
}

/** Clôture : la position devient un trade (même id) et entre dans les stats. */
export function closePosition(
  d: TrackRecord,
  id: string,
  result: { r: number; pnl: number; gross?: number; riskPercent?: number; notes?: string; rating?: number; exitType?: ExitType; commission?: number; swap?: number },
): TrackRecord {
  const pos = d.openPositions.find((p) => p.id === id);
  if (!pos) return d;
  const now = new Date().toISOString();
  const { analysisId: _analysisId, ...rest } = pos;
  void _analysisId;
  const trade: Trade = {
    ...rest,
    r: result.r,
    pnl: result.pnl,
    gross: result.gross,
    riskPercent: result.riskPercent ?? pos.riskPercent,
    rating: result.rating,
    exit: result.exitType,
    commission: result.commission,
    swap: result.swap,
    exitDate: now,
    notes: result.notes ?? pos.notes,
    updatedAt: now,
  };
  const trades = [trade, ...d.trades].sort((a, b) => b.date.localeCompare(a.date));
  return touch({ ...d, trades, openPositions: d.openPositions.filter((p) => p.id !== id) });
}

export function deletePosition(d: TrackRecord, id: string): TrackRecord {
  const now = new Date().toISOString();
  const next: TrackRecord = {
    ...d,
    openPositions: d.openPositions.filter((p) => p.id !== id),
    // L'analyse liée repasse en surveillance
    analyses: d.analyses.map((a) => (a.tradeId === id ? { ...a, status: "watching" as const, tradeId: undefined, updatedAt: now } : a)),
  };
  return touch(ignoreExternal(next, d.openPositions.find((p) => p.id === id)));
}

/* ------------------------------ Analyses ------------------------------ */

export function upsertAnalysis(d: TrackRecord, input: AnalysisInput, id?: string): TrackRecord {
  const now = new Date().toISOString();
  if (!id) {
    const a: Analysis = { ...input, id: uid("a"), status: "watching", feedback: [], createdAt: now, updatedAt: now };
    return touch({ ...d, analyses: [a, ...d.analyses], pairs: d.pairs.includes(a.pair) ? d.pairs : [...d.pairs, a.pair] });
  }
  return touch({ ...d, analyses: d.analyses.map((a) => (a.id === id ? { ...a, ...input, updatedAt: now } : a)) });
}

export function setAnalysisStatus(d: TrackRecord, id: string, status: AnalysisStatus): TrackRecord {
  const now = new Date().toISOString();
  return touch({ ...d, analyses: d.analyses.map((a) => (a.id === id ? { ...a, status, updatedAt: now } : a)) });
}

/** Annule une analyse avec sa raison ; sur une analyse déjà annulée, ne change que la raison. */
export function cancelAnalysis(d: TrackRecord, id: string, reason: string): TrackRecord {
  const now = new Date().toISOString();
  return touch({
    ...d,
    analyses: d.analyses.map((a) =>
      a.id === id
        ? {
            ...a,
            status: "invalidated" as const,
            cancelReason: reason.trim() || undefined,
            // Annulées avant l'ajout de ce champ : leur dernière modification fait foi
            cancelledAt: a.status === "invalidated" ? (a.cancelledAt ?? a.updatedAt) : now,
            updatedAt: now,
          }
        : a,
    ),
  });
}

/** Avis du binôme : un seul avis par trader, remplacé s'il existe. */
export function setAnalysisFeedback(d: TrackRecord, id: string, fb: Omit<AnalysisFeedback, "at"> | { traderId: TraderId; remove: true }): TrackRecord {
  const now = new Date().toISOString();
  return touch({
    ...d,
    analyses: d.analyses.map((a) => {
      if (a.id !== id) return a;
      const others = a.feedback.filter((f) => f.traderId !== fb.traderId);
      return { ...a, feedback: "remove" in fb ? others : [...others, { ...fb, at: now }], updatedAt: now };
    }),
  });
}

export function deleteAnalysis(d: TrackRecord, id: string): TrackRecord {
  return touch({ ...d, analyses: d.analyses.filter((a) => a.id !== id) });
}
