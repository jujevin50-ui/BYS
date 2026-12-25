import { format, getDay, parseISO } from "date-fns";
import type { Trade, TradingSession, TraderId } from "@/lib/types";

export interface Metrics {
  count: number;
  wins: number;
  losses: number;
  breakeven: number;
  netPnl: number;
  grossProfit: number;
  grossLoss: number;
  winrate: number;
  profitFactor: number;
  avgR: number;
  totalR: number;
  avgWin: number;
  avgLoss: number;
  /** R moyen des trades gagnants */
  avgWinR: number;
  /** R moyen des trades perdants (négatif) */
  avgLossR: number;
  expectancy: number;
  maxDrawdown: number;
  best: Trade | null;
  worst: Trade | null;
  maxWinStreak: number;
  maxLossStreak: number;
}

export function sortAsc(trades: Trade[]) {
  return [...trades].sort((a, b) => a.date.localeCompare(b.date));
}

export function computeMetrics(trades: Trade[]): Metrics {
  const sorted = sortAsc(trades);
  let wins = 0,
    losses = 0,
    be = 0,
    gp = 0,
    gl = 0,
    totalR = 0,
    winR = 0,
    lossR = 0,
    equity = 0,
    peak = 0,
    maxDd = 0,
    ws = 0,
    ls = 0,
    maxWs = 0,
    maxLs = 0;
  let best: Trade | null = null;
  let worst: Trade | null = null;

  for (const t of sorted) {
    totalR += t.r;
    if (t.pnl > 0) {
      wins++;
      gp += t.pnl;
      winR += t.r;
      ws++;
      ls = 0;
    } else if (t.pnl < 0) {
      losses++;
      gl += -t.pnl;
      lossR += t.r;
      ls++;
      ws = 0;
    } else {
      be++;
    }
    maxWs = Math.max(maxWs, ws);
    maxLs = Math.max(maxLs, ls);
    equity += t.pnl;
    peak = Math.max(peak, equity);
    maxDd = Math.max(maxDd, peak - equity);
    if (!best || t.pnl > best.pnl) best = t;
    if (!worst || t.pnl < worst.pnl) worst = t;
  }

  const count = sorted.length;
  const decided = wins + losses;
  return {
    count,
    wins,
    losses,
    breakeven: be,
    netPnl: gp - gl,
    grossProfit: gp,
    grossLoss: gl,
    winrate: decided ? wins / decided : 0,
    profitFactor: gl ? gp / gl : gp ? Infinity : 0,
    avgR: count ? totalR / count : 0,
    totalR,
    avgWin: wins ? gp / wins : 0,
    avgLoss: losses ? gl / losses : 0,
    avgWinR: wins ? winR / wins : 0,
    avgLossR: losses ? lossR / losses : 0,
    expectancy: count ? (gp - gl) / count : 0,
    maxDrawdown: maxDd,
    best,
    worst,
    maxWinStreak: maxWs,
    maxLossStreak: maxLs,
  };
}

/** Variation relative pour les cartes KPI (null si pas de base). */
export function delta(current: number, previous: number | undefined | null) {
  if (previous === undefined || previous === null || !Number.isFinite(previous) || previous === 0) return null;
  if (!Number.isFinite(current)) return null;
  return (current - previous) / Math.abs(previous);
}

export const dayKey = (iso: string) => iso.slice(0, 10);

export function localDayKey(iso: string) {
  return format(parseISO(iso), "yyyy-MM-dd");
}

export interface DayBucket {
  day: string;
  pnl: number;
  count: number;
  wins: number;
  /** Somme des R de la journée */
  r: number;
  a: number;
  b: number;
}

/** Journée « breakeven » : résultat total entre 0 et +0,3R (les journées négatives restent rouges) */
export const BE_R = 0.3;
export const isBeDay = (b: Pick<DayBucket, "count" | "r"> | undefined) => !!b && b.count > 0 && b.r >= 0 && b.r < BE_R;

export function byDay(trades: Trade[]): Map<string, DayBucket> {
  const map = new Map<string, DayBucket>();
  for (const t of trades) {
    const k = localDayKey(t.date);
    const b = map.get(k) ?? { day: k, pnl: 0, count: 0, wins: 0, r: 0, a: 0, b: 0 };
    b.pnl += t.pnl;
    b.r += t.r;
    b.count++;
    if (t.pnl > 0) b.wins++;
    b[t.traderId] += t.pnl;
    map.set(k, b);
  }
  return map;
}

/** Courbe d'equity cumulée par jour, une série par trader. */
export function equitySeries(trades: Trade[]) {
  const days = [...byDay(trades).values()].sort((x, y) => x.day.localeCompare(y.day));
  let a = 0,
    b = 0;
  return days.map((d) => {
    a += d.a;
    b += d.b;
    return { day: d.day, a: round(a), b: round(b), total: round(a + b) };
  });
}

/** Courbe d'equity cumulée trade par trade (x = numéro du trade), avec un point de départ à 0. */
export function equityByTrade(trades: Trade[]) {
  const sorted = sortAsc(trades);
  let a = 0,
    b = 0;
  const start = { n: 0, day: sorted[0]?.date ?? "", pair: "", pnl: 0, traderId: undefined as TraderId | undefined, a: 0, b: 0, total: 0 };
  return [
    start,
    ...sorted.map((t, i) => {
      if (t.traderId === "a") a += t.pnl;
      else b += t.pnl;
      return { n: i + 1, day: t.date, pair: t.pair, pnl: t.pnl, traderId: t.traderId as TraderId | undefined, a: round(a), b: round(b), total: round(a + b) };
    }),
  ];
}

/** Série cumulée simple (pour sparklines). */
export function cumulative(trades: Trade[], pick: (t: Trade) => number = (t) => t.pnl) {
  let acc = 0;
  return sortAsc(trades).map((t) => ({ v: (acc += pick(t)) }));
}

export function groupBy<K extends string>(trades: Trade[], key: (t: Trade) => K) {
  const map = new Map<K, Trade[]>();
  for (const t of trades) {
    const k = key(t);
    map.set(k, [...(map.get(k) ?? []), t]);
  }
  return map;
}

export function pnlBy<K extends string>(trades: Trade[], key: (t: Trade) => K) {
  return [...groupBy(trades, key).entries()]
    .map(([k, list]) => {
      const m = computeMetrics(list);
      return { key: k, pnl: round(m.netPnl), count: m.count, winrate: m.winrate, avgR: m.avgR };
    })
    .sort((x, y) => y.pnl - x.pnl);
}

export const WEEKDAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

export function pnlByWeekday(trades: Trade[]) {
  const arr = WEEKDAYS.map((d) => ({ key: d, pnl: 0, count: 0 }));
  for (const t of trades) {
    const i = (getDay(parseISO(t.date)) + 6) % 7;
    arr[i].pnl += t.pnl;
    arr[i].count++;
  }
  return arr.filter((d, i) => i < 5 || d.count > 0).map((d) => ({ ...d, pnl: round(d.pnl) }));
}

export function pnlBySession(trades: Trade[]) {
  return pnlBy(trades, (t) => t.session as TradingSession);
}

export function rDistribution(trades: Trade[]) {
  const buckets = [
    { key: "≤ −1R", min: -Infinity, max: -0.75 },
    { key: "−1R → 0", min: -0.75, max: -0.0001 },
    { key: "0R", min: -0.0001, max: 0.0001 },
    { key: "0 → 1R", min: 0.0001, max: 1 },
    { key: "1 → 2R", min: 1, max: 2 },
    { key: "2 → 3R", min: 2, max: 3 },
    { key: "≥ 3R", min: 3, max: Infinity },
  ];
  return buckets.map((b) => ({
    key: b.key,
    count: trades.filter((t) => t.r > b.min && t.r <= b.max).length,
    positive: b.min >= 0,
  }));
}

export function filterTrader(trades: Trade[], trader: TraderId | "all") {
  return trader === "all" ? trades : trades.filter((t) => t.traderId === trader);
}

function round(n: number) {
  return Math.round(n * 100) / 100;
}
