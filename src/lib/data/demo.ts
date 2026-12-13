import { addDays, format, getISOWeek, getISOWeekYear, isWeekend, startOfDay, subDays } from "date-fns";
import type { Direction, Review, Trade, TradingSession, TraderId, TrackRecord } from "@/lib/types";
import { createEmptyTrackRecord } from "./schema";

/** PRNG déterministe pour que la démo soit stable d'un chargement à l'autre. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const BASE_PRICE: Record<string, number> = {
  EURUSD: 1.0842,
  GBPUSD: 1.2671,
  USDJPY: 151.32,
  AUDUSD: 0.6618,
  USDCAD: 1.3584,
  EURJPY: 163.9,
  GBPJPY: 191.7,
  XAUUSD: 2387.4,
  EURGBP: 0.8556,
};

const SESSION_HOURS: Record<TradingSession, [number, number]> = {
  asia: [1, 6],
  london: [8, 11],
  overlap: [13, 15],
  newyork: [15, 19],
};

const NOTES_WIN = [
  "Entrée propre sur retest, gestion conforme au plan.",
  "Patience payante : attendu la clôture H1 avant d'entrer.",
  "Bon timing sur l'ouverture de Londres.",
  "TP atteint sans drawdown, structure très claire.",
];
const NOTES_LOSS = [
  "Entrée trop tôt, pas attendu la confirmation.",
  "Stop chassé avant le mouvement, SL trop serré.",
  "Trade contre la tendance HTF, à éviter.",
  "News non anticipée, sortie au SL.",
];

export function createDemoTrackRecord(): TrackRecord {
  const rnd = mulberry32(42);
  const pick = <T,>(arr: T[]) => arr[Math.floor(rnd() * arr.length)];
  const data = createEmptyTrackRecord("Alex", "Sam", "Démo · Track Record");

  const profiles: Record<TraderId, { winrate: number; avgWinR: number; riskUsd: number; pairs: string[]; perDay: number }> = {
    a: { winrate: 0.54, avgWinR: 1.9, riskUsd: 220, pairs: ["EURUSD", "GBPUSD", "XAUUSD", "GBPJPY"], perDay: 1.3 },
    b: { winrate: 0.47, avgWinR: 2.4, riskUsd: 180, pairs: ["EURUSD", "USDJPY", "AUDUSD", "EURJPY", "USDCAD"], perDay: 1.1 },
  };

  const trades: Trade[] = [];
  const today = startOfDay(new Date());
  const start = subDays(today, 160);

  for (let d = start; d <= today; d = addDays(d, 1)) {
    if (isWeekend(d)) continue;
    for (const traderId of ["a", "b"] as TraderId[]) {
      const p = profiles[traderId];
      const n = Math.floor(rnd() * (p.perDay * 2 + 0.6));
      for (let i = 0; i < n; i++) {
        const pair = pick(p.pairs);
        const session = pick<TradingSession>(["london", "london", "newyork", "overlap", "asia"]);
        const [h0, h1] = SESSION_HOURS[session];
        const date = new Date(d);
        date.setHours(h0 + Math.floor(rnd() * (h1 - h0)), Math.floor(rnd() * 60));
        if (date > new Date()) continue;

        const direction: Direction = rnd() > 0.5 ? "long" : "short";
        const win = rnd() < p.winrate;
        const be = !win && rnd() < 0.12;
        const r = be ? 0 : win ? +(p.avgWinR * (0.5 + rnd())).toFixed(2) : -+(0.7 + rnd() * 0.3).toFixed(2);
        const risk = p.riskUsd * (0.8 + rnd() * 0.4);
        const pnl = Math.round(r * risk * 100) / 100;

        const base = BASE_PRICE[pair] ?? 1;
        const entry = base * (1 + (rnd() - 0.5) * 0.04);
        const slDist = base * (0.0015 + rnd() * 0.002);
        const tpDist = slDist * (1.5 + rnd() * 1.5);
        const sign = direction === "long" ? 1 : -1;
        const digits = base > 50 ? 3 : 5;

        trades.push({
          id: `demo_${traderId}_${trades.length}`,
          date: date.toISOString(),
          traderId,
          pair,
          direction,
          setup: pick(data.setups),
          session,
          entry: +entry.toFixed(digits),
          stopLoss: +(entry - sign * slDist).toFixed(digits),
          takeProfit: +(entry + sign * tpDist).toFixed(digits),
          r,
          pnl,
          notes: r > 0 ? pick(NOTES_WIN) : r < 0 ? pick(NOTES_LOSS) : "Sortie au break-even.",
          rating: Math.max(1, Math.min(5, Math.round(r > 0 ? 3.5 + rnd() * 1.5 : 1.5 + rnd() * 2.5))),
          tags: rnd() > 0.6 ? [pick(["A+", "FOMO", "patience", "trend", "contre-tendance", "news"])] : [],
          createdAt: date.toISOString(),
          updatedAt: date.toISOString(),
        });
      }
    }
  }

  trades.sort((x, y) => y.date.localeCompare(x.date));

  const reviews: Review[] = [];
  for (let w = 1; w <= 6; w++) {
    const day = subDays(today, w * 7);
    for (const traderId of ["a", "b"] as TraderId[]) {
      const now = day.toISOString();
      reviews.push({
        id: `demo_rev_${traderId}_${w}`,
        traderId,
        period: "week",
        periodKey: `${getISOWeekYear(day)}-W${String(getISOWeek(day)).padStart(2, "0")}`,
        whatWorked: pick(["Respect du plan sur Londres.", "Bonne sélectivité des setups A+.", "Gestion du risque irréprochable."]),
        mistakes: pick(["Deux trades FOMO en fin de session.", "SL déplacé une fois.", "Trop de trades le vendredi."]),
        rules: Object.fromEntries(data.rules.map((rule) => [rule, rnd() > 0.25])),
        mentalState: 2 + Math.floor(rnd() * 4),
        nextPlan: "Se concentrer sur EURUSD/GBPUSD, max 2 trades par jour.",
        createdAt: now,
        updatedAt: now,
      });
    }
  }
  reviews.push({
    id: "demo_rev_month",
    traderId: "a",
    period: "month",
    periodKey: format(subDays(today, 31), "yyyy-MM"),
    whatWorked: "Mois solide sur l'or, les breakouts de Londres fonctionnent.",
    mistakes: "Overtrading en milieu de mois.",
    rules: Object.fromEntries(data.rules.map((rule) => [rule, true])),
    mentalState: 4,
    nextPlan: "Réduire le nombre de paires surveillées.",
    createdAt: today.toISOString(),
    updatedAt: today.toISOString(),
  });

  return { ...data, trades, reviews };
}
