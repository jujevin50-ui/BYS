"use client";

import { useMemo } from "react";
import { Area, AreaChart, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChartTooltipBox, activeDotFx, cursorLine, zeroLine } from "@/components/charts/chart-tooltip";
import { useTrackRecord } from "@/lib/data/store";
import { fdate, money } from "@/lib/format";
import { TRADER_VAR } from "@/lib/hooks";
import { equityByTrade } from "@/lib/stats";
import type { Trade, TraderFilter } from "@/lib/types";

/**
 * Courbe d'equity épurée : une seule ligne, sans grille ni drawdown.
 * Suit la période choisie dans la barre du haut (les trades reçus sont déjà filtrés).
 */
export function EquityCurve({ trades, scope }: { trades: Trade[]; scope: TraderFilter }) {
  const { data } = useTrackRecord();
  const key = scope === "all" ? "total" : scope;
  const color = scope === "all" ? "hsl(var(--chart-total))" : TRADER_VAR[scope];
  const series = useMemo(() => equityByTrade(trades), [trades]);
  const last = series.at(-1);

  // Pas d'axe visible : le résultat est déjà affiché au-dessus
  const ticks = useMemo(() => {
    const vals = series.map((p) => p[key]);
    const lo = Math.min(0, ...vals),
      hi = Math.max(0, ...vals);
    return [...new Set([Math.round(lo), 0, Math.round(hi)])].sort((a, b) => a - b);
  }, [series, key]);

  if (series.length < 2) {
    return <div className="grid h-[240px] place-items-center text-sm text-muted-foreground">La courbe apparaît dès le premier trade.</div>;
  }

  return (
    <div className="chart-fx h-[240px]">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={series} margin={{ top: 12, right: 10, left: 10, bottom: 4 }}>
          <defs>
            <linearGradient id="eq-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.14} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <XAxis dataKey="n" hide />
          <YAxis hide domain={[ticks[0], ticks.at(-1)!]} />
          <ReferenceLine y={0} {...zeroLine} />
          <Tooltip
            cursor={cursorLine}
            content={({ active, payload }) => {
              const p = payload?.[0]?.payload;
              if (!active || !p || p.n === 0) return null;
              return (
                <ChartTooltipBox
                  title={`${p.pair} · ${fdate(String(p.day), "d MMM")}`}
                  rows={[
                    { label: "Ce trade", value: money(p.pnl, data.currency, { sign: true }), valueClass: p.pnl >= 0 ? "text-gain" : "text-loss" },
                    { label: "Cumul", value: money(p[key], data.currency, { sign: true }) },
                  ]}
                />
              );
            }}
          />
          <Area
            type="monotone"
            dataKey={key}
            stroke={color}
            strokeWidth={1.75}
            strokeLinejoin="round"
            fill="url(#eq-fill)"
            dot={false}
            activeDot={activeDotFx(color)}
            isAnimationActive={false}
          />
          {last && <ReferenceDot x={last.n} y={last[key]} r={3.5} fill={color} stroke="hsl(var(--card))" strokeWidth={2} />}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
