import { format } from "date-fns";
import type { Analysis, Confluence, OpenPosition, Review, Strategy, Trade, TrackRecord, Trader, TraderAccount, TraderId } from "@/lib/types";
import { uid } from "@/lib/utils";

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

export const DEFAULT_SETUPS = ["Breakout", "Pullback", "Range", "Reversal"];

export const DEFAULT_RULES = [
  "Risque ≤ 1 % par trade",
  "Plan de trading suivi",
  "Pas de revenge trading",
  "Stop loss posé à l'entrée",
  "Max 3 trades / jour",
];

export const DEFAULT_CONFLUENCES: Omit<Confluence, "id">[] = [
  { label: "Tendance HTF alignée", points: 2 },
  { label: "Zone clé (S/R, OB)", points: 2 },
  { label: "Prise de liquidité", points: 1 },
  { label: "Structure LTF cassée", points: 1 },
  { label: "Session favorable", points: 1 },
  { label: "R:R ≥ 2", points: 1 },
];

export function defaultConfluences(): Confluence[] {
  return DEFAULT_CONFLUENCES.map((c) => ({ ...c, id: uid("c") }));
}

export function defaultAccount(): TraderAccount {
  return { broker: "", type: "live", initialBalance: 10_000, riskPercent: 1, startDate: format(new Date(), "yyyy-MM-dd") };
}

export function makeStrategy(traderId: TraderId, name: string, extra?: Partial<Strategy>): Strategy {
  const now = new Date().toISOString();
  return {
    id: uid("s"),
    traderId,
    name,
    description: "",
    timeframe: "",
    pairs: [],
    checklist: [],
    active: true,
    createdAt: now,
    updatedAt: now,
    ...extra,
  };
}

export function createEmptyTrackRecord(nameA: string, nameB: string, name = "Track Record"): TrackRecord {
  const now = new Date().toISOString();
  const traders: [Trader, Trader] = [
    { id: "a", name: nameA.trim() || "Trader 1", color: "amber", account: defaultAccount(), rules: [...DEFAULT_RULES], confluences: defaultConfluences() },
    { id: "b", name: nameB.trim() || "Trader 2", color: "blue", account: defaultAccount(), rules: [...DEFAULT_RULES], confluences: defaultConfluences() },
  ];
  return {
    schemaVersion: 4,
    name,
    currency: "USD",
    createdAt: now,
    updatedAt: now,
    traders,
    trades: [],
    reviews: [],
    strategies: (["a", "b"] as TraderId[]).flatMap((id) => DEFAULT_SETUPS.map((s) => makeStrategy(id, s))),
    openPositions: [],
    analyses: [],
    pairs: [...DEFAULT_PAIRS],
  };
}

export class InvalidFileError extends Error {}

/** Forme brute acceptée : version 3, ou versions 1 et 2 (migrées automatiquement). */
type RawTrackRecord = Partial<Omit<TrackRecord, "traders" | "schemaVersion">> & {
  schemaVersion?: number;
  traders?: Partial<Trader>[];
  setups?: string[];
  rules?: string[];
};

/** Valide, normalise et migre un JSON chargé depuis le disque. */
export function parseTrackRecord(raw: unknown): TrackRecord {
  if (!raw || typeof raw !== "object") throw new InvalidFileError("Fichier vide ou illisible.");
  const r = raw as RawTrackRecord;
  if (!Array.isArray(r.traders) || r.traders.length !== 2)
    throw new InvalidFileError("Le fichier doit contenir exactement 2 traders.");
  if (!Array.isArray(r.trades)) throw new InvalidFileError("Liste de trades manquante.");

  const now = new Date().toISOString();
  const trades: Trade[] = r.trades.map((t) => ({
    ...t,
    tags: Array.isArray(t.tags) ? t.tags : [],
    notes: t.notes ?? "",
    setup: t.setup ?? "",
    r: Number(t.r) || 0,
    pnl: Number(t.pnl) || 0,
    entry: Number(t.entry) || 0,
    stopLoss: Number(t.stopLoss) || 0,
    takeProfit: Number(t.takeProfit) || 0,
    createdAt: t.createdAt ?? now,
    updatedAt: t.updatedAt ?? now,
  }));
  const reviews: Review[] = Array.isArray(r.reviews) ? r.reviews : [];

  // v1 → v2 : règles globales copiées sur chaque trader
  const legacyRules = r.rules?.length ? r.rules : DEFAULT_RULES;
  const traders = (["a", "b"] as TraderId[]).map((id, i) => {
    const t = r.traders![i] ?? {};
    return {
      ...t, // garde tous les champs (texte et documents de stratégie, etc.)
      id,
      name: t.name || `Trader ${i + 1}`,
      color: id === "a" ? "amber" : "blue",
      account: { ...defaultAccount(), ...(t.account ?? {}) },
      rules: Array.isArray(t.rules) ? t.rules : [...legacyRules],
      // v3 → v4 : confluences notées par trader
      confluences: Array.isArray(t.confluences) ? t.confluences : defaultConfluences(),
      strategyText: typeof t.strategyText === "string" ? t.strategyText : "",
      strategyDocs: Array.isArray(t.strategyDocs) ? t.strategyDocs : [],
    } satisfies Trader;
  }) as [Trader, Trader];

  // v1 → v2 : une stratégie par setup utilisé, pour chaque trader
  let strategies: Strategy[] = Array.isArray(r.strategies) ? r.strategies : [];
  if (!Array.isArray(r.strategies)) {
    for (const id of ["a", "b"] as TraderId[]) {
      const used = new Set(trades.filter((t) => t.traderId === id && t.setup).map((t) => t.setup));
      for (const name of used) strategies.push(makeStrategy(id, name));
    }
  }
  strategies = strategies.map((s) => ({
    ...s,
    pairs: s.pairs ?? [],
    checklist: s.checklist ?? [],
    description: s.description ?? "",
    timeframe: s.timeframe ?? "",
    active: s.active ?? true,
  }));

  // v2 → v3 : positions en cours et analyses
  const openPositions: OpenPosition[] = Array.isArray(r.openPositions)
    ? r.openPositions.map((p) => ({ ...p, tags: p.tags ?? [], notes: p.notes ?? "" }))
    : [];
  const analyses: Analysis[] = Array.isArray(r.analyses)
    ? r.analyses.map((a) => ({ ...a, confluences: a.confluences ?? [], feedback: a.feedback ?? [], status: a.status ?? "watching" }))
    : [];

  return {
    schemaVersion: 4,
    name: r.name ?? "Track Record",
    currency: r.currency ?? "USD",
    createdAt: r.createdAt ?? now,
    updatedAt: r.updatedAt ?? now,
    traders,
    trades,
    reviews,
    strategies,
    openPositions,
    analyses,
    pairs: r.pairs?.length ? r.pairs : [...DEFAULT_PAIRS],
  };
}

export function serialize(data: TrackRecord) {
  return JSON.stringify(data, null, 2);
}
