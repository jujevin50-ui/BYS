"use client";

import { useMemo } from "react";
import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, ReferenceLine } from "recharts";
import { ChartTooltipBox, axisProps } from "@/components/charts/chart-tooltip";
import { EmptyState } from "@/components/ui/empty-state";
import { Panel } from "@/components/ui/panel";
import { useTrackRecord } from "@/lib/data/store";
import { fdate, money, pct } from "@/lib/format";
import { GAIN, LOSS, usePrefersReducedMotion } from "@/lib/hooks";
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
  return (
    <ResponsiveContainer width="100%" height={vertical ? Math.max(H, data.length * 28) : H}>
      <BarChart data={data} layout={layout} margin={{ top: 4, right: 4, left: vertical ? 4 : 0, bottom: 0 }}>
        <defs>
          <linearGradient id="bar-gain" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={GAIN} stopOpacity={0.95} /><stop offset="100%" stopColor={GAIN} stopOpacity={0.45} /></linearGradient>
          <linearGradient id="bar-loss" x1="0" y1="1" x2="0" y2="0"><stop offset="0%" stopColor={LOSS} stopOpacity={0.95} /><stop offset="100%" stopColor={LOSS} stopOpacity={0.45} /></linearGradient>
        </defs>
        {vertical ? (
          <>
            <XAxis type="number" hide />
            <YAxis type="category" dataKey={xKey} {...axisProps} width={64} tickFormatter={xFormat} />
          </>
        ) : (
          <>
            <XAxis dataKey={xKey} {...axisProps} tickFormatter={xFormat} minTickGap={16} />
            <YAxis {...axisProps} width={56} tickFormatter={(v: number) => money(v, tr.currency, { compact: true })} />
          </>
        )}
        <ReferenceLine {...(vertical ? { x: 0 } : { y: 0 })} stroke="hsl(var(--border))" />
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
        <Bar dataKey="pnl" radius={vertical ? [0, 6, 6, 0] : [6, 6, 6, 6]} maxBarSize={vertical ? 14 : 22} isAnimationActive={!reduced} animationDuration={1100} animationEasing="ease-out">
          {data.map((d, i) => (
            <Cell key={i} fill={d.pnl >= 0 ? "url(#bar-gain)" : "url(#bar-loss)"} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

function Empty() {
  return <EmptyState compact title="Aucune donnée" description="Rien sur cette période." />;
}

export function DailyPnlCard({ trades }: { trades: Trade[] }) {
  const data = useMemo(
    () => [...byDay(trades).values()].sort((a, b) => a.day.localeCompare(b.day)).slice(-30),
    [trades],
  );
  return (
    <Panel title="P&L journalier" subtitle="30 derniers jours tradés">
      {data.length ? (
        <PnlBars data={data as never} xKey="day" xFormat={(d) => fdate(d, "d/MM")} titleFormat={(d) => fdate(d, "EEEE d MMMM")} />
      ) : (
        <Empty />
      )}
    </Panel>
  );
}

export function PairPnlCard({ trades }: { trades: Trade[] }) {
  const data = useMemo(() => pnlBy(trades, (t) => t.pair).slice(0, 8), [trades]);
  return (
    <Panel title="P&L par paire" subtitle="Top 8">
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

export function WinLossDonut({ trades }: { trades: Trade[] }) {
  const m = useMemo(() => computeMetrics(trades), [trades]);
  const fmt = useMoney();
  const reduced = usePrefersReducedMotion();
  const data = [
    { name: "Gagnants", value: m.wins, color: GAIN },
    { name: "Perdants", value: m.losses, color: LOSS },
    { name: "Break-even", value: m.breakeven, color: "hsl(var(--muted-foreground) / 0.35)" },
  ].filter((d) => d.value > 0);

  return (
    <Panel title="Gains / pertes" subtitle={`${m.count} trades`}>
      {m.count ? (
        <div className="flex items-center gap-4">
          <div className="relative size-[150px] shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  dataKey="value"
                  innerRadius={52}
                  outerRadius={70}
                  paddingAngle={2}
                  cornerRadius={4}
                  stroke="none"
                  startAngle={90}
                  endAngle={-270}
                  isAnimationActive={!reduced}
                >
                  {data.map((d) => (
                    <Cell key={d.name} fill={d.color} />
                  ))}
                </Pie>
                <Tooltip
                  content={({ active, payload }) =>
                    active && payload?.length ? (
                      <ChartTooltipBox rows={[{ label: payload[0].name, value: payload[0].value as number, color: (payload[0].payload as { color: string }).color }]} />
                    ) : null
                  }
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="tabular text-lg font-semibold">{pct(m.winrate, 0)}</span>
              <span className="text-[10px] text-muted-foreground">winrate</span>
            </div>
          </div>
          <dl className="flex-1 space-y-2 text-xs">
            {[
              { l: "Gagnants", v: m.wins, c: "bg-gain" },
              { l: "Perdants", v: m.losses, c: "bg-loss" },
              { l: "Break-even", v: m.breakeven, c: "bg-muted-foreground/35" },
            ].map((r) => (
              <div key={r.l} className="flex items-center justify-between">
                <dt className="flex items-center gap-1.5 text-muted-foreground">
                  <span className={`size-2 rounded-full ${r.c}`} />
                  {r.l}
                </dt>
                <dd className="tabular font-semibold">{r.v}</dd>
              </div>
            ))}
            <div className="border-t pt-2">
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">Gain moyen</dt>
                <dd className="tabular font-semibold text-gain">{fmt(m.avgWin, false)}</dd>
              </div>
              <div className="mt-1 flex items-center justify-between">
                <dt className="text-muted-foreground">Perte moyenne</dt>
                <dd className="tabular font-semibold text-loss">{fmt(-m.avgLoss, false)}</dd>
              </div>
            </div>
          </dl>
        </div>
      ) : (
        <Empty />
      )}
    </Panel>
  );
}
