"use client";

import { ArrowDown, ArrowUp, Image as ImageIcon, Star } from "lucide-react";
import { TraderDot } from "@/components/app/trader-avatar";
import { useUI } from "@/components/app/ui-state";
import { Badge } from "@/components/ui/badge";
import { useTrackRecord } from "@/lib/data/store";
import { fdate, money, pnlClass, rMultiple } from "@/lib/format";
import { SESSION_LABELS, type Trade } from "@/lib/types";
import { cn } from "@/lib/utils";

export type SortKey = "date" | "pnl" | "r";

function Th({
  children,
  className,
  sortKey,
  sort,
  onSort,
}: {
  children: React.ReactNode;
  className?: string;
  sortKey?: SortKey;
  sort?: { key: SortKey; dir: "asc" | "desc" };
  onSort?: (k: SortKey) => void;
}) {
  const active = sortKey && sort?.key === sortKey;
  return (
    <th className={cn("h-9 px-3 text-left text-[11px] font-medium text-muted-foreground first:pl-4 last:pr-4", className)}>
      {sortKey && onSort ? (
        <button onClick={() => onSort(sortKey)} className="inline-flex items-center gap-1 hover:text-foreground">
          {children}
          {active && (sort!.dir === "desc" ? <ArrowDown className="size-3" /> : <ArrowUp className="size-3" />)}
        </button>
      ) : (
        children
      )}
    </th>
  );
}

export function TradeTable({
  trades,
  compact = false,
  sort,
  onSort,
}: {
  trades: Trade[];
  compact?: boolean;
  sort?: { key: SortKey; dir: "asc" | "desc" };
  onSort?: (k: SortKey) => void;
}) {
  const { data, trader } = useTrackRecord();
  const { openTradeSheet } = useUI();
  // Dans l'espace d'un trader, la colonne/pastille trader est inutile
  const showTrader = trader === "all";
  const names = Object.fromEntries(data.traders.map((t) => [t.id, t.name]));

  return (
    <div className="overflow-x-auto scrollbar-thin">
      <table className="w-full border-collapse text-[13px]">
        <thead className="border-b">
          <tr>
            <Th sortKey="date" sort={sort} onSort={onSort}>Date</Th>
            {!compact && showTrader && <Th>Trader</Th>}
            <Th>Paire</Th>
            <Th>Sens</Th>
            {!compact && <Th className="hidden lg:table-cell">Stratégie</Th>}
            {!compact && <Th className="hidden xl:table-cell">Session</Th>}
            <Th sortKey="r" sort={sort} onSort={onSort} className="text-right">R</Th>
            <Th sortKey="pnl" sort={sort} onSort={onSort} className="text-right">P&L</Th>
            {!compact && <Th className="hidden w-16 sm:table-cell"><span className="sr-only">Infos</span></Th>}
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
              <td className={cn("whitespace-nowrap px-3 pl-4 tabular text-muted-foreground", compact ? "py-2" : "py-3")}>
                <span className="flex items-center gap-2">
                  {compact && showTrader && <TraderDot id={t.traderId} />}
                  {fdate(t.date, compact ? "d MMM" : "d MMM yyyy · HH:mm")}
                </span>
              </td>
              {!compact && showTrader && (
                <td className="whitespace-nowrap px-3">
                  <span className="flex items-center gap-2">
                    <TraderDot id={t.traderId} />
                    {names[t.traderId]}
                  </span>
                </td>
              )}
              <td className="px-3 font-medium">{t.pair}</td>
              <td className="px-3">
                <Badge variant={t.direction}>{t.direction === "long" ? "Long" : "Short"}</Badge>
              </td>
              {!compact && <td className="hidden px-3 text-muted-foreground lg:table-cell">{t.setup}</td>}
              {!compact && <td className="hidden px-3 text-muted-foreground xl:table-cell">{SESSION_LABELS[t.session]}</td>}
              <td className={cn("whitespace-nowrap px-3 text-right tabular font-medium", pnlClass(t.r))}>{rMultiple(t.r)}</td>
              <td className={cn("whitespace-nowrap px-3 text-right tabular font-semibold last:pr-4", pnlClass(t.pnl))}>
                {money(t.pnl, data.currency, { sign: true })}
              </td>
              {!compact && (
                <td className="hidden px-3 pr-4 sm:table-cell">
                  <span className="flex items-center justify-end gap-1.5 text-muted-foreground/70">
                    {t.screenshot && <ImageIcon className="size-3.5" strokeWidth={1.75} />}
                    {t.rating ? (
                      <span className="inline-flex items-center gap-0.5 text-[11px] tabular">
                        <Star className="size-3 fill-amber-400 text-amber-400" />
                        {t.rating}
                      </span>
                    ) : null}
                  </span>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
