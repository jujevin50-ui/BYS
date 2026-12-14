"use client";

import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { Sparkline } from "@/components/charts/sparkline";
import { Badge } from "@/components/ui/badge";
import { Panel } from "@/components/ui/panel";
import { useTrackRecord } from "@/lib/data/store";
import { money, num, pct, pnlClass } from "@/lib/format";
import { GAIN, LOSS } from "@/lib/hooks";
import { computeMetrics, cumulative } from "@/lib/stats";
import type { Strategy, Trade } from "@/lib/types";
import { cn } from "@/lib/utils";

export function StrategyCard({
  strategy,
  trades,
  onEdit,
}: {
  strategy: Strategy;
  /** Trades de la période, déjà filtrés sur le trader */
  trades: Trade[];
  onEdit: () => void;
}) {
  const { data, upsertStrategy, deleteStrategy } = useTrackRecord();
  const router = useRouter();
  const list = useMemo(() => trades.filter((t) => t.setup === strategy.name), [trades, strategy.name]);
  const m = useMemo(() => computeMetrics(list), [list]);
  const curve = useMemo(() => [{ v: 0 }, ...cumulative(list)], [list]);
  const { id, createdAt, updatedAt, ...input } = strategy;
  void createdAt;
  void updatedAt;

  return (
    <Panel
      className={cn(!strategy.active && "opacity-70")}
      title={
        <span className="flex items-center gap-2">
          {strategy.name}
          {strategy.timeframe && <Badge variant="outline">{strategy.timeframe}</Badge>}
          {!strategy.active && <Badge>Archivée</Badge>}
        </span>
      }
      subtitle={strategy.description || "Pas de description"}
      menu={[
        { label: "Modifier", onSelect: onEdit },
        { label: "Voir les trades", onSelect: () => router.push(`/trades?setup=${encodeURIComponent(strategy.name)}`) },
        {
          label: strategy.active ? "Archiver" : "Réactiver",
          onSelect: () => upsertStrategy({ ...input, active: !strategy.active }, id),
        },
        {
          label: "Supprimer",
          onSelect: () => {
            if (confirm(`Supprimer « ${strategy.name} » ? Les trades gardent leur libellé.`)) deleteStrategy(id);
          },
        },
      ]}
    >
      <div className="space-y-4">
        <div className="grid grid-cols-4 gap-2">
          {[
            { l: "P&L", v: money(m.netPnl, data.currency, { sign: true, compact: true }), c: pnlClass(m.netPnl) },
            { l: "Trades", v: m.count },
            { l: "Winrate", v: m.count ? pct(m.winrate, 0) : "—" },
            { l: "R moyen", v: m.count ? `${num(m.avgR)}R` : "—", c: pnlClass(m.avgR) },
          ].map((s) => (
            <div key={s.l} className="rounded-lg bg-muted/60 px-2.5 py-2">
              <p className="text-[10px] text-muted-foreground">{s.l}</p>
              <p className={cn("tabular truncate text-[13px] font-semibold", s.c)}>{s.v}</p>
            </div>
          ))}
        </div>

        <div className="h-10">
          {list.length > 1 ? (
            <Sparkline data={curve} color={m.netPnl >= 0 ? GAIN : LOSS} height={40} />
          ) : (
            <p className="flex h-full items-center text-xs text-muted-foreground">Pas assez de trades sur la période.</p>
          )}
        </div>

        {(strategy.pairs.length > 0 || strategy.checklist.length > 0) && (
          <div className="space-y-2.5 border-t pt-3">
            {strategy.pairs.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {strategy.pairs.map((p) => (
                  <Badge key={p}>{p}</Badge>
                ))}
              </div>
            )}
            {strategy.checklist.length > 0 && (
              <ul className="space-y-1">
                {strategy.checklist.map((c) => (
                  <li key={c} className="flex items-start gap-2 text-xs text-muted-foreground">
                    <span className="mt-0.5 flex size-3.5 shrink-0 items-center justify-center rounded-full bg-primary/15 text-[9px] text-primary">✓</span>
                    {c}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </Panel>
  );
}
