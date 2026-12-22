"use client";

import { useMemo } from "react";
import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis, ReferenceLine } from "recharts";
import { ChartTooltipBox, RoundedBar, axisProps, zeroLine } from "@/components/charts/chart-tooltip";
import { EmptyState } from "@/components/ui/empty-state";
import { Panel } from "@/components/ui/panel";
import { useTrackRecord } from "@/lib/data/store";
import { fdate, money, pct } from "@/lib/format";
import { GAIN, LOSS, usePrefersReducedMotion } from "@/lib/hooks";
import { moneyScale } from "@/lib/scale";
import { byDay, computeMetrics, pnlBy, pnlBySession, pnlByWeekday } from "@/lib/stats";
import { SESSION_LABELS, type Trade, type TradingSession } from "@/lib/types";

const H = 180;

function useMoney() {
  const { data } = useTrackRecord();
  return (v: number, sign = true) => money(v, data.currency, { sign });
}

export function PnlBars({
  data,
  xKey,
  xFormat,
  titleFormat,
  layout = "horizontal",
}: {
  data: { pnl: number; count: number; [k: string]: string | number }[];
  xKey: string;
  xFormat?: (v: string) => string;
  titleFormat?: (v: string) => string;
  layout?: "horizontal" | "vertical";
}) {
  const fmt = useMoney();
  const { data: tr } = useTrackRecord();
  const reduced = usePrefersReducedMotion();
  const vertical = layout === "vertical";
  const { width: axisWidth, ...scale } = moneyScale([0, ...data.map((d) => d.pnl)], tr.currency);
  return (
    <ResponsiveContainer width="100%" height={vertical ? Math.max(H, data.length * 28 + 28) : 200}>
      <BarChart data={data} layout={layout} margin={{ top: 8, right: vertical ? 44 : 8, left: vertical ? 4 : 0, bottom: 0 }}>
        {vertical ? (
          <>
            <CartesianGrid horizontal={false} />
            <XAxis type="number" {...axisProps} {...scale} interval="preserveStartEnd" />
            <YAxis type="category" dataKey={xKey} {...axisProps} interval={0} width={64} tickFormatter={xFormat} tick={{ fontSize: 12, fill: "hsl(var(--foreground))", fontWeight: 500 }} />
          </>
        ) : (
          <>
            <CartesianGrid vertical={false} />
            <XAxis dataKey={xKey} {...axisProps} tickFormatter={xFormat} minTickGap={16} />
            <YAxis {...axisProps} {...scale} width={axisWidth} />
          </>
        )}
        <ReferenceLine {...(vertical ? { x: 0 } : { y: 0 })} {...zeroLine} />
        <Tooltip
          cursor={{ fill: "hsl(var(--foreground) / 0.04)" }}
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null;
            const p = payload[0].payload as { pnl: number; count: number; [k: string]: string | number };
            const key = String(p[xKey]);
            return (
              <ChartTooltipBox
                title={titleFormat ? titleFormat(key) : xFormat ? xFormat(key) : key}
                rows={[
                  { label: "P&L", value: fmt(p.pnl), valueClass: p.pnl >= 0 ? "text-gain" : "text-loss" },
                  { label: "Trades", value: p.count },
                ]}
              />
            );
          }}
        />
        <Bar
          dataKey="pnl"
          maxBarSize={vertical ? 14 : 24}
          shape={<RoundedBar layout={layout} />}
          isAnimationActive={!reduced}
          animationDuration={900}
          animationEasing="ease-out"
        >
          {data.map((d, i) => (
            <Cell key={i} fill={d.pnl >= 0 ? GAIN : LOSS} />
          ))}
          {vertical && (
            <LabelList
              dataKey="pnl"
              position="right"
              offset={6}
              content={(p) => {
                const { x = 0, y = 0, width = 0, height = 0, value } = p as { x?: number; y?: number; width?: number; height?: number; value?: number };
                const v = Number(value);
                const tx = v >= 0 ? Number(x) + Number(width) + 6 : Number(x) + Number(width) - 6;
                return (
                  <text x={tx} y={Number(y) + Number(height) / 2} dy={3.5} textAnchor={v >= 0 ? "start" : "end"} className="tabular" fontSize={10.5} fill="hsl(var(--muted-foreground))">
                    {money(Math.round(v), tr.currency, { compact: true, sign: true })}
                  </text>
                );
              }}
            />
          )}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

function Empty() {
  return <EmptyState compact title="Aucune donnée" description="Rien sur cette période." />;
}

export function DailyPnlCard({ trades, className }: { trades: Trade[]; className?: string }) {
  const data = useMemo(
    () => [...byDay(trades).values()].sort((a, b) => a.day.localeCompare(b.day)).slice(-30),
    [trades],
  );
  return (
    <Panel title="P&L journalier" subtitle="30 derniers jours tradés" className={className}>
      {data.length ? (
        <PnlBars data={data as never} xKey="day" xFormat={(d) => fdate(d, "d/MM")} titleFormat={(d) => fdate(d, "EEEE d MMMM")} />
      ) : (
        <Empty />
      )}
    </Panel>
  );
}

export function PairPnlCard({ trades, className }: { trades: Trade[]; className?: string }) {
  const data = useMemo(() => pnlBy(trades, (t) => t.pair).slice(0, 8), [trades]);
  return (
    <Panel title="P&L par paire" subtitle="8 meilleures paires" className={className}>
      {data.length ? <PnlBars data={data} xKey="key" layout="vertical" /> : <Empty />}
    </Panel>
  );
}

export function SessionPnlCard({ trades }: { trades: Trade[] }) {
  const data = useMemo(
    () => pnlBySession(trades).map((d) => ({ ...d, key: SESSION_LABELS[d.key as TradingSession] })),
    [trades],
  );
  return (
    <Panel title="P&L par session">
      {data.length ? <PnlBars data={data} xKey="key" layout="vertical" /> : <Empty />}
    </Panel>
  );
}

export function WeekdayPnlCard({ trades }: { trades: Trade[] }) {
  const data = useMemo(() => pnlByWeekday(trades), [trades]);
  return (
    <Panel title="P&L par jour de la semaine">
      {trades.length ? <PnlBars data={data} xKey="key" /> : <Empty />}
    </Panel>
  );
}

/** Répartition gagnants / perdants : barre segmentée 100 %, winrate en chiffre héros et ratio gain/perte. */
export function WinLossDonut({ trades }: { trades: Trade[] }) {
  const m = useMemo(() => computeMetrics(trades), [trades]);
  const fmt = useMoney();
  const segs = [
    { l: "Gagnants", v: m.wins, c: GAIN, dot: "bg-[hsl(var(--chart-gain))]" },
    { l: "Break-even", v: m.breakeven, c: "hsl(var(--muted-foreground) / 0.35)", dot: "bg-muted-foreground/35" },
    { l: "Perdants", v: m.losses, c: LOSS, dot: "bg-[hsl(var(--chart-loss))]" },
  ];
  const payoff = m.avgLoss ? m.avgWin / m.avgLoss : 0;
  const maxAvg = Math.max(m.avgWin, m.avgLoss, 1);

  return (
    <Panel title="Gagnants / perdants" subtitle={`${m.count} trades`}>
      {m.count ? (
        <div className="space-y-4">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="tabular text-[32px] font-semibold leading-none text-info tracking-[-0.02em]">{pct(m.winrate, 0)}</p>
              <p className="mt-1 text-[11px] text-muted-foreground">winrate</p>
            </div>
            <div className="text-right">
              <p className="tabular text-lg font-semibold leading-none">{payoff ? `${payoff.toFixed(2).replace(".", ",")}×` : "—"}</p>
              <p className="mt-1 text-[11px] text-muted-foreground">gain moyen ÷ perte moyenne</p>
            </div>
          </div>
          <div className="flex h-2.5 gap-[2px] overflow-hidden rounded-full" role="img" aria-label={`${m.wins} gagnants, ${m.breakeven} break-even, ${m.losses} perdants`}>
            {segs.filter((d) => d.v > 0).map((d) => (
              <div key={d.l} className="h-full first:rounded-l-full last:rounded-r-full" style={{ flexGrow: d.v, background: d.c }} title={`${d.l} : ${d.v}`} />
            ))}
          </div>
          <dl className="grid grid-cols-3 gap-2 text-xs">
            {segs.map((r) => (
              <div key={r.l}>
                <dt className="flex items-center gap-1.5 text-muted-foreground">
                  <span className={`size-2 rounded-full ${r.dot}`} />
                  {r.l}
                </dt>
                <dd className="tabular mt-0.5 text-sm font-semibold">{r.v}</dd>
              </div>
            ))}
          </dl>
          <div className="space-y-2 border-t pt-3 text-xs">
            {[
              { l: "Gain moyen", v: m.avgWin, txt: fmt(m.avgWin, false), c: GAIN, cls: "text-gain" },
              { l: "Perte moyenne", v: m.avgLoss, txt: fmt(-m.avgLoss, false), c: LOSS, cls: "text-loss" },
            ].map((r) => (
              <div key={r.l} className="grid grid-cols-[92px_1fr_auto] items-center gap-3">
                <span className="text-muted-foreground">{r.l}</span>
                <span className="h-1.5 overflow-hidden rounded-full bg-muted">
                  <span className="block h-full rounded-full" style={{ width: `${(r.v / maxAvg) * 100}%`, background: r.c }} />
                </span>
                <span className={`tabular font-semibold ${r.cls}`}>{r.txt}</span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <Empty />
      )}
    </Panel>
  );
}
