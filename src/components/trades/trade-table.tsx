"use client";

import { TraderDot } from "@/components/app/trader-avatar";
import { useUI } from "@/components/app/ui-state";
import { DirectionTag } from "@/components/ui/direction";
import { useTrackRecord } from "@/lib/data/store";
import { fdate, money, pnlClass, rMultiple } from "@/lib/format";
import type { Trade } from "@/lib/types";
import { cn } from "@/lib/utils";

const th = "h-9 px-3 text-left text-[11px] font-medium text-muted-foreground first:pl-4 last:pr-4";
const td = "whitespace-nowrap px-3 py-2 first:pl-4 last:pr-4";

/** Petit tableau de trades (Dashboard, jour du calendrier). La liste complète est dans `TradeList`. */
export function TradeTable({ trades, showTrader = false }: { trades: Trade[]; /** Pastille du membre : Dashboard en vue binôme */ showTrader?: boolean }) {
  const { data } = useTrackRecord();
  const { openTradeSheet } = useUI();
  return (
    <div className="overflow-x-auto scrollbar-thin">
      <table className="w-full border-collapse text-[13px]">
        <thead className="border-b">
          <tr>
            <th className={th}>Date</th>
            <th className={th}>Paire</th>
            <th className={th}>Position</th>
            <th className={cn(th, "text-right")}>RR</th>
            <th className={cn(th, "text-right")}>P&L</th>
          </tr>
        </thead>
        <tbody>
          {trades.map((t) => (
            <tr
              key={t.id}
              tabIndex={0}
              onClick={() => openTradeSheet(t.id)}
              onKeyDown={(e) => e.key === "Enter" && openTradeSheet(t.id)}
              className="cursor-default border-b border-border/60 transition-colors duration-100 last:border-0 hover:bg-accent/40 focus-visible:bg-accent/60 focus-visible:outline-none"
            >
              <td className={cn(td, "tabular text-muted-foreground")}>
                <span className="flex items-center gap-2">
                  {showTrader && <TraderDot id={t.traderId} />}
                  {fdate(t.date, "d MMM")}
                </span>
              </td>
              <td className={cn(td, "font-medium")}>{t.pair}</td>
              <td className={td}><DirectionTag value={t.direction} /></td>
              <td className={cn(td, "text-right tabular font-medium", pnlClass(t.r))}>{rMultiple(t.r)}</td>
              <td className={cn(td, "text-right tabular font-semibold", pnlClass(t.pnl))}>{money(t.pnl, data.currency, { sign: true })}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
