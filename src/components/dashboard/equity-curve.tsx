"use client";

import { parseISO, subDays, subMonths } from "date-fns";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { Area, AreaChart, CartesianGrid, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChartTooltipBox, activeDotFx, axisProps, cursorLine, zeroLine } from "@/components/charts/chart-tooltip";
import { EmptyState } from "@/components/ui/empty-state";
import { Panel } from "@/components/ui/panel";
import { Segmented } from "@/components/ui/segmented";
import { useTrackRecord } from "@/lib/data/store";
import { fdate, money } from "@/lib/format";
import { TRADER_VAR } from "@/lib/hooks";
import { equityByTrade, filterTrader } from "@/lib/stats";
import type { TraderFilter, TraderId } from "@/lib/types";
import { isOneOf, usePersistentState } from "@/lib/use-persistent-state";
import { cn } from "@/lib/utils";

type Win = "1w" | "1m" | "3m" | "all";

export function EquityCurve({ scope, className }: { scope: TraderFilter; className?: string }) {
  const { data } = useTrackRecord();
  const [win, setWin] = usePersistentState<Win>("tr-equity-window", "3m", isOneOf("1w", "1m", "3m", "all"));
  const router = useRouter();

  const series = useMemo(() => {
    const now = new Date();
    const from = win === "1w" ? subDays(now, 7) : win === "1m" ? subMonths(now, 1) : win === "3m" ? subMonths(now, 3) : null;
    const scoped = filterTrader(data.trades, scope).filter((t) => !from || parseISO(t.date) >= from);
    // Une valeur par trade (pas par date). Drawdown « underwater » : écart au plus haut atteint (≤ 0)
    const key = scope === "all" ? "total" : scope;
    let peak = 0;
    return equityByTrade(scoped).map((p) => {
      const v = p[key];
      peak = Math.max(peak, v);
      return { ...p, dd: Math.round((v - peak) * 100) / 100 };
    });
  }, [data.trades, scope, win]);

  // Binôme : une seule courbe cumulée (pas de comparaison entre membres)
  type Key = TraderId | "total";
  const visible: Key[] = scope === "all" ? ["total"] : [scope];
  const names = { ...Object.fromEntries(data.traders.map((t) => [t.id, t.name])), total: "Binôme" } as Record<Key, string>;
  const COLOR: Record<Key, string> = { ...TRADER_VAR, total: "hsl(var(--chart-total))" };
  const last = series.at(-1);
  const yTicks = useMemo(() => {
    const vals = series.flatMap((p) => visible.map((id) => p[id]));
    if (!vals.length) return { ticks: [0], lo: 0, hi: 1 };
    const lo = Math.min(0, ...vals),
      hi = Math.max(0, ...vals);
    const raw = (hi - lo || 1) / 4;
    const mag = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((k) => k >= raw)!;
    const out: number[] = [];
    for (let v = Math.floor(lo / step) * step; v <= Math.ceil(hi / step) * step + 1e-9; v += step) out.push(Math.round(v));
    // Pas de graduation vide sous la courbe : le bas suit le vrai minimum
    return { ticks: out.filter((v) => v >= lo - 1e-9), lo, hi: out.at(-1)! };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [series, scope]);
  const maxDd = series.reduce((m, p) => Math.min(m, p.dd), 0);
  const DD = "hsl(var(--chart-loss))";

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
          {maxDd < 0 && (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-3 rounded-[2px] bg-loss/30" />
              Drawdown max
              <span className="tabular font-semibold text-loss">{money(maxDd, data.currency)}</span>
            </span>
          )}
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
        <EmptyState compact title="Pas assez de données" description="La courbe apparaît dès le premier trade." />
      ) : (
        <div className="flex h-full flex-col gap-1">
          <div className="chart-fx h-[260px] min-h-[260px] flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series} syncId="equity" margin={{ top: 12, right: 8, left: 0, bottom: 0 }}>
                <defs>
                  {visible.map((id) => (
                    <linearGradient key={id} id={`eq-${id}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={COLOR[id]} stopOpacity={0.22} />
                      <stop offset="100%" stopColor={COLOR[id]} stopOpacity={0} />
                    </linearGradient>
                  ))}
                </defs>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="n" hide />
                <YAxis
                  {...axisProps}
                  width={56}
                  ticks={yTicks.ticks}
                  domain={[yTicks.lo, yTicks.hi]}
                  allowDataOverflow
                  tickFormatter={(v: number) => money(v, data.currency, { compact: true })}
                />
                <ReferenceLine y={0} {...zeroLine} />
                <Tooltip
                  cursor={cursorLine}
                  content={({ active, payload, label }) =>
                    active && payload?.length ? (
                      <ChartTooltipBox
                        title={
                          Number(label) === 0
                            ? "Départ"
                            : `Trade #${label} · ${payload[0].payload.pair} · ${fdate(String(payload[0].payload.day), "d MMM")}`
                        }
                        rows={[
                          ...(Number(label) === 0
                            ? []
                            : [
                                {
                                  label: "Ce trade",
                                  value: money(Number(payload[0].payload.pnl), data.currency, { sign: true }),
                                  valueClass: payload[0].payload.pnl >= 0 ? "text-gain" : "text-loss",
                                },
                              ]),
                          ...visible.map((id) => {
                            const v = Number(payload[0].payload[id]);
                            return {
                              label: names[id],
                              color: COLOR[id],
                              value: money(v, data.currency, { sign: true }),
                              valueClass: v >= 0 ? "text-gain" : "text-loss",
                            };
                          }),
                          {
                            label: "Drawdown",
                            color: DD,
                            value: money(Number(payload[0].payload.dd), data.currency),
                            valueClass: payload[0].payload.dd < 0 ? "text-loss" : "text-muted-foreground",
                          },
                        ]}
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
                    strokeLinejoin="round"
                    fill={`url(#eq-${id})`}
                    dot={false}
                    activeDot={activeDotFx(COLOR[id])}
                    isAnimationActive={false}
                  />
                ))}
                {last &&
                  visible.map((id) => (
                    <ReferenceDot key={id} x={last.n} y={last[id]} r={4} fill={COLOR[id]} stroke="hsl(var(--card))" strokeWidth={2} />
                  ))}
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="flex shrink-0 items-center gap-2 pl-[60px] pt-1">
            <span className="eyebrow !text-[10px]">Drawdown</span>
            <span className="h-px flex-1 bg-border" />
          </div>
          <div className="h-[84px] shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series} syncId="equity" margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="eq-dd" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={DD} stopOpacity={0.04} />
                    <stop offset="100%" stopColor={DD} stopOpacity={0.3} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="n" {...axisProps} minTickGap={28} tickFormatter={(n: number) => (n === 0 ? "" : `#${n}`)} />
                <YAxis
                  {...axisProps}
                  width={56}
                  ticks={maxDd < 0 ? [maxDd, 0] : [0]}
                  domain={[(m: number) => Math.min(m, -1), 0]}
                  tickFormatter={(v: number) => (v === 0 ? "0" : money(Math.round(v), data.currency, { compact: true }))}
                />
                <ReferenceLine y={0} {...zeroLine} />
                <Tooltip cursor={cursorLine} content={() => null} />
                <Area
                  type="stepAfter"
                  dataKey="dd"
                  stroke={DD}
                  strokeWidth={1.25}
                  fill="url(#eq-dd)"
                  baseValue={0}
                  dot={false}
                  activeDot={activeDotFx(DD)}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </Panel>
  );
}
