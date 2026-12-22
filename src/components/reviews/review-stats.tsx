"use client";

import { useMemo } from "react";
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useUI } from "@/components/app/ui-state";
import { ChartTooltipBox, axisProps, zeroLine } from "@/components/charts/chart-tooltip";
import { RadialGauge } from "@/components/charts/radial-gauge";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Panel } from "@/components/ui/panel";
import { useTrackRecord } from "@/lib/data/store";
import { fdate, money, num, pct, pfClass, pnlClass, rMultiple } from "@/lib/format";
import { GAIN, LOSS } from "@/lib/hooks";
import { dateScale, moneyScale } from "@/lib/scale";
import { computeMetrics, equityByTrade } from "@/lib/stats";
import type { Trade } from "@/lib/types";
import { cn } from "@/lib/utils";

function TradeLine({ label, t }: { label: string; t: Trade | null }) {
  const { data } = useTrackRecord();
  const { openTradeSheet } = useUI();
  if (!t) return null;
  return (
    <button
      onClick={() => openTradeSheet(t.id)}
      className="flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left transition-colors hover:bg-accent/50"
    >
      <span>
        <span className="block text-[11px] text-muted-foreground">{label}</span>
        <span className="text-[13px] font-medium">
          {t.pair} <span className="font-normal text-muted-foreground">· {fdate(t.date, "d MMM HH:mm")}</span>
        </span>
      </span>
      <span className="text-right">
        <span className={cn("block tabular text-[13px] font-semibold", pnlClass(t.pnl))}>{money(t.pnl, data.currency, { sign: true })}</span>
        <span className={cn("block tabular text-[11px]", pnlClass(t.r))}>{rMultiple(t.r)}</span>
      </span>
    </button>
  );
}

export function ReviewStats({ trades }: { trades: Trade[] }) {
  const { data } = useTrackRecord();
  const m = useMemo(() => computeMetrics(trades), [trades]);
  const curve = useMemo(() => equityByTrade(trades), [trades]);
  const color = m.netPnl >= 0 ? GAIN : LOSS;

  return (
    <Panel title="Stats automatiques">
      {m.count === 0 ? (
        <EmptyState compact title="Aucun trade sur cette période" description="Tu peux quand même remplir ton bilan." />
      ) : (
        <div className="space-y-4">
          <div className="flex items-end justify-between">
            <div>
              <p className="text-[11px] text-muted-foreground">P&L net</p>
              <p className={cn("tabular text-3xl font-semibold tracking-tight", pnlClass(m.netPnl))}>
                {money(m.netPnl, data.currency, { sign: true })}
              </p>
              <div className="mt-1 flex gap-1.5">
                <Badge>{m.count} trades</Badge>
                <Badge variant={m.totalR >= 0 ? "gain" : "loss"}>{rMultiple(m.totalR)}</Badge>
              </div>
            </div>
            <div className="relative">
              <RadialGauge value={m.winrate} size={64} stroke={6} />
              <span className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="tabular text-[13px] font-semibold text-info">{pct(m.winrate, 0)}</span>
              </span>
            </div>
          </div>

          <div className="chart-fx h-44">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={curve} margin={{ top: 8, right: 20, bottom: 0, left: 0 }}>
                <defs>
                  <linearGradient id="rv-g" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={color} stopOpacity={0.18} />
                    <stop offset="100%" stopColor={color} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="n" {...axisProps} {...dateScale(curve.map((p) => p.day))} minTickGap={28} />
                <YAxis {...axisProps} {...moneyScale(curve.map((p) => p.total), data.currency, 3)} />
                <ReferenceLine y={0} {...zeroLine} />
                <Tooltip
                  cursor={false}
                  content={({ active, payload }) =>
                    active && payload?.length ? (
                      <ChartTooltipBox rows={[{ label: "Cumul", value: money(Number(payload[0].value), data.currency, { sign: true }) }]} />
                    ) : null
                  }
                />
                <Area type="monotone" dataKey="total" stroke={color} strokeWidth={2.25} fill="url(#rv-g)" dot={false} isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="space-y-2">
            <TradeLine label="Meilleur trade" t={m.best} />
            {m.worst && m.worst.id !== m.best?.id && <TradeLine label="Pire trade" t={m.worst} />}
          </div>

          <dl className="grid grid-cols-3 gap-2 text-center">
            {[
              { l: "Profit factor", v: num(m.profitFactor), c: pfClass(m.profitFactor) },
              { l: "R moyen", v: num(m.avgR), c: pnlClass(m.avgR) },
              { l: "Drawdown", v: money(-m.maxDrawdown, data.currency, { compact: true }), c: m.maxDrawdown ? "text-loss" : "" },
            ].map((s) => (
              <div key={s.l} className="rounded-lg bg-muted/60 py-2">
                <dt className="text-[10px] text-muted-foreground">{s.l}</dt>
                <dd className={cn("tabular text-[13px] font-semibold", s.c)}>{s.v}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </Panel>
  );
}
