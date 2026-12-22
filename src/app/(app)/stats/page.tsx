"use client";

import { getHours, parseISO } from "date-fns";
import { useMemo } from "react";
import { Bar, BarChart, CartesianGrid, Cell, LabelList, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { PageHeader } from "@/components/app/page-header";
import { TraderAvatar } from "@/components/app/trader-avatar";
import { ChartTooltipBox, RoundedBar, axisProps, zeroLine } from "@/components/charts/chart-tooltip";
import { BreakdownTable } from "@/components/stats/breakdown-table";
import { SetupBreakdown } from "@/components/stats/setup-breakdown";
import { EmptyState } from "@/components/ui/empty-state";
import { Card } from "@/components/ui/card";
import { Disclosure } from "@/components/ui/disclosure";
import { Delta, ProgressBar, Ring } from "@/components/ui/metric";
import { Panel } from "@/components/ui/panel";
import { useTrackRecord } from "@/lib/data/store";
import { money, num, pct, pfClass, pnlClass } from "@/lib/format";
import { GAIN, LOSS, useFilteredTrades, usePrefersReducedMotion } from "@/lib/hooks";
import { moneyScale, niceTicks } from "@/lib/scale";
import { computeMetrics, delta, pnlBy, rDistribution, type Metrics } from "@/lib/stats";
import { PERIOD_LABELS } from "@/lib/types";
import { cn } from "@/lib/utils";

type Row = { label: string; get: (m: Metrics) => React.ReactNode; tone?: (m: Metrics) => string };

export default function StatsPage() {
  const { data, period, trader } = useTrackRecord();
  const { trades: scoped, prevTrades } = useFilteredTrades();
  const prev = useMemo(() => (prevTrades?.length ? computeMetrics(prevTrades) : null), [prevTrades]);
  const reduced = usePrefersReducedMotion();
  const c = data.currency;

  // Toujours le membre actif seul
  const cols = useMemo(() => [{ id: trader, m: computeMetrics(scoped) }], [scoped, trader]);
  const headTraders = data.traders.filter((t) => t.id === trader);
  const MM = cols[0].m;

  const groups: { title: string; rows: Row[] }[] = [
    {
      title: "Performance",
      rows: [
        { label: "P&L net", get: (m) => money(m.netPnl, c, { sign: true }), tone: (m) => pnlClass(m.netPnl) },
        { label: "Trades", get: (m) => m.count },
        { label: "Winrate", get: (m) => pct(m.winrate), tone: () => "text-info" },
        { label: "Profit factor", get: (m) => num(m.profitFactor), tone: (m) => pfClass(m.profitFactor) },
        { label: "Espérance / trade", get: (m) => money(m.expectancy, c, { sign: true }), tone: (m) => pnlClass(m.expectancy) },
      ],
    },
    {
      title: "Rendement en R",
      rows: [
        { label: "R total", get: (m) => `${num(m.totalR, 1)}R`, tone: (m) => pnlClass(m.totalR) },
        { label: "R moyen", get: (m) => `${num(m.avgR)}R`, tone: (m) => pnlClass(m.avgR) },
        { label: "Ratio gain / perte", get: (m) => (m.avgLoss ? `${num(m.avgWin / m.avgLoss)}×` : "—"), tone: () => "text-info" },
        { label: "Gain moyen", get: (m) => money(m.avgWin, c), tone: () => "text-gain" },
        { label: "Perte moyenne", get: (m) => money(-m.avgLoss, c), tone: () => "text-loss" },
      ],
    },
    {
      title: "Risque & séries",
      rows: [
        { label: "Meilleur trade", get: (m) => (m.best ? money(m.best.pnl, c, { sign: true }) : "—"), tone: () => "text-gain" },
        { label: "Pire trade", get: (m) => (m.worst ? money(m.worst.pnl, c, { sign: true }) : "—"), tone: () => "text-loss" },
        { label: "Drawdown max", get: (m) => money(-m.maxDrawdown, c), tone: (m) => (m.maxDrawdown ? "text-loss" : "") },
        { label: "Série gagnante max", get: (m) => m.maxWinStreak, tone: () => "text-gain" },
        { label: "Série perdante max", get: (m) => m.maxLossStreak, tone: () => "text-loss" },
      ],
    },
  ];

  const dist = useMemo(() => rDistribution(scoped), [scoped]);
  const distTicks = niceTicks([0, ...dist.map((d) => d.count)], 4, true);
  const pairs = useMemo(() => pnlBy(scoped, (t) => t.pair), [scoped]);
  const hours = useMemo(() => {
    const arr = Array.from({ length: 24 }, (_, h) => ({ key: `${h}h`, pnl: 0, count: 0 }));
    for (const t of scoped) {
      const h = getHours(parseISO(t.date));
      arr[h].pnl += t.pnl;
      arr[h].count++;
    }
    // Plage continue de la première à la dernière heure tradée : les heures vides restent visibles
    const used = arr.map((h, i) => (h.count ? i : -1)).filter((i) => i >= 0);
    return used.length ? arr.slice(used[0], used.at(-1)! + 1) : [];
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
        <PageHeader title="Stats" accountMenu />
        <EmptyState title="Pas encore de statistiques" description="Ajoute ton premier trade pour voir apparaître les stats détaillées." />
      </>
    );
  }

  return (
    <>
      <PageHeader title="Stats" subtitle={PERIOD_LABELS[period]} accountMenu />
      <div className="space-y-4">
        {/* Lecture rapide : le résultat et quatre repères visuels */}
        <Card className="grid grid-cols-2 gap-x-6 gap-y-6 p-5 sm:p-7 md:grid-cols-4 xl:grid-cols-[1.2fr_repeat(4,1fr)] xl:items-center">
          <div className="col-span-2 md:col-span-4 xl:col-span-1">
            <p className="flex items-center gap-2 text-[13px] text-muted-foreground">
              {headTraders.map((t) => (
                <TraderAvatar key={t.id} trader={t} size={16} />
              ))}
              Résultat net
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2.5">
              <p className={cn("num-hero text-[36px]", pnlClass(MM.netPnl))}>{money(MM.netPnl, c, { sign: true })}</p>
              <Delta value={delta(MM.netPnl, prev?.netPnl)} />
            </div>
            <p className="mt-2 text-[12.5px] text-muted-foreground tabular">{MM.count} trades · espérance <span className={pnlClass(MM.expectancy)}>{money(MM.expectancy, c, { sign: true })}</span></p>
          </div>
          <div className="flex items-center gap-3 xl:border-l xl:pl-6">
            <Ring value={MM.winrate} size={48} stroke={4}>{Math.round(MM.winrate * 100)}</Ring>
            <div>
              <p className="text-[12px] text-muted-foreground">Winrate</p>
              <Delta value={delta(MM.winrate, prev?.winrate)} className="mt-1" />
            </div>
          </div>
          <div className="xl:border-l xl:pl-6">
            <p className="text-[12px] text-muted-foreground">Profit factor</p>
            <p className={cn("num-hero mt-1.5 text-[22px]", pfClass(MM.profitFactor))}>{num(MM.profitFactor)}</p>
            <ProgressBar value={Math.min(MM.profitFactor, 3) / 3} marker={1 / 3} color={MM.profitFactor >= 1 ? "bg-gain/70" : "bg-loss/70"} className="mt-2.5" />
          </div>
          <div className="xl:border-l xl:pl-6">
            <p className="text-[12px] text-muted-foreground">R moyen</p>
            <p className={cn("num-hero mt-1.5 text-[22px]", pnlClass(MM.avgR))}>{num(MM.avgR)}R</p>
            <p className="mt-2 text-[11.5px] text-muted-foreground tabular">total {num(MM.totalR, 1)}R</p>
          </div>
          <div className="xl:border-l xl:pl-6">
            <p className="text-[12px] text-muted-foreground">Drawdown max</p>
            <p className={cn("num-hero mt-1.5 text-[22px]", MM.maxDrawdown && "text-loss")}>{money(-MM.maxDrawdown, c)}</p>
            <p className="mt-2 text-[11.5px] text-muted-foreground tabular">série perdante max {MM.maxLossStreak}</p>
          </div>
        </Card>

        <Disclosure storageKey="stats-metrics" title="Toutes les métriques" hint="Performance, rendement en R, risque et séries">
        <div className="grid gap-4 md:grid-cols-3">
          {groups.map((g, gi) => (
            <Panel
              key={g.title}
              title={g.title}
              actions={
                gi === 0
                  ? headTraders.map((t) => (
                      <span key={t.id} className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted-foreground">
                        <TraderAvatar trader={t} size={16} /> {t.name}
                      </span>
                    ))
                  : undefined
              }
            >
              <dl className={cn("grid gap-x-4 gap-y-4", "grid-cols-2")}>
                {g.rows.map((r, i) => (
                  <div key={r.label} className={cn("min-w-0", i === 0 && g.rows.length % 2 === 1 && "col-span-2")}>
                    <dt className="eyebrow truncate">{r.label}</dt>
                    <dd className={cn("tabular mt-1 truncate font-semibold tracking-[-0.01em]", i === 0 && g.rows.length % 2 === 1 ? "text-[26px] leading-none" : "text-lg", r.tone?.(cols[0].m))}>
                      {r.get(cols[0].m)}
                    </dd>
                  </div>
                ))}
              </dl>
            </Panel>
          ))}
        </div>
        </Disclosure>

        <div className="grid gap-4 lg:grid-cols-2">
          <Panel title="Distribution des R" subtitle="Nombre de trades par tranche de résultat">
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={dist} margin={{ top: 18, right: 4, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="key" {...axisProps} interval={0} tickFormatter={(v: string) => v.replaceAll(" ", "")} />
                <YAxis {...axisProps} width={32} interval={0} ticks={distTicks} domain={[0, distTicks[distTicks.length - 1]]} />
                <Tooltip
                  cursor={{ fill: "hsl(var(--foreground) / 0.04)" }}
                  content={({ active, payload }) =>
                    active && payload?.length ? (
                      <ChartTooltipBox title={String(payload[0].payload.key)} rows={[{ label: "Trades", value: payload[0].value as number }]} />
                    ) : null
                  }
                />
                <Bar dataKey="count" maxBarSize={40} shape={<RoundedBar />} isAnimationActive={!reduced} animationDuration={900} animationEasing="ease-out">
                  {dist.map((d) => (
                    <Cell key={d.key} fill={d.key === "0R" ? "hsl(var(--muted-foreground) / 0.4)" : d.positive ? GAIN : LOSS} />
                  ))}
                  <LabelList dataKey="count" position="top" offset={6} fontSize={11} fill="hsl(var(--muted-foreground))" formatter={(v: unknown) => (Number(v) ? String(v) : "")} />
                </Bar>
                <ReferenceLine y={0} {...zeroLine} />
              </BarChart>
            </ResponsiveContainer>
          </Panel>
          <Panel title="P&L par heure d'ouverture" subtitle="Heure locale d'entrée en position">
            {hours.length ? (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={hours} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="key" {...axisProps} interval="preserveStartEnd" minTickGap={6} />
                  <YAxis {...axisProps} {...moneyScale([0, ...hours.map((h) => h.pnl)], c)} />
                  <ReferenceLine y={0} {...zeroLine} />
                  <Tooltip
                    cursor={{ fill: "hsl(var(--foreground) / 0.04)" }}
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
                  <Bar dataKey="pnl" maxBarSize={24} shape={<RoundedBar />} isAnimationActive={!reduced} animationDuration={900} animationEasing="ease-out">
                    {hours.map((d) => (
                      <Cell key={d.key} fill={d.pnl >= 0 ? GAIN : LOSS} />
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

        <Panel title="Qualité d'exécution" contentClassName="px-0 pb-1">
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
