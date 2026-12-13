"use client";

import { addMonths, format } from "date-fns";
import { fr } from "date-fns/locale";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { MonthGrid } from "@/components/calendar/month-grid";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { useTrackRecord } from "@/lib/data/store";
import { money, pnlClass } from "@/lib/format";
import { byDay, filterTrader } from "@/lib/stats";
import type { TraderFilter } from "@/lib/types";
import { cn } from "@/lib/utils";

export function MiniCalendar({ scope }: { scope: TraderFilter }) {
  const { data } = useTrackRecord();
  const router = useRouter();
  const [month, setMonth] = useState(() => new Date());
  const days = useMemo(() => byDay(filterTrader(data.trades, scope)), [data.trades, scope]);
  const total = useMemo(() => {
    const k = format(month, "yyyy-MM");
    let s = 0;
    for (const [d, b] of days) if (d.startsWith(k)) s += b.pnl;
    return s;
  }, [days, month]);

  return (
    <Panel
      title={<span className="capitalize">{format(month, "MMMM yyyy", { locale: fr })}</span>}
      subtitle={<span className={cn("tabular font-medium", pnlClass(total))}>{money(total, data.currency, { sign: true })}</span>}
      actions={
        <div className="flex">
          <Button variant="ghost" size="icon-sm" aria-label="Mois précédent" onClick={() => setMonth((m) => addMonths(m, -1))}>
            <ChevronLeft />
          </Button>
          <Button variant="ghost" size="icon-sm" aria-label="Mois suivant" onClick={() => setMonth((m) => addMonths(m, 1))}>
            <ChevronRight />
          </Button>
        </div>
      }
      menu={[{ label: "Ouvrir le calendrier", onSelect: () => router.push("/calendar") }]}
    >
      <MonthGrid
        month={month}
        days={days}
        currency={data.currency}
        variant="mini"
        onDayClick={(d) => router.push(`/calendar?day=${format(d, "yyyy-MM-dd")}`)}
      />
    </Panel>
  );
}
