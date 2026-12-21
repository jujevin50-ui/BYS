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
import { SummaryCard } from "./summary-card";

/**
 * Dashboard volontairement épuré : le résultat et la courbe, les positions ouvertes s'il y en a,
 * et les derniers trades. Le détail (paires, jours, heures…) vit dans Stats.
 */
export function DashboardView({ scope }: { scope?: TraderFilter }) {
  const { trades, all, trader } = useFilteredTrades(scope);
  const router = useRouter();
  const { data } = useTrackRecord();

  if (all.length === 0) {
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
    <div className="space-y-6">
      <SummaryCard trades={trades} scope={trader} />

      {data.openPositions.some((p) => trader === "all" || p.traderId === trader) && <OpenPositions compact scope={trader} />}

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
          <TradeTable trades={trades.slice(0, 5)} compact showTrader={trader === "all"} />
        ) : (
          <EmptyState compact title="Aucun trade sur la période" description="Élargis la période dans la barre du haut." />
        )}
      </Panel>
    </div>
  );
}
