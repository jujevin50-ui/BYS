"use client";

import { useRouter } from "next/navigation";
import { useUI } from "@/components/app/ui-state";
import { TradeTable } from "@/components/trades/trade-table";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Panel } from "@/components/ui/panel";
import { useFilteredTrades } from "@/lib/hooks";
import type { TraderFilter } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useTrackRecord } from "@/lib/data/store";
import { OpenPositions } from "@/components/desk/open-positions";
import { SetupBreakdown } from "@/components/stats/setup-breakdown";
import { EquityCurve } from "./equity-curve";
import { FaceToFace } from "./face-to-face";
import { KpiRow } from "./kpi-row";
import { MiniCalendar } from "./mini-calendar";
import { DailyPnlCard, PairPnlCard, SessionPnlCard, WeekdayPnlCard, WinLossDonut } from "./small-charts";

/** Dashboard : vue binôme ou d'un membre (le seul écran avec un filtre de membre). */
export function DashboardView({ scope }: { scope?: TraderFilter }) {
  const { trades, prevTrades, all, trader } = useFilteredTrades(scope);
  const { openNewTrade } = useUI();
  const router = useRouter();
  const { data } = useTrackRecord();
  const showFace = trader === "all";

  if (all.length === 0) {
    return (
      <Panel title="Bienvenue 👋" subtitle="Ton track record est prêt.">
        <EmptyState
          title="Ajoute ton premier trade"
          description="Le dashboard, l'equity curve et les stats se rempliront automatiquement."
          action={<Button onClick={() => openNewTrade()}>+ Nouveau trade</Button>}
        />
      </Panel>
    );
  }

  return (
    <div className="space-y-4">
      <KpiRow trades={trades} prevTrades={prevTrades} />

      <div className={cn("grid gap-4", showFace && "xl:grid-cols-3")}>
        <EquityCurve scope={trader} className={showFace ? "xl:col-span-2" : undefined} />
        {showFace && <FaceToFace />}
      </div>

      {data.openPositions.some((p) => trader === "all" || p.traderId === trader) && <OpenPositions compact scope={trader} />}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <DailyPnlCard trades={trades} />
        <PairPnlCard trades={trades} />
        <WinLossDonut trades={trades} />
        <SessionPnlCard trades={trades} />
        <WeekdayPnlCard trades={trades} />
        <MiniCalendar scope={trader} />
      </div>

      <Panel
        title="Derniers trades"
        subtitle="Clique sur une ligne pour le détail"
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

      {!showFace && <SetupBreakdown scope={trader} />}
    </div>
  );
}
