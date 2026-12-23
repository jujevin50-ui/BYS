"use client";

import { addMonths, format, parseISO } from "date-fns";
import { fr } from "date-fns/locale";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/app/page-header";
import { DaySheet } from "@/components/calendar/day-sheet";
import { MonthGrid } from "@/components/calendar/month-grid";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { filterAccount } from "@/lib/accounts";
import { useTrackRecord } from "@/lib/data/store";
import { money, pct, pnlClass } from "@/lib/format";
import { byDay, computeMetrics, filterTrader } from "@/lib/stats";
import { useConsumedParams, useTraderState } from "@/lib/hooks";
import { cn } from "@/lib/utils";

const isMonth = (v: unknown): v is string => typeof v === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(v);

function CalendarInner() {
  const { data, trader, accountFilter } = useTrackRecord();
  const params = useSearchParams();
  // Mois affiché : retrouvé en revenant sur la page (tant que l'onglet est ouvert)
  const [monthIso, setMonthIso] = useTraderState<string>("tr-calendar-month", format(new Date(), "yyyy-MM"), isMonth, "session");
  const month = useMemo(() => parseISO(`${monthIso}-01`), [monthIso]);
  const setMonth = (d: Date) => setMonthIso(format(d, "yyyy-MM"));
  const [day, setDay] = useState<string | null>(null);

  useEffect(() => {
    const d = params.get("day");
    if (d) {
      setMonthIso(d.slice(0, 7));
      setDay(d);
    }
  }, [params, setMonthIso]);
  useConsumedParams(params.has("day"));

  const trades = useMemo(() => filterAccount(filterTrader(data.trades, trader), accountFilter), [data.trades, trader, accountFilter]);
  const days = useMemo(() => byDay(trades), [trades]);
  const monthKey = format(month, "yyyy-MM");
  const m = useMemo(() => computeMetrics(trades.filter((t) => format(parseISO(t.date), "yyyy-MM") === monthKey)), [trades, monthKey]);
  const tradingDays = [...days.keys()].filter((k) => k.startsWith(monthKey));
  const greenDays = tradingDays.filter((k) => (days.get(k)?.pnl ?? 0) > 0).length;

  return (
    <>
      <PageHeader title="Calendrier" period={false} accountMenu />

      <Card className="p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 className="min-w-[150px] text-lg font-semibold capitalize tracking-tight">{format(month, "MMMM yyyy", { locale: fr })}</h2>
            <div className="flex">
              <Button variant="ghost" size="icon-sm" aria-label="Mois précédent" onClick={() => setMonth(addMonths(month, -1))}>
                <ChevronLeft />
              </Button>
              <Button variant="ghost" size="icon-sm" aria-label="Mois suivant" onClick={() => setMonth(addMonths(month, 1))}>
                <ChevronRight />
              </Button>
            </div>
            <Button variant="secondary" size="sm" onClick={() => setMonth(new Date())}>
              Aujourd&apos;hui
            </Button>
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
            <span>
              P&L du mois{" "}
              <span className={cn("tabular text-[13px] font-semibold", pnlClass(m.netPnl))}>{money(m.netPnl, data.currency, { sign: true })}</span>
            </span>
            <span>
              Jours verts <span className="tabular font-semibold text-gain">{greenDays}/{tradingDays.length}</span>
            </span>
            <span>
              Winrate <span className="tabular font-semibold text-info">{m.count ? pct(m.winrate, 0) : "—"}</span>
            </span>
            <span>
              Trades <span className="tabular font-semibold text-foreground">{m.count}</span>
            </span>
          </div>
        </div>
        <div className="overflow-x-auto scrollbar-thin">
          <div className="min-w-[680px]">
            <MonthGrid month={month} days={days} currency={data.currency} onDayClick={(d) => setDay(format(d, "yyyy-MM-dd"))} selected={day} />
          </div>
        </div>
      </Card>

      <DaySheet day={day} trades={trades} onClose={() => setDay(null)} />
    </>
  );
}

export default function CalendarPage() {
  return (
    <Suspense>
      <CalendarInner />
    </Suspense>
  );
}
