"use client";

import { getHours, parseISO } from "date-fns";
import { useMemo } from "react";
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { PageHeader } from "@/components/app/page-header";
import { TraderAvatar } from "@/components/app/trader-avatar";
import { ChartTooltipBox, axisProps } from "@/components/charts/chart-tooltip";
import { BreakdownTable } from "@/components/stats/breakdown-table";
import { SetupBreakdown } from "@/components/stats/setup-breakdown";
import { EmptyState } from "@/components/ui/empty-state";
import { Panel } from "@/components/ui/panel";
import { useTrackRecord } from "@/lib/data/store";
import { money, num, pct, pnlClass } from "@/lib/format";
import { GAIN, LOSS, useFilteredTrades, usePrefersReducedMotion } from "@/lib/hooks";
import { computeMetrics, pnlBy, rDistribution, type Metrics } from "@/lib/stats";
import { PERIOD_LABELS } from "@/lib/types";
import { cn } from "@/lib/utils";

type Row = { label: string; get: (m: Metrics) => React.ReactNode; tone?: (m: Metrics) => string };

export default function StatsPage() {
  const { data, period, trader } = useTrackRecord();
  const { trades } = useFilteredTrades("all");
  const { trades: scoped } = useFilteredTrades();
  const reduced = usePrefersReducedMotion();
  const c = data.currency;

  // Espace d'un trader : une seule colonne, la sienne
  const cols = useMemo(
    () =>
      trader === "all"
        ? [
            { id: "a", m: computeMetrics(trades.filter((t) => t.traderId === "a")) },
            { id: "b", m: computeMetrics(trades.filter((t) => t.traderId === "b")) },
            { id: "all", m: computeMetrics(trades) },
          ]
        : [{ id: trader, m: computeMetrics(trades.filter((t) => t.traderId === trader)) }],
    [trades, trader],
  );
  const headTraders = trader === "all" ? data.traders : data.traders.filter((t) => t.id === trader);

  const rows: Row[] = [
    { label: "P&L net", get: (m) => money(m.netPnl, c, { sign: true }), tone: (m) => pnlClass(m.netPnl) },
    { label: "Trades", get: (m) => m.count },
    { label: "Winrate", get: (m) => pct(m.winrate) },
    { label: "Profit factor", get: (m) => num(m.profitFactor) },
    { label: "Espérance / trade", get: (m) => money(m.expectancy, c, { sign: true }), tone: (m) => pnlClass(m.expectancy) },
    { label: "R moyen", get: (m) => `${num(m.avgR)}R`, tone: (m) => pnlClass(m.avgR) },
    { label: "R total", get: (m) => `${num(m.totalR, 1)}R`, tone: (m) => pnlClass(m.totalR) },
    { label: "Gain moyen", get: (m) => money(m.avgWin, c), tone: () => "text-gain" },
    { label: "Perte moyenne", get: (m) => money(-m.avgLoss, c), tone: () => "text-loss" },
    { label: "Meilleur trade", get: (m) => (m.best ? money(m.best.pnl, c, { sign: true }) : "—"), tone: () => "text-gain" },
    { label: "Pire trade", get: (m) => (m.worst ? money(m.worst.pnl, c, { sign: true }) : "—"), tone: () => "text-loss" },
    { label: "Drawdown max", get: (m) => money(-m.maxDrawdown, c), tone: (m) => (m.maxDrawdown ? "text-loss" : "") },
    { label: "Série gagnante max", get: (m) => m.maxWinStreak },
    { label: "Série perdante max", get: (m) => m.maxLossStreak },
  ];

  const dist = useMemo(() => rDistribution(scoped), [scoped]);
  const pairs = useMemo(() => pnlBy(scoped, (t) => t.pair), [scoped]);
  const hours = useMemo(() => {
    const arr = Array.from({ length: 24 }, (_, h) => ({ key: `${h}h`, pnl: 0, count: 0 }));
    for (const t of scoped) {
      const h = getHours(parseISO(t.date));
      arr[h].pnl += t.pnl;
      arr[h].count++;
    }
    return arr.filter((h) => h.count > 0);
  }, [scoped]);
  const ratings = useMemo(
    () =>
      [1, 2, 3, 4, 5].map((r) => {
        const list = scoped.filter((t) => t.rating === r);
        const m = computeMetrics(list);
        return { key: "★".repeat(r), count: m.count, winrate: m.winrate, avgR: m.avgR, pnl: m.netPnl };
      }).filter((r) => r.count > 0),
    [scoped],
  );

  if (!scoped.length && !data.trades.length) {
    return (
      <>
        <PageHeader title="Stats" />
        <EmptyState title="Pas encore de statistiques" description="Ajoute ton premier trade pour voir apparaître les stats détaillées." />
      </>
    );
  }

  return (
    <>
      <PageHeader title="Stats" subtitle={PERIOD_LABELS[period]} />
      <div className="space-y-4">
        <Panel
          title={trader === "all" ? "Comparatif détaillé" : "Indicateurs détaillés"}
          subtitle={trader === "all" ? "Les deux traders et le cumul, sur la période" : "Sur la période sélectionnée"} contentClassName="px-0 pb-1">
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-b">
                  <th className="h-10 pl-4 text-left text-[11px] font-medium text-muted-foreground">Indicateur</th>
                  {headTraders.map((t) => (
                    <th key={t.id} className="px-3 text-right last:pr-4">
                      <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold">
                        <TraderAvatar trader={t} size={18} /> {t.name}
                      </span>
                    </th>
                  ))}
                  {trader === "all" && <th className="px-3 pr-4 text-right text-[12px] font-semibold">Binôme</th>}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.label} className="border-b border-border/60 last:border-0 hover:bg-accent/30">
                    <td className="py-2 pl-4 text-muted-foreground">{r.label}</td>
                    {cols.map((col) => (
                      <td key={col.id} className={cn("px-3 text-right tabular font-medium last:pr-4", r.tone?.(col.m))}>
                        {r.get(col.m)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <div className="grid gap-4 lg:grid-cols-2">
          <Panel title="Distribution des R" subtitle="Nombre de trades par tranche de résultat">
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={dist} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                <XAxis dataKey="key" {...axisProps} />
                <YAxis {...axisProps} allowDecimals={false} />
                <Tooltip
                  cursor={{ fill: "hsl(var(--muted))", opacity: 0.6 }}
                  content={({ active, payload }) =>
                    active && payload?.length ? (
                      <ChartTooltipBox title={String(payload[0].payload.key)} rows={[{ label: "Trades", value: payload[0].value as number }]} />
                    ) : null
                  }
                />
                <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={!reduced}>
                  {dist.map((d) => (
                    <Cell key={d.key} fill={d.key === "0R" ? "hsl(var(--muted-foreground) / 0.4)" : d.positive ? GAIN : LOSS} fillOpacity={0.85} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </Panel>
          <Panel title="P&L par heure d'ouverture">
            {hours.length ? (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={hours} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                  <XAxis dataKey="key" {...axisProps} />
                  <YAxis {...axisProps} width={56} tickFormatter={(v: number) => money(v, c, { compact: true })} />
                  <Tooltip
                    cursor={{ fill: "hsl(var(--muted))", opacity: 0.6 }}
                    content={({ active, payload }) =>
                      active && payload?.length ? (
                        <ChartTooltipBox
                          title={String(payload[0].payload.key)}
                          rows={[
                            { label: "P&L", value: money(Number(payload[0].value), c, { sign: true }), valueClass: Number(payload[0].value) >= 0 ? "text-gain" : "text-loss" },
                            { label: "Trades", value: payload[0].payload.count },
                          ]}
                        />
                      ) : null
                    }
                  />
                  <Bar dataKey="pnl" radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={!reduced}>
                    {hours.map((d) => (
                      <Cell key={d.key} fill={d.pnl >= 0 ? GAIN : LOSS} fillOpacity={0.85} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <EmptyState compact title="Aucune donnée" />
            )}
          </Panel>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <SetupBreakdown />
          <Panel title="Performance par paire" contentClassName="px-0 pb-1">
            {pairs.length ? <BreakdownTable rows={pairs} keyLabel="Paire" /> : <EmptyState compact title="Aucune donnée" />}
          </Panel>
        </div>

        <Panel title="Qualité d'exécution" subtitle="Résultats selon la note d'exécution attribuée" contentClassName="px-0 pb-1">
          {ratings.length ? (
            <BreakdownTable rows={ratings} keyLabel="Note" />
          ) : (
            <EmptyState compact title="Aucune note d'exécution" description="Note tes trades de 1 à 5 étoiles dans le panneau de détail." />
          )}
        </Panel>
      </div>
    </>
  );
}
