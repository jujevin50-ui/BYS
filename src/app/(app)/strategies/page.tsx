"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { PageHeader } from "@/components/app/page-header";
import { TraderAvatar } from "@/components/app/trader-avatar";
import { StrategyCard } from "@/components/strategies/strategy-card";
import { StrategyDialog } from "@/components/strategies/strategy-dialog";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { useTrackRecord } from "@/lib/data/store";
import { useFilteredTrades } from "@/lib/hooks";
import { PERIOD_LABELS, type Strategy } from "@/lib/types";

export default function StrategiesPage() {
  const { data, trader, period } = useTrackRecord();
  const { trades } = useFilteredTrades();
  const [dialog, setDialog] = useState<{ open: boolean; editing: Strategy | null }>({ open: false, editing: null });
  const traders = trader === "all" ? data.traders : data.traders.filter((t) => t.id === trader);

  return (
    <>
      <PageHeader
        title="Stratégies"
        subtitle={`Stats sur : ${PERIOD_LABELS[period].toLowerCase()}`}
        actions={
          <Button variant="secondary" onClick={() => setDialog({ open: true, editing: null })}>
            <Plus /> Stratégie
          </Button>
        }
      />

      <div className="space-y-8">
        {traders.map((t) => {
          const list = data.strategies
            .filter((s) => s.traderId === t.id)
            .sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name));
          return (
            <section key={t.id} className="space-y-3">
              {trader === "all" && (
                <h2 className="flex items-center gap-2 text-[15px] font-semibold">
                  <TraderAvatar trader={t} size={22} /> {t.name}
                  <span className="text-[13px] font-normal text-muted-foreground">· {list.length} stratégie{list.length > 1 ? "s" : ""}</span>
                </h2>
              )}
              {list.length === 0 ? (
                <EmptyState
                  compact
                  title={`${t.name} n'a pas encore de stratégie`}
                  description="Décris tes setups pour comparer leurs résultats."
                  action={<Button onClick={() => setDialog({ open: true, editing: null })}>Créer une stratégie</Button>}
                />
              ) : (
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {list.map((s) => (
                    <StrategyCard
                      key={s.id}
                      strategy={s}
                      trades={trades.filter((x) => x.traderId === t.id)}
                      onEdit={() => setDialog({ open: true, editing: s })}
                    />
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>

      <StrategyDialog open={dialog.open} editing={dialog.editing} onOpenChange={(open) => setDialog((d) => ({ ...d, open }))} />
    </>
  );
}
