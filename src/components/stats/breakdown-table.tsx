"use client";

import { useTrackRecord } from "@/lib/data/store";
import { money, num, pct, pnlClass } from "@/lib/format";
import { cn } from "@/lib/utils";

export interface BreakdownRow {
  key: string;
  count: number;
  winrate: number;
  avgR: number;
  pnl: number;
}

/** Tableau de répartition avec barre de P&L proportionnelle. */
export function BreakdownTable({ rows, keyLabel, category }: { rows: BreakdownRow[]; keyLabel: string; /** La première colonne est une catégorie (stratégie) */ category?: boolean }) {
  const { data } = useTrackRecord();
  const max = Math.max(1, ...rows.map((r) => Math.abs(r.pnl)));
  return (
    <div className="overflow-x-auto scrollbar-thin">
      <table className="w-full text-[13px]">
        <thead>
          <tr className="border-b text-[11px] text-muted-foreground">
            <th className="h-8 pl-4 text-left font-medium">{keyLabel}</th>
            <th className="px-3 text-right font-medium">Trades</th>
            <th className="px-3 text-right font-medium">Winrate</th>
            <th className="px-3 text-right font-medium">R moyen</th>
            <th className="w-[40%] px-3 pr-4 text-right font-medium">P&L</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="border-b border-border/60 last:border-0">
              <td className={cn("py-2.5 pl-4 font-medium", category && "text-cat")}>{r.key}</td>
              <td className="px-3 text-right tabular text-muted-foreground">{r.count}</td>
              <td className="px-3 text-right tabular text-info">{pct(r.winrate, 0)}</td>
              <td className={cn("px-3 text-right tabular", pnlClass(r.avgR))}>{num(r.avgR)}R</td>
              <td className="px-3 pr-4">
                <div className="flex items-center justify-end gap-3">
                  <div className="hidden h-1.5 flex-1 overflow-hidden rounded-full bg-muted sm:block">
                    <div
                      className={cn("h-full rounded-full", r.pnl >= 0 ? "bg-gain/80" : "bg-loss/80")}
                      style={{ width: `${(Math.abs(r.pnl) / max) * 100}%` }}
                    />
                  </div>
                  <span className={cn("w-24 text-right tabular font-semibold", pnlClass(r.pnl))}>
                    {money(r.pnl, data.currency, { sign: true })}
                  </span>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
