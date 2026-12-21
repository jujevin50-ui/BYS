"use client";

import { useMemo } from "react";
import { Card } from "@/components/ui/card";
import { useTrackRecord } from "@/lib/data/store";
import { money, num, pct, pnlClass } from "@/lib/format";
import { computeMetrics } from "@/lib/stats";
import { PERIOD_LABELS, type Trade, type TraderFilter } from "@/lib/types";
import { cn } from "@/lib/utils";
import { EquityCurve } from "./equity-curve";

/** Carte principale du dashboard : le résultat, trois repères et la courbe. Rien de plus. */
export function SummaryCard({ trades, scope }: { trades: Trade[]; scope: TraderFilter }) {
  const { data, period } = useTrackRecord();
  const m = useMemo(() => computeMetrics(trades), [trades]);

  const stats = [
    { label: "Winrate", value: pct(m.winrate, 0) },
    { label: "Profit factor", value: num(m.profitFactor) },
    { label: "Drawdown max", value: money(-m.maxDrawdown, data.currency) },
  ];

  return (
    <Card className="p-6 sm:p-8">
      <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-sm text-muted-foreground">Résultat · {PERIOD_LABELS[period].toLowerCase()}</p>
          <p className={cn("tabular mt-2 text-5xl font-semibold leading-none tracking-[-0.03em]", pnlClass(m.netPnl))}>
            {money(m.netPnl, data.currency, { sign: true })}
          </p>
          <p className="mt-3 text-sm text-muted-foreground">
            {m.count} trade{m.count > 1 ? "s" : ""}
          </p>
        </div>
        <dl className="flex gap-10">
          {stats.map((s) => (
            <div key={s.label}>
              <dt className="text-xs text-muted-foreground">{s.label}</dt>
              <dd className="tabular mt-1.5 text-xl font-medium tracking-tight">{s.value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="-mx-2 mt-8">
        <EquityCurve trades={trades} scope={scope} />
      </div>
    </Card>
  );
}
