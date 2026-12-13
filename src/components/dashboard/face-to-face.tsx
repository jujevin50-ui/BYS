"use client";

import { useMemo } from "react";
import { TraderAvatar } from "@/components/app/trader-avatar";
import { Panel } from "@/components/ui/panel";
import { useTrackRecord } from "@/lib/data/store";
import { money, num, pct, pnlClass } from "@/lib/format";
import { useFilteredTrades } from "@/lib/hooks";
import { computeMetrics } from "@/lib/stats";
import { cn } from "@/lib/utils";

function CompareBar({ label, a, b, fa, fb }: { label: string; a: number; b: number; fa: string; fb: string }) {
  // Part relative de chaque trader (sur valeurs positives, minimum visuel de 4 %)
  const pa = Math.max(0, a),
    pb = Math.max(0, b);
  const total = pa + pb;
  const shareA = total ? Math.min(96, Math.max(4, (pa / total) * 100)) : 50;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className={cn("tabular font-semibold", a >= b && "text-foreground", a < b && "text-muted-foreground")}>{fa}</span>
        <span className="text-[11px] text-muted-foreground">{label}</span>
        <span className={cn("tabular font-semibold", b >= a && "text-foreground", b < a && "text-muted-foreground")}>{fb}</span>
      </div>
      <div className="flex h-1.5 gap-0.5 overflow-hidden rounded-full">
        <div className="rounded-l-full bg-traderA transition-[width] duration-500" style={{ width: `${shareA}%` }} />
        <div className="flex-1 rounded-r-full bg-traderB" />
      </div>
    </div>
  );
}

export function FaceToFace({ className }: { className?: string }) {
  const { data } = useTrackRecord();
  const { trades } = useFilteredTrades("all");
  const [ma, mb] = useMemo(
    () => (["a", "b"] as const).map((id) => computeMetrics(trades.filter((t) => t.traderId === id))),
    [trades],
  );
  const [ta, tb] = data.traders;
  const c = data.currency;

  return (
    <Panel className={className} title="Face à face" subtitle="Sur la période sélectionnée">
      <div className="grid grid-cols-2 gap-3 pb-4">
        {[
          { t: ta, m: ma },
          { t: tb, m: mb },
        ].map(({ t, m }, i) => (
          <div key={t.id} className={cn("flex flex-col items-center gap-1.5 rounded-lg p-3 text-center", i === 0 ? "bg-traderA/[0.07]" : "bg-traderB/[0.07]")}>
            <TraderAvatar trader={t} size={36} />
            <p className="text-[13px] font-semibold">{t.name}</p>
            <p className={cn("tabular text-lg font-semibold tracking-tight", pnlClass(m.netPnl))}>{money(m.netPnl, c, { sign: true })}</p>
            <p className="text-[11px] text-muted-foreground tabular">{m.count} trades</p>
          </div>
        ))}
      </div>
      <div className="space-y-3.5">
        <CompareBar label="P&L net" a={ma.netPnl} b={mb.netPnl} fa={money(ma.netPnl, c, { compact: true, sign: true })} fb={money(mb.netPnl, c, { compact: true, sign: true })} />
        <CompareBar label="Winrate" a={ma.winrate} b={mb.winrate} fa={pct(ma.winrate, 0)} fb={pct(mb.winrate, 0)} />
        <CompareBar
          label="Profit factor"
          a={Number.isFinite(ma.profitFactor) ? ma.profitFactor : 10}
          b={Number.isFinite(mb.profitFactor) ? mb.profitFactor : 10}
          fa={num(ma.profitFactor)}
          fb={num(mb.profitFactor)}
        />
        <CompareBar label="R moyen" a={ma.avgR} b={mb.avgR} fa={`${num(ma.avgR)}R`} fb={`${num(mb.avgR)}R`} />
      </div>
    </Panel>
  );
}
