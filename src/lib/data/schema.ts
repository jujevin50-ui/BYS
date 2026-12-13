import type { Review, Trade, TrackRecord, Trader } from "@/lib/types";

export const DEFAULT_PAIRS = [
  "EURUSD",
  "GBPUSD",
  "USDJPY",
  "AUDUSD",
  "USDCAD",
  "USDCHF",
  "NZDUSD",
  "EURJPY",
  "GBPJPY",
  "EURGBP",
  "XAUUSD",
];

export const DEFAULT_SETUPS = [
  "Breakout",
  "Pullback",
  "Range",
  "Reversal",
  "Liquidity sweep",
  "Order block",
  "News",
];

export const DEFAULT_RULES = [
  "Risque ≤ 1 % par trade",
  "Plan de trading suivi",
  "Pas de revenge trading",
  "Stop loss posé à l'entrée",
  "Max 3 trades / jour",
];

export function createEmptyTrackRecord(nameA: string, nameB: string, name = "Track Record"): TrackRecord {
  const now = new Date().toISOString();
  const traders: [Trader, Trader] = [
    { id: "a", name: nameA.trim() || "Trader 1", color: "amber" },
    { id: "b", name: nameB.trim() || "Trader 2", color: "blue" },
  ];
  return {
    schemaVersion: 1,
    name,
    currency: "USD",
    createdAt: now,
    updatedAt: now,
    traders,
    trades: [],
    reviews: [],
    pairs: [...DEFAULT_PAIRS],
    setups: [...DEFAULT_SETUPS],
    rules: [...DEFAULT_RULES],
  };
}

export class InvalidFileError extends Error {}

/** Valide et normalise un JSON chargé depuis le disque. */
export function parseTrackRecord(raw: unknown): TrackRecord {
  if (!raw || typeof raw !== "object") throw new InvalidFileError("Fichier vide ou illisible.");
  const r = raw as Partial<TrackRecord>;
  if (!Array.isArray(r.traders) || r.traders.length !== 2)
    throw new InvalidFileError("Le fichier doit contenir exactement 2 traders.");
  if (!Array.isArray(r.trades)) throw new InvalidFileError("Liste de trades manquante.");

  const now = new Date().toISOString();
  const trades: Trade[] = r.trades.map((t) => ({
    ...t,
    tags: Array.isArray(t.tags) ? t.tags : [],
    notes: t.notes ?? "",
    r: Number(t.r) || 0,
    pnl: Number(t.pnl) || 0,
    entry: Number(t.entry) || 0,
    stopLoss: Number(t.stopLoss) || 0,
    takeProfit: Number(t.takeProfit) || 0,
    createdAt: t.createdAt ?? now,
    updatedAt: t.updatedAt ?? now,
  }));
  const reviews: Review[] = Array.isArray(r.reviews) ? r.reviews : [];

  return {
    schemaVersion: 1,
    name: r.name ?? "Track Record",
    currency: r.currency ?? "USD",
    createdAt: r.createdAt ?? now,
    updatedAt: r.updatedAt ?? now,
    traders: [
      { ...r.traders[0], id: "a", color: "amber" },
      { ...r.traders[1], id: "b", color: "blue" },
    ],
    trades,
    reviews,
    pairs: r.pairs?.length ? r.pairs : [...DEFAULT_PAIRS],
    setups: r.setups?.length ? r.setups : [...DEFAULT_SETUPS],
    rules: r.rules?.length ? r.rules : [...DEFAULT_RULES],
  };
}

export function serialize(data: TrackRecord) {
  return JSON.stringify(data, null, 2);
}
