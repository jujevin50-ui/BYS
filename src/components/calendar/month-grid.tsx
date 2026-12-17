"use client";

import { addDays, endOfMonth, endOfWeek, format, isSameMonth, isToday, startOfMonth, startOfWeek } from "date-fns";
import { fr } from "date-fns/locale";
import { useMemo } from "react";
import { money } from "@/lib/format";
import type { DayBucket } from "@/lib/stats";
import { WEEKDAYS, isBeDay } from "@/lib/stats";
import { cn } from "@/lib/utils";

const WEEK = { weekStartsOn: 1 as const };

export function buildWeeks(month: Date) {
  const start = startOfWeek(startOfMonth(month), WEEK);
  const end = endOfWeek(endOfMonth(month), WEEK);
  const weeks: Date[][] = [];
  for (let d = start; d <= end; d = addDays(d, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, i) => addDays(d, i)));
  }
  return weeks;
}

/** Couleur de fond selon le P&L : l'intensité suit le montant. */
export function pnlTint(pnl: number, maxAbs: number) {
  if (!pnl || !maxAbs) return undefined;
  const a = 0.08 + 0.42 * Math.min(1, Math.abs(pnl) / maxAbs);
  return pnl > 0 ? `hsl(var(--gain) / ${a.toFixed(3)})` : `hsl(var(--loss) / ${a.toFixed(3)})`;
}

export function MonthGrid({
  month,
  days,
  currency,
  onDayClick,
  selected,
  variant = "full",
}: {
  month: Date;
  days: Map<string, DayBucket>;
  currency: string;
  onDayClick?: (day: Date) => void;
  selected?: string | null;
  variant?: "full" | "mini";
}) {
  const weeks = useMemo(() => buildWeeks(month), [month]);
  const maxAbs = useMemo(() => {
    let m = 0;
    for (const w of weeks) for (const d of w) m = Math.max(m, Math.abs(days.get(format(d, "yyyy-MM-dd"))?.pnl ?? 0));
    return m;
  }, [weeks, days]);
  const mini = variant === "mini";

  return (
    <div className={cn("grid", mini ? "grid-cols-7 gap-1" : "grid-cols-[repeat(7,minmax(0,1fr))_minmax(0,1.15fr)] gap-1.5")}>
      {WEEKDAYS.map((d) => (
        <div key={d} className={cn("pb-1 text-center font-medium text-muted-foreground", mini ? "text-[10px]" : "text-[11px]")}>
          {mini ? d.slice(0, 1) : d}
        </div>
      ))}
      {!mini && <div className="pb-1 text-center text-[11px] font-medium text-muted-foreground">Semaine</div>}

      {weeks.map((week) => {
        let wPnl = 0,
          wCount = 0;
        const cells = week.map((d) => {
          const key = format(d, "yyyy-MM-dd");
          const b = days.get(key);
          const inMonth = isSameMonth(d, month);
          if (b && inMonth) {
            wPnl += b.pnl;
            wCount += b.count;
          }
          const be = inMonth && isBeDay(b);
          // Journée breakeven (0 à +0,3R) : case grisée
          const tint = be ? "hsl(var(--muted-foreground) / 0.18)" : inMonth ? pnlTint(b?.pnl ?? 0, maxAbs) : undefined;
          return (
            <button
              key={key}
              type="button"
              disabled={!onDayClick || !inMonth}
              onClick={() => onDayClick?.(d)}
              style={{ background: tint }}
              aria-label={`${format(d, "d MMMM", { locale: fr })}${b ? ` : ${money(b.pnl, currency)}` : ""}`}
              className={cn(
                "relative rounded-md text-left transition-[box-shadow,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                mini ? "flex aspect-square items-center justify-center text-[11px]" : "flex min-h-[84px] flex-col p-2 sm:min-h-[96px]",
                inMonth ? (tint ? "" : "bg-muted/40") : "opacity-35",
                onDayClick && inMonth && "hover:ring-1 hover:ring-foreground/15 active:scale-[0.98]",
                selected === key && "ring-2 ring-primary",
              )}
            >
              <span
                className={cn(
                  "tabular",
                  mini ? "" : "text-[12px] font-medium text-muted-foreground",
                  isToday(d) && "flex size-5 items-center justify-center rounded-full bg-primary !text-primary-foreground",
                  isToday(d) && mini && "size-5",
                )}
              >
                {format(d, "d")}
              </span>
              {!mini && b && inMonth && (
                <span className="mt-auto space-y-0.5">
                  <span className={cn("block tabular text-[13px] font-semibold", be ? "text-muted-foreground" : b.pnl > 0 ? "text-gain" : b.pnl < 0 ? "text-loss" : "")}>
                    {money(b.pnl, currency, { sign: true, compact: true })}
                  </span>
                  <span className="block text-[11px] text-muted-foreground">
                    {b.count} trade{b.count > 1 ? "s" : ""}
                    {be && " · BE"}
                  </span>
                </span>
              )}
            </button>
          );
        });
        return [
          ...cells,
          !mini && (
            <div key={`w-${format(week[0], "yyyy-MM-dd")}`} className="flex min-h-[84px] flex-col justify-center rounded-md border bg-card px-2.5 py-2 sm:min-h-[96px]">
              <span className={cn("tabular text-[13px] font-semibold", wPnl > 0 ? "text-gain" : wPnl < 0 ? "text-loss" : "text-muted-foreground")}>
                {wCount ? money(wPnl, currency, { sign: true, compact: true }) : "—"}
              </span>
              <span className="text-[11px] text-muted-foreground">{wCount ? `${wCount} trades` : "Aucun trade"}</span>
            </div>
          ),
        ];
      })}
    </div>
  );
}
