"use client";

import { useMemo } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ChartTooltipBox,
  activeDotFx,
  axisProps,
  cursorLine,
  zeroLine,
} from "@/components/charts/chart-tooltip";
import { useTrackRecord } from "@/lib/data/store";
import { fdate, money } from "@/lib/format";
import { GAIN, LOSS } from "@/lib/hooks";
import { dateScale, moneyScale } from "@/lib/scale";
import { equityByTrade } from "@/lib/stats";
import { cn } from "@/lib/utils";
import type { Trade, TraderFilter } from "@/lib/types";

/**
 * Courbe d'equity graduée (montants à gauche, dates en bas), avec le drawdown en dessous.
 * Suit la période choisie dans la barre du haut (les trades reçus sont déjà filtrés).
 */
export function EquityCurve({
  trades,
  scope,
}: {
  trades: Trade[];
  scope: TraderFilter;
}) {
  const { data, hideAmounts } = useTrackRecord();
  const key = scope === "all" ? "total" : scope;
  const series = useMemo(() => {
    // Drawdown « underwater » : écart au plus haut atteint (≤ 0)
    let peak = 0;
    return equityByTrade(trades).map((p) => {
      peak = Math.max(peak, p[key]);
      return { ...p, dd: Math.round((p[key] - peak) * 100) / 100 };
    });
  }, [trades, key]);
  const maxDd = series.reduce((m, p) => Math.min(m, p.dd), 0);
  const last = series.at(-1);
  // Verte ou rouge selon le résultat de la période
  const color = (last?.[key] ?? 0) >= 0 ? GAIN : LOSS;

  const yAxis = useMemo(() => moneyScale([0, ...series.map((p) => p[key])], data.currency), [series, key, data.currency, hideAmounts]);
  const ddAxis = useMemo(() => moneyScale([0, Math.min(maxDd, -1)], data.currency, 2), [maxDd, data.currency, hideAmounts]);
  const xAxis = useMemo(() => dateScale(series.map((p) => String(p.day))), [series]);

  if (series.length < 2) {
    return (
      <div className="grid h-[240px] place-items-center text-sm text-muted-foreground">
        La courbe apparaît dès le premier trade.
      </div>
    );
  }

  return (
    <div>
      <div className="chart-fx h-[270px]">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={series}
            syncId="equity"
            margin={{ top: 12, right: 20, left: 0, bottom: 0 }}
          >
            <defs>
              <linearGradient id="eq-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity={0.14} />
                <stop offset="100%" stopColor={color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="n" {...axisProps} {...xAxis} minTickGap={36} />
            <YAxis {...axisProps} {...yAxis} />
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
                      {
                        label: "Ce trade",
                        value: money(p.pnl, data.currency, { sign: true }),
                        valueClass: p.pnl >= 0 ? "text-gain" : "text-loss",
                      },
                      {
                        label: "Cumul",
                        value: money(p[key], data.currency, { sign: true }),
                      },
                      {
                        label: "Drawdown",
                        value: money(p.dd, data.currency),
                        valueClass:
                          p.dd < 0 ? "text-loss" : "text-muted-foreground",
                      },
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
            {last && (
              <ReferenceDot
                x={last.n}
                y={last[key]}
                r={3.5}
                fill={color}
                stroke="hsl(var(--card))"
                strokeWidth={2}
              />
            )}
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-3 flex items-center justify-between px-2.5 text-xs text-muted-foreground">
        <span>Drawdown</span>
        <span className={cn("tabular", maxDd < 0 && "text-loss")}>{money(maxDd, data.currency)}</span>
      </div>
      <div className="h-[96px]">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={series}
            syncId="equity"
            margin={{ top: 8, right: 20, left: 0, bottom: 8 }}
          >
            <defs>
              <linearGradient id="eq-dd" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={LOSS} stopOpacity={0.04} />
                <stop offset="100%" stopColor={LOSS} stopOpacity={0.22} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="n" hide />
            <YAxis {...axisProps} {...ddAxis} />
            <ReferenceLine y={0} {...zeroLine} />
            <Tooltip cursor={cursorLine} content={() => null} />
            <Area
              type="stepAfter"
              dataKey="dd"
              stroke={LOSS}
              strokeOpacity={0.7}
              strokeWidth={1.25}
              fill="url(#eq-dd)"
              baseValue={0}
              dot={false}
              activeDot={activeDotFx(LOSS)}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
