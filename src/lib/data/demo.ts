import { addDays, format, getISOWeek, getISOWeekYear, isWeekend, startOfDay, subDays } from "date-fns";
import type { Analysis, Direction, OpenPosition, Review, Trade, TradingSession, TraderId, TrackRecord } from "@/lib/types";
import { createEmptyTrackRecord, makeStrategy } from "./schema";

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

  const profiles: Record<TraderId, { winrate: number; avgWinR: number; riskUsd: number; pairs: string[]; perDay: number; setups: string[] }> = {
    a: { winrate: 0.54, avgWinR: 1.9, riskUsd: 220, pairs: ["EURUSD", "GBPUSD", "XAUUSD", "GBPJPY"], perDay: 1.3, setups: ["Breakout Londres", "Pullback H1", "Liquidity sweep"] },
    b: { winrate: 0.47, avgWinR: 2.4, riskUsd: 180, pairs: ["EURUSD", "USDJPY", "AUDUSD", "EURJPY", "USDCAD"], perDay: 1.1, setups: ["Order block", "Reversal NY", "Range"] },
  };

  const STRATEGY_INFO: Record<string, { description: string; timeframe: string; checklist: string[] }> = {
    "Breakout Londres": {
      description: "Cassure du range asiatique à l'ouverture de Londres, entrée sur retest.",
      timeframe: "M15",
      checklist: ["Range asiatique < 40 pips", "Clôture M15 hors du range", "Retest validé"],
    },
    "Pullback H1": {
      description: "Retour sur la EMA 20 dans une tendance H4 claire.",
      timeframe: "H1",
      checklist: ["Tendance H4 alignée", "Contact EMA 20", "Bougie de rejet"],
    },
    "Liquidity sweep": {
      description: "Prise de liquidité sous un plus bas / au-dessus d'un plus haut, puis réintégration.",
      timeframe: "M5",
      checklist: ["Niveau de liquidité évident", "Mèche de sweep", "Réintégration rapide"],
    },
    "Order block": {
      description: "Réaction sur la dernière bougie opposée avant un mouvement impulsif.",
      timeframe: "M30",
      checklist: ["Impulsion avec déséquilibre", "Premier retour dans la zone", "SL sous l'OB"],
    },
    "Reversal NY": {
      description: "Retournement en début de session New York après un excès de Londres.",
      timeframe: "M15",
      checklist: ["Extension > 1,5 ATR", "Divergence RSI", "Cassure de structure M5"],
    },
    Range: {
      description: "Achat bas de range / vente haut de range en marché sans tendance.",
      timeframe: "H1",
      checklist: ["Au moins 2 touches de chaque côté", "Pas de news majeure", "R:R ≥ 1,5"],
    },
  };

  data.traders[0].account = { broker: "IC Markets", type: "live", initialBalance: 15_000, riskPercent: 1, targetPercent: 100, startDate: format(subDays(new Date(), 170), "yyyy-MM-dd") };
  data.traders[1].account = { broker: "FTMO", type: "prop", initialBalance: 25_000, riskPercent: 0.75, targetPercent: 100, startDate: format(subDays(new Date(), 170), "yyyy-MM-dd") };
  data.traders[1].confluences = [
    { id: "c_b1", label: "Order block HTF", points: 2 },
    { id: "c_b2", label: "Fair value gap", points: 1 },
    { id: "c_b3", label: "Sweep de liquidité", points: 2 },
    { id: "c_b4", label: "Killzone", points: 1 },
    { id: "c_b5", label: "Contre-tendance", points: -1 },
  ];
  data.traders[1].rules = ["Risque ≤ 0,75 % par trade", "Daily loss < 4 %", "Pas de trade pendant les news rouges", "Journal rempli le soir même"];
  data.strategies = (["a", "b"] as TraderId[]).flatMap((id) =>
    profiles[id].setups.map((name) => makeStrategy(id, name, { ...STRATEGY_INFO[name], pairs: profiles[id].pairs.slice(0, 3) })),
  );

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
        const commission = Math.round((3 + rnd() * 9) * 100) / 100;
        // Plus de confluences sur les gagnants : le score du setup a du sens
        const conf = data.traders.find((t) => t.id === traderId)!.confluences.filter((c) =>
          c.points < 0 ? rnd() < (win ? 0.1 : 0.35) : rnd() < (win ? 0.7 : 0.4),
        );
        const followedStrategy = rnd() < (win ? 0.92 : 0.7);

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
          setup: pick(p.setups),
          session,
          entry: +entry.toFixed(digits),
          stopLoss: +(entry - sign * slDist).toFixed(digits),
          takeProfit: +(entry + sign * tpDist).toFixed(digits),
          r,
          pnl,
          commission,
          timeframe: pick(["M5", "M15", "M15", "H1"]),
          confluences: conf.map((c) => c.id),
          exit: be ? "be" : win ? (rnd() < 0.75 ? "tp" : pick(["manual", "partial"] as const)) : rnd() < 0.85 ? "sl" : "manual",
          followedStrategy,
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
        rules: Object.fromEntries(data.traders.find((t) => t.id === traderId)!.rules.map((rule) => [rule, rnd() > 0.25])),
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
    rules: Object.fromEntries(data.traders[0].rules.map((rule) => [rule, true])),
    mentalState: 4,
    nextPlan: "Réduire le nombre de paires surveillées.",
    createdAt: today.toISOString(),
    updatedAt: today.toISOString(),
  });

  /* ----- Bilans journaliers des 10 derniers jours ouvrés (quelques oublis) ----- */
  const DAY_WORKED = ["Patience sur l'entrée, attendu la confirmation.", "Stop respecté sans hésiter.", "Bonne lecture du contexte H4.", "Un seul trade, mais propre."];
  const DAY_MISTAKES = ["Entrée anticipée sur le 2e trade.", "Trop regardé les graphes après la session.", "Taille de position un peu trop grosse.", "Aucune erreur notable."];
  const DAY_PLANS = ["Attendre le retest du range asiatique sur EURUSD.", "Max 2 trades, focus GBPUSD à Londres.", "Pas de trade avant la news de 14h30.", "Chercher un pullback H1 sur l'or."];
  let worked = 0;
  for (let i = 1; worked < 10 && i < 30; i++) {
    const day = subDays(today, i);
    if (isWeekend(day)) continue;
    worked++;
    for (const traderId of ["a", "b"] as TraderId[]) {
      if (rnd() < 0.15) continue; // bilan oublié
      const tr = data.traders.find((t) => t.id === traderId)!;
      const discipline = traderId === "a" ? 0.82 : 0.72;
      reviews.push({
        id: `demo_day_${traderId}_${i}`,
        traderId,
        period: "day",
        periodKey: format(day, "yyyy-MM-dd"),
        whatWorked: pick(DAY_WORKED),
        mistakes: pick(DAY_MISTAKES),
        rules: Object.fromEntries(tr.rules.map((rule) => [rule, rnd() < discipline])),
        mentalState: 2 + Math.floor(rnd() * 4),
        nextPlan: pick(DAY_PLANS),
        createdAt: day.toISOString(),
        updatedAt: day.toISOString(),
      });
    }
  }

  /* ----- Positions en cours ----- */
  const nowIso = (hAgo: number) => new Date(Date.now() - hAgo * 3600_000).toISOString();
  const openPositions: OpenPosition[] = [
    { id: "demo_open_1", traderId: "a", pair: "GBPUSD", direction: "long", setup: "Pullback H1", session: "london", entry: 1.2684, stopLoss: 1.2652, takeProfit: 1.2748, notes: "Pullback sur EMA 20, tendance H4 haussière.", tags: ["A+"], date: nowIso(3), createdAt: nowIso(3), updatedAt: nowIso(3), analysisId: "demo_an_2" },
    { id: "demo_open_2", traderId: "b", pair: "USDJPY", direction: "short", setup: "Order block", session: "london", entry: 151.62, stopLoss: 151.94, takeProfit: 150.88, notes: "Réaction sur OB H1, objectif plus bas de la veille.", tags: [], date: nowIso(2), createdAt: nowIso(2), updatedAt: nowIso(2), analysisId: "demo_an_4" },
    { id: "demo_open_3", traderId: "a", pair: "XAUUSD", direction: "short", setup: "Liquidity sweep", session: "london", entry: 2391.4, stopLoss: 2398.2, takeProfit: 2374.0, notes: "Sweep du plus haut asiatique.", tags: [], date: nowIso(1), createdAt: nowIso(1), updatedAt: nowIso(1) },
  ];

  /* ----- Fiches d'analyse ----- */
  const an = (a: Partial<Analysis> & Pick<Analysis, "id" | "traderId" | "pair" | "bias" | "strategy">, hAgo: number): Analysis => ({
    timeframe: "H1",
    context: "",
    confluences: [],
    invalidation: "",
    status: "watching",
    feedback: [],
    createdAt: nowIso(hAgo),
    updatedAt: nowIso(hAgo),
    ...a,
  });
  const analyses: Analysis[] = [
    an({ id: "demo_an_1", traderId: "a", pair: "EURUSD", bias: "long", timeframe: "M15", strategy: "Breakout Londres", context: "Range asiatique serré (28 pips) sous une résistance H4. Attente d'une cassure franche à l'ouverture de Londres puis retest.", entry: 1.0868, stopLoss: 1.0849, takeProfit: 1.0912, confluences: ["Range < 40 pips", "Tendance H4 haussière", "DXY en baisse"], invalidation: "Clôture M15 sous 1.0840", validUntil: format(today, "yyyy-MM-dd"), feedback: [{ traderId: "b", vote: "up", note: "Propre, je valide. Attention au CPI à 14h30.", at: nowIso(1) }] }, 5),
    an({ id: "demo_an_2", traderId: "a", pair: "GBPUSD", bias: "long", timeframe: "H1", strategy: "Pullback H1", context: "Tendance H4 intacte, retour sur EMA 20 H1 avec bougie de rejet.", entry: 1.2684, stopLoss: 1.2652, takeProfit: 1.2748, confluences: ["EMA 20 H1", "Support horizontal", "Bougie de rejet"], invalidation: "Clôture H1 sous 1.2645", status: "triggered", tradeId: "demo_open_1", feedback: [{ traderId: "b", vote: "up", note: "", at: nowIso(3) }] }, 6),
    an({ id: "demo_an_3", traderId: "b", pair: "AUDUSD", bias: "short", timeframe: "H1", strategy: "Range", context: "Haut de range testé 3 fois, momentum qui s'essouffle. Vente au contact du haut.", entry: 0.6642, stopLoss: 0.6661, takeProfit: 0.6598, confluences: ["3 touches du haut de range", "Divergence RSI"], invalidation: "Clôture H1 au-dessus de 0.6665", validUntil: format(today, "yyyy-MM-dd") }, 4),
    an({ id: "demo_an_4", traderId: "b", pair: "USDJPY", bias: "short", timeframe: "M30", strategy: "Order block", context: "Impulsion baissière depuis l'OB H1, premier retour dans la zone.", entry: 151.62, stopLoss: 151.94, takeProfit: 150.88, confluences: ["Order block H1", "Déséquilibre non comblé"], invalidation: "Cassure de 152.00", status: "triggered", tradeId: "demo_open_2", feedback: [{ traderId: "a", vote: "down", note: "Contre la tendance D1, je réduirais la taille.", at: nowIso(2) }] }, 3),
    an({ id: "demo_an_5", traderId: "a", pair: "GBPJPY", bias: "short", timeframe: "M5", strategy: "Liquidity sweep", context: "Prise de liquidité au-dessus du plus haut de la veille, en attente de réintégration.", entry: 191.95, stopLoss: 192.3, takeProfit: 191.1, confluences: ["Plus haut de la veille", "Mèche de sweep"], invalidation: "Pas de réintégration avant 11h" }, 1),
    an({ id: "demo_an_6", traderId: "b", pair: "EURJPY", bias: "long", timeframe: "M15", strategy: "Reversal NY", context: "Extension de Londres > 1,5 ATR, attente d'une cassure de structure M5 à l'ouverture de NY.", confluences: ["Extension > 1,5 ATR"], invalidation: "Nouveau plus bas après 15h", status: "invalidated", cancelReason: "Pas de cassure de structure à l'ouverture de NY, le prix a refait un plus bas.", cancelledAt: nowIso(20) }, 26),
  ];

  return { ...data, trades, reviews, openPositions, analyses };
}
