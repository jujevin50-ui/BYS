/* ------------------------------------------------------------------ */
/*  Modèle de données du track record                                  */
/*  Toutes les dates sont des chaînes ISO (sérialisables en JSON).     */
/* ------------------------------------------------------------------ */

export type TraderId = "a" | "b";

export type AccountType = "live" | "demo" | "prop";

/** Compte de trading d'un trader */
export interface TraderAccount {
  /** Comptes supplémentaires uniquement (le principal = "main") */
  id?: string;
  /** Nom affiché (ex : FTMO 100k) */
  name?: string;
  broker: string;
  type: AccountType;
  /** Capital de départ, dans la devise du track record */
  initialBalance: number;
  /** Risque visé par trade, en % du solde */
  riskPercent: number;
  /** Date d'ouverture du compte (yyyy-MM-dd) */
  startDate: string;
  /** Objectif de gain, en % du capital de départ (absent = pas d'objectif) */
  targetPercent?: number;
}

export interface Trader {
  id: TraderId;
  name: string;
  /** a = violet, b = turquoise */
  color: "amber" | "blue";
  account: TraderAccount;
  /** Autres comptes du trader */
  otherAccounts?: TraderAccount[];
  /** Anciennes règles personnelles : plus affichées, conservées dans le fichier */
  rules?: string[];
  /** Confluences du trader : cochées sur chaque trade, leurs points font le score du setup */
  confluences: Confluence[];
  /** Page Stratégie : texte libre */
  strategyText?: string;
  /** Page Stratégie : documents joints (PDF, Word…) */
  strategyDocs?: StrategyDoc[];
}

/** Document joint à la stratégie, stocké dans le fichier .json (data URL) */
export interface StrategyDoc {
  id: string;
  name: string;
  type: string;
  size: number;
  dataUrl: string;
  addedAt: string;
}

/** Une confluence (raison d'entrer) et son poids dans le score du setup */
export interface Confluence {
  id: string;
  label: string;
  points: number;
}

/** Bloc d'analyse : points « → » + capture optionnelle */
export interface AnalysisBlock {
  points: string[];
  screenshot?: string;
  /** Captures suivantes, après `screenshot` */
  moreShots?: string[];
}

/** Analyse détaillée d'un trade */
export interface TradeAnalysis {
  /** Biais fondamental par devise de la paire (ex : EUR, GBP) */
  fundamental: Record<string, string[]>;
  htf: AnalysisBlock;
  ltf: AnalysisBlock;
  entry: AnalysisBlock;
  /** Management : M1, M2, M3… */
  management: string[];
  /** Capture de chaque management (même index que `management`) */
  managementShots?: (string | undefined)[];
  /** Captures suivantes de chaque management (même index que `management`) */
  managementMoreShots?: string[][];
  /** Capture principale, en tête de la fiche */
  cover?: string;
  /** Captures suivantes, après `cover` */
  moreCovers?: string[];
  /** Capture de clôture */
  close?: AnalysisBlock;
}

/** Une sortie (partielle) d'un trade */
export interface TradeExit {
  pnl: number;
  exit?: ExitType;
}

/** Comment le trade s'est terminé */
export type ExitType = "tp" | "sl" | "be" | "manual" | "partial";

export const EXIT_LABELS: Record<ExitType, string> = {
  tp: "Take profit",
  sl: "Stop loss",
  be: "Break-even",
  manual: "Manuelle",
  partial: "Trail stop",
};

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
  /** Net P&L = résultat − commissions + swaps, en devise du compte */
  pnl: number;
  /** Résultat brut (avant commissions et swaps) = somme des sorties */
  gross?: number;
  /** Sorties partielles (TP1, TP2…) quand il y en a plusieurs */
  exits?: TradeExit[];
  /** Risque en % du capital du compte (sert au calcul du RR) */
  riskPercent?: number;
  /** Timeframe d'exécution (M5, M15, H1…) */
  timeframe?: string;
  /** Identifiants des confluences du trader cochées pour ce trade */
  confluences?: string[];
  /** Type de sortie */
  exit?: ExitType;
  /** Commissions (positif), déduites du résultat */
  commission?: number;
  /** Date de sortie (clôture) */
  exitDate?: string;
  /** Compte du trade (absent = compte principal) */
  accountId?: string;
  /** Swaps (signés), ajoutés au résultat */
  swap?: number;
  /** Stratégie respectée ? */
  followedStrategy?: boolean;
  /** Analyse détaillée (biais fondamental, HTF/LTF, entrée, management) */
  analysis?: TradeAnalysis;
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

/**
 * Position en cours : un trade pas encore clôturé.
 * Stockée à part pour ne jamais fausser les stats ; à la clôture elle devient un `Trade` (même id).
 */
export type OpenPosition = Omit<Trade, "r" | "pnl" | "rating" | "gross" | "exits"> & {
  /** Fiche d'analyse à l'origine de la position */
  analysisId?: string;
};

export type OpenPositionInput = Omit<OpenPosition, "id" | "createdAt" | "updatedAt">;

/* ------------------------- Analyses de setups ------------------------ */

export type AnalysisStatus = "watching" | "triggered" | "invalidated";

export interface AnalysisFeedback {
  traderId: TraderId;
  vote: "up" | "down";
  note: string;
  at: string;
}

/** Fiche d'analyse remplie avant d'entrer en position, partagée avec le binôme. */
export interface Analysis {
  id: string;
  traderId: TraderId;
  pair: string;
  timeframe: string;
  bias: Direction;
  /** Nom de la stratégie du trader */
  strategy: string;
  /** Contexte / lecture du marché */
  context: string;
  entry?: number;
  stopLoss?: number;
  takeProfit?: number;
  /** Analyse détaillée : fondamental, HTF/LTF, entrée, management (avec captures) */
  detail?: TradeAnalysis;
  confluences: string[];
  /** Ce qui invaliderait l'idée */
  invalidation: string;
  /** Date limite de validité (yyyy-MM-dd) */
  validUntil?: string;
  screenshot?: string;
  status: AnalysisStatus;
  /** Pourquoi l'analyse a été annulée (statut « invalidated ») */
  cancelReason?: string;
  /** Date d'annulation, ISO 8601 */
  cancelledAt?: string;
  /** Position / trade issu de l'analyse */
  tradeId?: string;
  /** Avis de l'autre trader */
  feedback: AnalysisFeedback[];
  createdAt: string;
  updatedAt: string;
}

export type AnalysisInput = Omit<Analysis, "id" | "createdAt" | "updatedAt" | "feedback" | "status" | "tradeId" | "cancelReason" | "cancelledAt">;

export const ANALYSIS_STATUS_LABELS: Record<AnalysisStatus, string> = {
  watching: "En surveillance",
  triggered: "Déclenchée",
  invalidated: "Annulée",
};

export type ReviewPeriod = "day" | "week" | "month";

/** Une ligne du déroulé de la journée : une heure et ce qui a été fait */
export interface TimelineEntry {
  /** HH:mm, ou vide si l'heure n'est pas renseignée */
  time: string;
  text: string;
}

export interface Review {
  id: string;
  traderId: TraderId;
  period: ReviewPeriod;
  /** Clé de période : 2026-12-13 · 2026-W50 · 2026-12 */
  periodKey: string;
  whatWorked: string;
  mistakes: string;
  /** Anciennes règles cochées : plus affichées, conservées dans le fichier */
  rules?: Record<string, boolean>;
  /** État mental 1 → 5 */
  mentalState: number;
  nextPlan: string;
  /** Bilan du jour : score de discipline 1 → 5 */
  discipline?: number;
  /** Bilan du jour : déroulé de la journée, heure par heure */
  timeline?: TimelineEntry[];
  /** Bilan du jour : émotions ressenties */
  emotions?: string[];
  /** Revue hebdo : note de revue par trade (id du trade → note) */
  tradeNotes?: Record<string, string>;
  /** Revue hebdo : capture « après » par trade (id du trade → image) */
  tradeShots?: Record<string, string>;
  /** Revue hebdo : objectifs secondaires */
  secondaryGoals?: string;
  createdAt: string;
  updatedAt: string;
}

export type ReviewInput = Omit<Review, "id" | "createdAt" | "updatedAt">;

export interface TrackRecord {
  schemaVersion: 4;
  name: string;
  currency: string;
  createdAt: string;
  updatedAt: string;
  traders: [Trader, Trader];
  trades: Trade[];
  reviews: Review[];
  strategies: Strategy[];
  /** Positions en cours (non comptées dans les stats) */
  openPositions: OpenPosition[];
  /** Fiches d'analyse de setups */
  analyses: Analysis[];
  /** Paires suivies (liste partagée) */
  pairs: string[];
  /** Synchronisation : date de suppression par élément (« trades:id » → ISO) */
  deleted?: Record<string, string>;
  /** Synchronisation : date de modification des réglages et profils (« trader.a.account » → ISO) */
  stamps?: Record<string, string>;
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

/** Libellé de sortie d'un trade : « Take profit » ou « Take profit + Trail stop » */
export function exitLabel(t: Pick<Trade, "exit" | "exits">): string {
  if (t.exits && t.exits.length > 1) return t.exits.map((e) => (e.exit ? EXIT_LABELS[e.exit] : "—")).join(" + ");
  return t.exit ? EXIT_LABELS[t.exit] : "—";
}
