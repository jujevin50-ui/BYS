"use client";

import { useRouter } from "next/navigation";
import { TradeTable } from "@/components/trades/trade-table";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Panel } from "@/components/ui/panel";
import { useFilteredTrades } from "@/lib/hooks";
import type { TraderFilter } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useTrackRecord } from "@/lib/data/store";
import { OpenPositions } from "@/components/desk/open-positions";
import { EquityCurve } from "./equity-curve";
import { KpiRow } from "./kpi-row";
import { DailyPnlCard, PairPnlCard, WeekdayPnlCard, WinLossDonut } from "./small-charts";

/** Dashboard : vue binôme ou d'un membre (le seul écran avec un filtre de membre). */
export function DashboardView({ scope }: { scope?: TraderFilter }) {
  const { trades, prevTrades, all, trader } = useFilteredTrades(scope);
  const router = useRouter();
  const { data } = useTrackRecord();
  const showFace = trader === "all";

  if (all.length === 0) {
    return (
      <Panel title="Bienvenue 👋">
        <EmptyState
          title="Ajoute ton premier trade"
          description="Le dashboard, l'equity curve et les stats se rempliront automatiquement."
          action={<Button asChild><a href="/trades">Aller au Trade log</a></Button>}
        />
      </Panel>
    );
  }

  return (
    <div className="space-y-4">
      <KpiRow trades={trades} prevTrades={prevTrades} />

      <div className="grid gap-4 xl:grid-cols-12">
        <EquityCurve scope={trader} className="xl:col-span-8" />
        <div className="grid gap-4 md:grid-cols-2 xl:col-span-4 xl:grid-cols-1">
          <WinLossDonut trades={trades} />
          <WeekdayPnlCard trades={trades} />
        </div>
      </div>

      {data.openPositions.some((p) => trader === "all" || p.traderId === trader) && <OpenPositions compact scope={trader} />}

      <div className="grid gap-4 lg:grid-cols-12">
        <PairPnlCard trades={trades} className="lg:col-span-5" />
        <DailyPnlCard trades={trades} className="lg:col-span-7" />
      </div>

      <Panel
        title="Derniers trades"
       
        contentClassName="px-0 pb-1"
        actions={
          <Button variant="ghost" size="sm" onClick={() => router.push("/trades")}>
            Tout voir
          </Button>
        }
      >
        {trades.length ? (
          <TradeTable trades={trades.slice(0, 5)} compact showTrader={showFace} />
        ) : (
          <EmptyState compact title="Aucun trade sur la période" description="Élargis la période dans la barre du haut." />
        )}
      </Panel>

    </div>
  );
}
