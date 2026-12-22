"use client";

import { useMemo } from "react";
import { Card } from "@/components/ui/card";
import { Delta } from "@/components/ui/metric";
import { useTrackRecord } from "@/lib/data/store";
import { money, pnlClass, rMultiple } from "@/lib/format";
import { computeMetrics, delta } from "@/lib/stats";
import { PERIOD_LABELS, type Trade, type TraderFilter } from "@/lib/types";
import { cn } from "@/lib/utils";
import { EquityCurve } from "./equity-curve";

/**
 * Carte principale du dashboard : une seule information dominante (le résultat de la période),
 * sa tendance, puis la courbe de performance avec le drawdown dessous.
 */
export function SummaryCard({
  trades,
  prevTrades,
  scope,
}: {
  trades: Trade[];
  prevTrades: Trade[] | null;
  scope: TraderFilter;
}) {
  const { data, period } = useTrackRecord();
  const m = useMemo(() => computeMetrics(trades), [trades]);
  const p = useMemo(() => (prevTrades?.length ? computeMetrics(prevTrades) : null), [prevTrades]);
  const change = delta(m.netPnl, p?.netPnl);

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-6 px-6 pt-6 sm:px-8 sm:pt-7 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <p className="text-[13px] text-muted-foreground">Résultat net · {PERIOD_LABELS[period].toLowerCase()}</p>
          <div className="mt-2.5 flex flex-wrap items-center gap-3">
            <p className={cn("num-hero text-[44px] sm:text-[52px]", pnlClass(m.netPnl))}>
              {money(m.netPnl, data.currency, { sign: true })}
            </p>
            <Delta value={change} className="text-[12px]" />
          </div>
          <p className="mt-3 text-[13px] text-muted-foreground">
            <span className="tabular text-foreground/80">{m.count}</span> trade{m.count > 1 ? "s" : ""}
            <span className="mx-2 text-foreground/20">/</span>
            <span className={cn("tabular", pnlClass(m.totalR))}>{rMultiple(m.totalR)}</span> au total
            {p && (
              <>
                <span className="mx-2 text-foreground/20">/</span>
                période précédente <span className={cn("tabular", pnlClass(p.netPnl))}>{money(p.netPnl, data.currency, { sign: true })}</span>
              </>
            )}
          </p>
        </div>
      </div>
      <div className="mt-4 px-2 pb-4 sm:px-4">
        <EquityCurve trades={trades} scope={scope} />
      </div>
    </Card>
  );
}
