"use client";

import { parseISO } from "date-fns";
import { Plus } from "lucide-react";
import { useMemo } from "react";
import { useUI } from "@/components/app/ui-state";
import { TradeTable } from "@/components/trades/trade-table";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useTrackRecord } from "@/lib/data/store";
import { fdate, money, pct, pnlClass, rMultiple } from "@/lib/format";
import { computeMetrics, localDayKey } from "@/lib/stats";
import type { Trade } from "@/lib/types";
import { cn } from "@/lib/utils";

export function DaySheet({ day, trades, onClose }: { day: string | null; trades: Trade[]; onClose: () => void }) {
  const { data } = useTrackRecord();
  const { openNewTrade } = useUI();
  const list = useMemo(() => (day ? trades.filter((t) => localDayKey(t.date) === day) : []), [day, trades]);
  const m = useMemo(() => computeMetrics(list), [list]);

  return (
    <Sheet open={!!day} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="max-w-lg">
        {day && (
          <>
            <SheetHeader>
              <SheetTitle className="text-[15px] font-semibold first-letter:uppercase">{fdate(day, "EEEE d MMMM yyyy")}</SheetTitle>
              <SheetDescription className="text-xs text-muted-foreground">Bilan de la journée</SheetDescription>
              <div className="mt-4 grid grid-cols-4 gap-2">
                {[
                  { l: "P&L", v: money(m.netPnl, data.currency, { sign: true }), c: pnlClass(m.netPnl) },
                  { l: "Trades", v: m.count },
                  { l: "Winrate", v: m.count ? pct(m.winrate, 0) : "—" },
                  { l: "R total", v: rMultiple(m.totalR), c: pnlClass(m.totalR) },
                ].map((s) => (
                  <div key={s.l} className="rounded-lg bg-muted/60 px-2.5 py-2">
                    <p className="text-[10px] text-muted-foreground">{s.l}</p>
                    <p className={cn("tabular text-[13px] font-semibold", s.c)}>{s.v}</p>
                  </div>
                ))}
              </div>
              {data.traders.length === 2 && m.count > 0 && (
                <div className="mt-3 flex gap-4 text-xs">
                  {data.traders.map((t) => {
                    const p = list.filter((x) => x.traderId === t.id).reduce((s, x) => s + x.pnl, 0);
                    return (
                      <span key={t.id} className="inline-flex items-center gap-1.5">
                        <span className={cn("size-2 rounded-full", t.id === "a" ? "bg-traderA" : "bg-traderB")} />
                        {t.name}
                        <span className={cn("tabular font-semibold", pnlClass(p))}>{money(p, data.currency, { sign: true })}</span>
                      </span>
                    );
                  })}
                </div>
              )}
            </SheetHeader>
            <SheetBody className="p-0">
              {list.length ? (
                <TradeTable trades={list} compact />
              ) : (
                <EmptyState compact title="Aucun trade ce jour-là" />
              )}
              <div className="p-4">
                <Button variant="secondary" className="w-full" onClick={() => openNewTrade(parseISO(day))}>
                  <Plus /> Ajouter un trade ce jour
                </Button>
              </div>
            </SheetBody>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
