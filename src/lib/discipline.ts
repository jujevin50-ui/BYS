import { format, isToday, isWeekend, parseISO, subDays } from "date-fns";
import type { Review, TrackRecord, TraderId } from "@/lib/types";
import { localDayKey } from "@/lib/stats";

/** Verdict du jour : plan respecté (≥ 80 % des règles), partiel (≥ 50 %), non respecté, bilan manquant, ou pas de trading. */
export type PlanVerdict = "respected" | "partial" | "broken" | "missing" | "pending" | "off";

export const VERDICT_LABELS: Record<PlanVerdict, string> = {
  respected: "Plan respecté",
  partial: "Plan partiel",
  broken: "Plan non respecté",
  missing: "Bilan manquant",
  pending: "À remplir",
  off: "Pas de trading",
};

export interface TraderDay {
  traderId: TraderId;
  pnl: number;
  count: number;
  review?: Review;
  respected: number;
  total: number;
  ratio: number | null;
  verdict: PlanVerdict;
  /** Plan écrit la veille (champ « plan pour la suite » du bilan précédent) */
  previousPlan?: string;
}

export interface DayRow {
  day: string;
  traders: Partial<Record<TraderId, TraderDay>>;
}

export function verdictOf(ratio: number | null, reviewed: boolean, traded: boolean): PlanVerdict {
  if (!reviewed) return traded ? "missing" : "off";
  if (ratio === null) return "respected";
  return ratio >= 0.8 ? "respected" : ratio >= 0.5 ? "partial" : "broken";
}

/** Les N derniers jours ouvrés (aujourd'hui inclus), du plus récent au plus ancien. */
export function lastWeekdays(n: number, from = new Date()) {
  const days: string[] = [];
  for (let i = 0; days.length < n && i < n * 3; i++) {
    const d = subDays(from, i);
    if (!isWeekend(d)) days.push(format(d, "yyyy-MM-dd"));
  }
  return days;
}

export function dailyDiscipline(data: TrackRecord, traderIds: TraderId[], n = 10): DayRow[] {
  const dayReviews = data.reviews.filter((r) => r.period === "day");
  const pnl = new Map<string, { pnl: number; count: number }>();
  for (const t of data.trades) {
    const k = `${t.traderId}|${localDayKey(t.date)}`;
    const cur = pnl.get(k) ?? { pnl: 0, count: 0 };
    cur.pnl += t.pnl;
    cur.count++;
    pnl.set(k, cur);
  }

  return lastWeekdays(n).map((day) => {
    const traders: DayRow["traders"] = {};
    for (const id of traderIds) {
      const trader = data.traders.find((t) => t.id === id)!;
      const review = dayReviews.find((r) => r.traderId === id && r.periodKey === day);
      const rules = trader.rules;
      const respected = review ? rules.filter((r) => review.rules[r]).length : 0;
      const ratio = review && rules.length ? respected / rules.length : null;
      const p = pnl.get(`${id}|${day}`) ?? { pnl: 0, count: 0 };
      const prev = dayReviews
        .filter((r) => r.traderId === id && r.periodKey < day && r.nextPlan)
        .sort((a, b) => b.periodKey.localeCompare(a.periodKey))[0];
      traders[id] = {
        traderId: id,
        pnl: Math.round(p.pnl * 100) / 100,
        count: p.count,
        review,
        respected,
        total: rules.length,
        ratio,
        verdict: !review && isToday(parseISO(day)) ? "pending" : verdictOf(ratio, !!review, p.count > 0),
        previousPlan: prev?.nextPlan,
      };
    }
    return { day, traders };
  });
}

export interface DisciplineSummary {
  /** Moyenne du % de règles respectées sur les jours avec bilan */
  adherence: number | null;
  reviewed: number;
  /** Jours où un bilan était attendu (trades ou bilan) */
  expected: number;
  /** Jours consécutifs « plan respecté », du plus récent */
  streak: number;
}

export function summarize(rows: DayRow[], id: TraderId): DisciplineSummary {
  const days = rows.map((r) => r.traders[id]!).filter(Boolean);
  const withReview = days.filter((d) => d.review && d.ratio !== null);
  const expected = days.filter((d) => d.verdict !== "off" && d.verdict !== "pending").length;
  let streak = 0;
  for (const d of days) {
    if (d.verdict === "off" || d.verdict === "pending") continue;
    if (d.verdict === "respected") streak++;
    else break;
  }
  return {
    adherence: withReview.length ? withReview.reduce((s, d) => s + (d.ratio ?? 0), 0) / withReview.length : null,
    reviewed: days.filter((d) => d.review).length,
    expected,
    streak,
  };
}
