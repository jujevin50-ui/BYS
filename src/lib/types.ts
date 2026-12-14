/* ------------------------------------------------------------------ */
/*  Modèle de données du track record                                  */
/*  Toutes les dates sont des chaînes ISO (sérialisables en JSON).     */
/* ------------------------------------------------------------------ */

export type TraderId = "a" | "b";

export type AccountType = "live" | "demo" | "prop";

/** Compte de trading d'un trader */
export interface TraderAccount {
  broker: string;
  type: AccountType;
  /** Capital de départ, dans la devise du track record */
  initialBalance: number;
  /** Risque visé par trade, en % du solde */
  riskPercent: number;
  /** Date d'ouverture du compte (yyyy-MM-dd) */
  startDate: string;
}

export interface Trader {
  id: TraderId;
  name: string;
  /** a = ambre, b = bleu */
  color: "amber" | "blue";
  account: TraderAccount;
  /** Règles personnelles, cochées dans les bilans */
  rules: string[];
}

/** Stratégie (setup) propre à un trader. Les trades y sont rattachés par leur nom (`trade.setup`). */
export interface Strategy {
  id: string;
  traderId: TraderId;
  name: string;
  description: string;
  timeframe: string;
  pairs: string[];
  /** Checklist d'entrée */
  checklist: string[];
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export type StrategyInput = Omit<Strategy, "id" | "createdAt" | "updatedAt">;

export type Direction = "long" | "short";

export type TradingSession = "asia" | "london" | "newyork" | "overlap";

export interface Trade {
  id: string;
  /** Date/heure d'ouverture, ISO 8601 */
  date: string;
  traderId: TraderId;
  pair: string;
  direction: Direction;
  setup: string;
  session: TradingSession;
  entry: number;
  stopLoss: number;
  takeProfit: number;
  /** Résultat en multiple de R (ex : 2.1, -1) */
  r: number;
  /** P&L en devise du compte */
  pnl: number;
  notes: string;
  /** Capture d'écran encodée en data URL (base64) */
  screenshot?: string;
  /** Note d'exécution 1 → 5 */
  rating?: number;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export type TradeInput = Omit<Trade, "id" | "createdAt" | "updatedAt">;

export type ReviewPeriod = "day" | "week" | "month";

export interface Review {
  id: string;
  traderId: TraderId;
  period: ReviewPeriod;
  /** Clé de période : 2026-12-13 · 2026-W50 · 2026-12 */
  periodKey: string;
  whatWorked: string;
  mistakes: string;
  /** règle → respectée ? */
  rules: Record<string, boolean>;
  /** État mental 1 → 5 */
  mentalState: number;
  nextPlan: string;
  createdAt: string;
  updatedAt: string;
}

export type ReviewInput = Omit<Review, "id" | "createdAt" | "updatedAt">;

export interface TrackRecord {
  schemaVersion: 2;
  name: string;
  currency: string;
  createdAt: string;
  updatedAt: string;
  traders: [Trader, Trader];
  trades: Trade[];
  reviews: Review[];
  strategies: Strategy[];
  /** Paires suivies (liste partagée) */
  pairs: string[];
}

export type Currency = "USD" | "EUR" | "GBP";

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  live: "Réel",
  demo: "Démo",
  prop: "Prop firm",
};

/* ----------------------------- Filtres ---------------------------- */

export type PeriodFilter = "7d" | "30d" | "90d" | "ytd" | "all";
export type TraderFilter = TraderId | "all";

export const SESSION_LABELS: Record<TradingSession, string> = {
  asia: "Asie",
  london: "Londres",
  newyork: "New York",
  overlap: "Overlap LDN/NY",
};

export const PERIOD_LABELS: Record<PeriodFilter, string> = {
  "7d": "7 derniers jours",
  "30d": "30 derniers jours",
  "90d": "90 derniers jours",
  ytd: "Depuis le 1er janvier",
  all: "Tout l'historique",
};
