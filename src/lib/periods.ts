import {
  addDays,
  addMonths,
  addWeeks,
  endOfDay,
  endOfMonth,
  endOfWeek,
  format,
  getISOWeek,
  getISOWeekYear,
  parseISO,
  startOfDay,
  startOfMonth,
  startOfWeek,
  startOfYear,
  subDays,
} from "date-fns";
import { fr } from "date-fns/locale";
import type { PeriodFilter, ReviewPeriod } from "@/lib/types";

export interface Range {
  from: Date | null;
  to: Date;
}

export function rangeFor(period: PeriodFilter, now = new Date()): Range {
  const to = endOfDay(now);
  switch (period) {
    case "7d":
      return { from: startOfDay(subDays(now, 6)), to };
    case "30d":
      return { from: startOfDay(subDays(now, 29)), to };
    case "90d":
      return { from: startOfDay(subDays(now, 89)), to };
    case "ytd":
      return { from: startOfYear(now), to };
    case "all":
      return { from: null, to };
  }
}

/** Période précédente de même durée (pour les variations des KPI). */
export function previousRange(r: Range): Range | null {
  if (!r.from) return null;
  const len = r.to.getTime() - r.from.getTime();
  return { from: new Date(r.from.getTime() - len - 1), to: new Date(r.from.getTime() - 1) };
}

export function inRange(iso: string, r: Range) {
  const t = parseISO(iso).getTime();
  return (!r.from || t >= r.from.getTime()) && t <= r.to.getTime();
}

const WEEK = { weekStartsOn: 1 as const };

export function periodKey(period: ReviewPeriod, d: Date) {
  if (period === "day") return format(d, "yyyy-MM-dd");
  if (period === "week") return `${getISOWeekYear(d)}-W${String(getISOWeek(d)).padStart(2, "0")}`;
  return format(d, "yyyy-MM");
}

export function periodBounds(period: ReviewPeriod, d: Date): Range & { from: Date } {
  if (period === "day") return { from: startOfDay(d), to: endOfDay(d) };
  if (period === "week") return { from: startOfWeek(d, WEEK), to: endOfWeek(d, WEEK) };
  return { from: startOfMonth(d), to: endOfMonth(d) };
}

export function shiftPeriod(period: ReviewPeriod, d: Date, delta: number) {
  if (period === "day") return addDays(d, delta);
  if (period === "week") return addWeeks(d, delta);
  return addMonths(d, delta);
}

export function periodLabel(period: ReviewPeriod, d: Date) {
  if (period === "day") return format(d, "EEEE d MMMM yyyy", { locale: fr });
  if (period === "week") {
    const b = periodBounds("week", d);
    return `Semaine ${getISOWeek(d)} · ${format(b.from, "d MMM", { locale: fr })} – ${format(b.to, "d MMM yyyy", { locale: fr })}`;
  }
  return format(d, "MMMM yyyy", { locale: fr });
}

/** Retrouve une date représentative à partir d'une clé de période. */
export function dateFromPeriodKey(period: ReviewPeriod, key: string): Date {
  if (period === "day") return parseISO(key);
  if (period === "month") return parseISO(`${key}-01`);
  const [y, w] = key.split("-W").map(Number);
  // 4 janvier est toujours en semaine ISO 1
  const jan4 = new Date(y, 0, 4);
  return addWeeks(startOfWeek(jan4, WEEK), w - 1);
}
