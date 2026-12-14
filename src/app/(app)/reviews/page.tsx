"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { PageHeader } from "@/components/app/page-header";
import { TraderDot } from "@/components/app/trader-avatar";
import { ReviewForm } from "@/components/reviews/review-form";
import { ReviewHistory } from "@/components/reviews/review-history";
import { ReviewStats } from "@/components/reviews/review-stats";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { useTrackRecord } from "@/lib/data/store";
import { dateFromPeriodKey, inRange, periodBounds, periodKey, periodLabel, shiftPeriod } from "@/lib/periods";
import type { ReviewPeriod, TraderId } from "@/lib/types";

export default function ReviewsPage() {
  return (
    <Suspense>
      <Reviews />
    </Suspense>
  );
}

function Reviews() {
  const { data, trader: globalTrader } = useTrackRecord();
  const params = useSearchParams();
  const qPeriod = params.get("period");
  const qDate = params.get("date");
  const qTrader = params.get("trader");
  const [period, setPeriod] = useState<ReviewPeriod>(() =>
    qPeriod === "day" || qPeriod === "week" || qPeriod === "month" ? qPeriod : "week",
  );
  const [date, setDate] = useState(() => {
    const d = qDate && /^\d{4}-\d{2}-\d{2}$/.test(qDate) ? new Date(`${qDate}T12:00:00`) : null;
    return d && !Number.isNaN(d.getTime()) ? d : new Date();
  });
  const [pickedTrader, setTraderId] = useState<TraderId>(qTrader === "b" ? "b" : "a");
  // Dans l'espace d'un trader, les bilans sont toujours les siens
  const traderId: TraderId = globalTrader === "all" ? pickedTrader : globalTrader;

  const key = periodKey(period, date);
  const bounds = periodBounds(period, date);
  const trades = useMemo(
    () => data.trades.filter((t) => t.traderId === traderId && inRange(t.date, bounds)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data.trades, traderId, key, period],
  );
  const existing = data.reviews.find((r) => r.traderId === traderId && r.period === period && r.periodKey === key);
  const isCurrent = key === periodKey(period, new Date());

  return (
    <>
      <PageHeader title="Bilans" subtitle="Prends du recul : jour, semaine ou mois" period={false} />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Segmented
          aria-label="Type de bilan"
          value={period}
          onChange={setPeriod}
          options={[
            { value: "day", label: "Jour" },
            { value: "week", label: "Semaine" },
            { value: "month", label: "Mois" },
          ]}
        />
        <div className="flex items-center gap-1 rounded-lg border bg-card px-1 shadow-soft">
          <Button variant="ghost" size="icon-sm" aria-label="Période précédente" onClick={() => setDate((d) => shiftPeriod(period, d, -1))}>
            <ChevronLeft />
          </Button>
          <span className="min-w-[180px] px-1 text-center text-[13px] font-medium first-letter:uppercase">{periodLabel(period, date)}</span>
          <Button variant="ghost" size="icon-sm" aria-label="Période suivante" onClick={() => setDate((d) => shiftPeriod(period, d, 1))}>
            <ChevronRight />
          </Button>
        </div>
        {!isCurrent && (
          <Button variant="secondary" size="sm" onClick={() => setDate(new Date())}>
            Aujourd&apos;hui
          </Button>
        )}
        {globalTrader === "all" && (
        <Segmented
          className="ml-auto"
          aria-label="Trader"
          value={traderId}
          onChange={setTraderId}
          options={data.traders.map((t) => ({
            value: t.id,
            label: (
              <span className="inline-flex items-center gap-1.5">
                <TraderDot id={t.id} /> {t.name}
              </span>
            ),
          }))}
        />
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="space-y-4">
          <ReviewStats trades={trades} />
          <ReviewHistory
            scope={globalTrader}
            activeId={existing?.id}
            onOpen={(r) => {
              setPeriod(r.period);
              setTraderId(r.traderId);
              setDate(dateFromPeriodKey(r.period, r.periodKey));
            }}
          />
        </div>
        <ReviewForm traderId={traderId} period={period} periodKey={key} existing={existing} />
      </div>
    </>
  );
}
