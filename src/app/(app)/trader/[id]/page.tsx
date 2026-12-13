"use client";

import { Pencil } from "lucide-react";
import { notFound, useParams } from "next/navigation";
import { PageHeader } from "@/components/app/page-header";
import { TraderAvatar } from "@/components/app/trader-avatar";
import { DashboardView } from "@/components/dashboard/dashboard-view";
import { SetupBreakdown } from "@/components/stats/setup-breakdown";
import { Button } from "@/components/ui/button";
import { useTrackRecord } from "@/lib/data/store";
import { PERIOD_LABELS, type TraderId } from "@/lib/types";

export default function TraderPage() {
  const { id } = useParams<{ id: string }>();
  const { data, period, renameTrader } = useTrackRecord();
  const trader = data.traders.find((t) => t.id === id);
  if (!trader) notFound();

  return (
    <>
      <PageHeader
        title={
          <span className="flex items-center gap-3">
            <TraderAvatar trader={trader} size={32} />
            {trader.name}
          </span>
        }
        subtitle={`Espace personnel · ${PERIOD_LABELS[period]}`}
        filters={{ period: true }}
        actions={
          <Button
            variant="ghost"
            size="icon"
            aria-label="Renommer"
            onClick={() => {
              const name = prompt("Nouveau prénom", trader.name)?.trim();
              if (name) renameTrader(trader.id, name);
            }}
          >
            <Pencil />
          </Button>
        }
      />
      <div className="space-y-4">
        <DashboardView scope={trader.id as TraderId} />
        <SetupBreakdown scope={trader.id as TraderId} />
      </div>
    </>
  );
}
