"use client";

import { useRouter } from "next/navigation";
import { TradeTable } from "@/components/trades/trade-table";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Panel } from "@/components/ui/panel";
import { useFilteredTrades } from "@/lib/hooks";
import type { TraderFilter } from "@/lib/types";
import { useTrackRecord } from "@/lib/data/store";
import { OpenPositions } from "@/components/desk/open-positions";
import { Disclosure } from "@/components/ui/disclosure";
import { InsightTiles } from "./insights";
import { KeyFigures } from "./key-figures";
import { KpiRow } from "./kpi-row";
import { DailyPnlCard, PairPnlCard, WeekdayPnlCard, WinLossDonut } from "./small-charts";
import { SummaryCard } from "./summary-card";

/**
 * Dashboard en trois niveaux de lecture :
 * 1. le résultat et la courbe (performance + drawdown),
 * 2. quatre chiffres clés (expectancy, gain et perte moyens en R, avancement vers l'objectif),
 * 3. l'analyse détaillée, repliée par défaut (synthèse, indicateurs avec tendance, répartitions, P&L par paire / jour).
 */
export function DashboardView({ scope }: { scope?: TraderFilter }) {
  const { trades, prevTrades, all, trader } = useFilteredTrades(scope);
  const router = useRouter();
  const { accountFilter } = useTrackRecord();

  if (all.length === 0 && accountFilter === "all") {
    return (
      <Panel title="Bienvenue">
        <EmptyState
          title="Ajoute ton premier trade"
          description="Le résultat et la courbe se rempliront automatiquement."
          action={<Button asChild><a href="/trades">Aller au Trade log</a></Button>}
        />
      </Panel>
    );
  }

  return (
    <div className="space-y-5">
      {/* Ce qui est en jeu maintenant passe avant le bilan de la période */}
      <OpenPositions scope={trader} />

      <SummaryCard trades={trades} prevTrades={prevTrades} scope={trader} />

      <KeyFigures trades={trades} prevTrades={prevTrades} all={all} scope={trader} />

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
          <TradeTable trades={trades.slice(0, 5)} showTrader={trader === "all"} />
        ) : (
          <EmptyState compact title="Aucun trade sur la période" description="Élargis la période ou change de compte en haut de la page." />
        )}
      </Panel>

      <Disclosure storageKey="dashboard-details" title="Analyse détaillée" hint="Performance, risque, régularité, tendances, gagnants / perdants, P&L par jour et par paire">
        <div className="space-y-4">
          <InsightTiles trades={trades} prevTrades={prevTrades} />
          <KpiRow trades={trades} prevTrades={prevTrades} />
          <div className="grid gap-4 lg:grid-cols-2">
            <WinLossDonut trades={trades} />
            <WeekdayPnlCard trades={trades} />
          </div>
          <div className="grid gap-4 lg:grid-cols-12">
            <PairPnlCard trades={trades} className="lg:col-span-5" />
            <DailyPnlCard trades={trades} className="lg:col-span-7" />
          </div>
        </div>
      </Disclosure>
    </div>
  );
}
