"use client";

import { parseISO, subDays, subMonths } from "date-fns";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChartTooltipBox, axisProps } from "@/components/charts/chart-tooltip";
import { EmptyState } from "@/components/ui/empty-state";
import { Panel } from "@/components/ui/panel";
import { Segmented } from "@/components/ui/segmented";
import { useTrackRecord } from "@/lib/data/store";
import { fdate, money } from "@/lib/format";
import { TRADER_VAR, usePrefersReducedMotion } from "@/lib/hooks";
import { equitySeries, filterTrader } from "@/lib/stats";
import type { TraderFilter, TraderId } from "@/lib/types";
import { cn } from "@/lib/utils";

type Win = "1w" | "1m" | "3m" | "all";

export function EquityCurve({ scope, className }: { scope: TraderFilter; className?: string }) {
  const { data } = useTrackRecord();
  const [win, setWin] = useState<Win>("3m");
  const reduced = usePrefersReducedMotion();
  const router = useRouter();

  const series = useMemo(() => {
    const now = new Date();
    const from = win === "1w" ? subDays(now, 7) : win === "1m" ? subMonths(now, 1) : win === "3m" ? subMonths(now, 3) : null;
    const scoped = filterTrader(data.trades, scope).filter((t) => !from || parseISO(t.date) >= from);
    return equitySeries(scoped);
  }, [data.trades, scope, win]);

  // Binôme : une seule courbe cumulée (pas de comparaison entre membres)
  type Key = TraderId | "total";
  const visible: Key[] = scope === "all" ? ["total"] : [scope];
  const names = { ...Object.fromEntries(data.traders.map((t) => [t.id, t.name])), total: "Binôme" } as Record<Key, string>;
  const COLOR: Record<Key, string> = { ...TRADER_VAR, total: "hsl(var(--primary))" };
  const last = series.at(-1);

  return (
    <Panel
      className={className}
      title="Equity curve"
      subtitle={
        <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {visible.map((id) => (
            <span key={id} className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full" style={{ background: COLOR[id] }} />
              {names[id]}
              <span className={cn("tabular font-semibold", (last?.[id] ?? 0) >= 0 ? "text-gain" : "text-loss")}>
                {money(last?.[id] ?? 0, data.currency, { sign: true })}
              </span>
            </span>
          ))}
        </span>
      }
      actions={
        <Segmented
          size="sm"
          aria-label="Fenêtre"
          value={win}
          onChange={setWin}
          options={[
            { value: "1w", label: "1S" },
            { value: "1m", label: "1M" },
            { value: "3m", label: "3M" },
            { value: "all", label: "Tout" },
          ]}
        />
      }
      menu={[{ label: "Voir le trade log", onSelect: () => router.push("/trades") }]}
    >
      {series.length < 2 ? (
        <EmptyState compact title="Pas assez de données" description="La courbe apparaît dès 2 jours de trading." />
      ) : (
        <div className="h-[280px]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={series} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
              <defs>
                {visible.map((id) => (
                  <linearGradient key={id} id={`eq-${id}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={COLOR[id]} stopOpacity={0.22} />
                    <stop offset="100%" stopColor={COLOR[id]} stopOpacity={0} />
                  </linearGradient>
                ))}
              </defs>
              <CartesianGrid vertical={false} stroke="hsl(var(--border))" strokeDasharray="3 6" />
              <XAxis
                dataKey="day"
                {...axisProps}
                minTickGap={40}
                tickFormatter={(d: string) => fdate(d, "d MMM")}
              />
              <YAxis
                {...axisProps}
                width={56}
                tickFormatter={(v: number) => money(v, data.currency, { compact: true })}
              />
              <ReferenceLine y={0} stroke="hsl(var(--muted-foreground))" strokeOpacity={0.3} />
              <Tooltip
                cursor={{ stroke: "hsl(var(--muted-foreground))", strokeOpacity: 0.3, strokeDasharray: "3 3" }}
                content={({ active, payload, label }) =>
                  active && payload?.length ? (
                    <ChartTooltipBox
                      title={fdate(String(label), "EEEE d MMMM")}
                      rows={visible.map((id) => {
                        const v = Number(payload[0].payload[id]);
                        return {
                          label: names[id],
                          color: COLOR[id],
                          value: money(v, data.currency, { sign: true }),
                          valueClass: v >= 0 ? "text-gain" : "text-loss",
                        };
                      })}
                    />
                  ) : null
                }
              />
              {visible.map((id) => (
                <Area
                  key={id}
                  type="monotone"
                  dataKey={id}
                  stroke={COLOR[id]}
                  strokeWidth={2}
                  fill={`url(#eq-${id})`}
                  dot={false}
                  activeDot={{ r: 4, strokeWidth: 2, stroke: "hsl(var(--card))" }}
                  isAnimationActive={!reduced}
                  animationDuration={600}
                />
              ))}
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </Panel>
  );
}
