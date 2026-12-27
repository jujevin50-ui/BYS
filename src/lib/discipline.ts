import { format, isToday, isWeekend, parseISO, subDays } from "date-fns";
import type { Review, TrackRecord, TraderId } from "@/lib/types";
import { localDayKey } from "@/lib/stats";

/** État du bilan d'une journée */
export type ReviewStatus = "done" | "missing" | "pending" | "off";

export const STATUS_LABELS: Record<ReviewStatus, string> = {
  done: "Rempli",
  missing: "Bilan manquant",
  pending: "À remplir",
  off: "Pas de trading",
};

export interface TraderDay {
  traderId: TraderId;
  pnl: number;
  count: number;
  review?: Review;
  status: ReviewStatus;
  /** Plan écrit la veille (champ « plan pour la suite » du bilan précédent) */
  previousPlan?: string;
}

export interface DayRow {
  day: string;
  traders: Partial<Record<TraderId, TraderDay>>;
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
      const review = dayReviews.find((r) => r.traderId === id && r.periodKey === day);
      const p = pnl.get(`${id}|${day}`) ?? { pnl: 0, count: 0 };
      const prev = dayReviews
        .filter((r) => r.traderId === id && r.periodKey < day && r.nextPlan)
        .sort((a, b) => b.periodKey.localeCompare(a.periodKey))[0];
      traders[id] = {
        traderId: id,
        pnl: Math.round(p.pnl * 100) / 100,
        count: p.count,
        review,
        status: review ? "done" : isToday(parseISO(day)) ? "pending" : p.count > 0 ? "missing" : "off",
        previousPlan: prev?.nextPlan,
      };
    }
    return { day, traders };
  });
}

export interface DisciplineSummary {
  /** Moyenne de la discipline notée sur 5 dans les bilans, null si aucune note */
  average: number | null;
  reviewed: number;
  /** Jours où un bilan était attendu (trades ou bilan) */
  expected: number;
  /** Bilans remplis d'affilée, du plus récent */
  streak: number;
}

export function summarize(rows: DayRow[], id: TraderId): DisciplineSummary {
  const days = rows.map((r) => r.traders[id]!).filter(Boolean);
  const scores = days.flatMap((d) => d.review?.discipline || []);
  const due = days.filter((d) => d.status === "done" || d.status === "missing");
  const firstMissing = due.findIndex((d) => d.status === "missing");
  return {
    average: scores.length ? scores.reduce((s, v) => s + v, 0) / scores.length : null,
    reviewed: due.filter((d) => d.status === "done").length,
    expected: due.length,
    streak: firstMissing === -1 ? due.length : firstMissing,
  };
}
