"use client";

import { useMemo } from "react";
import { useTrackRecord } from "@/lib/data/store";
import { money, num, pct, pfClass, pnlClass } from "@/lib/format";
import { GAIN, LOSS } from "@/lib/hooks";
import { byDay, computeMetrics, delta, sortAsc } from "@/lib/stats";
import type { Trade } from "@/lib/types";
import { KpiCard } from "./kpi-card";

/** Séries « progressives » pour les sparklines de chaque KPI. */
function sparks(trades: Trade[]) {
  const sorted = sortAsc(trades);
  const pnl: { v: number }[] = [];
  const wr: { v: number }[] = [];
  const pf: { v: number }[] = [];
  const r: { v: number }[] = [];
  const dd: { v: number }[] = [];
  let eq = 0,
    peak = 0,
    w = 0,
    l = 0,
    gp = 0,
    gl = 0,
    tr = 0;
  sorted.forEach((t, i) => {
    eq += t.pnl;
    peak = Math.max(peak, eq);
    if (t.pnl > 0) {
      w++;
      gp += t.pnl;
    } else if (t.pnl < 0) {
      l++;
      gl -= t.pnl;
    }
    tr += t.r;
    pnl.push({ v: eq });
    wr.push({ v: w + l ? w / (w + l) : 0 });
    pf.push({ v: gl ? Math.min(gp / gl, 10) : 0 });
    r.push({ v: tr / (i + 1) });
    dd.push({ v: -(peak - eq) });
  });
  // Les moyennes glissantes sont instables sur les premiers trades : on les écarte
  const warm = Math.min(10, Math.floor(sorted.length / 5));
  wr.splice(0, warm);
  pf.splice(0, warm);
  r.splice(0, warm);
  const counts = [...byDay(trades).values()].sort((a, b) => a.day.localeCompare(b.day)).map((d) => ({ v: d.count }));
  return { pnl, wr, pf, r, dd, counts };
}

export function KpiRow({ trades, prevTrades }: { trades: Trade[]; prevTrades: Trade[] | null }) {
  const { data } = useTrackRecord();
  const m = useMemo(() => computeMetrics(trades), [trades]);
  const p = useMemo(() => (prevTrades ? computeMetrics(prevTrades) : null), [prevTrades]);
  const s = useMemo(() => sparks(trades), [trades]);

  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
      <KpiCard
        label="P&L net"
        value={money(m.netPnl, data.currency, { sign: true })}
        valueClass={pnlClass(m.netPnl)}
        change={delta(m.netPnl, p?.netPnl)}
        spark={s.pnl}
        sparkColor={m.netPnl >= 0 ? GAIN : LOSS}
        featured
      />
      <KpiCard
        label="Winrate"
        value={pct(m.winrate, 0)}
        valueClass="text-info"
        change={delta(m.winrate, p?.winrate)}
        gauge={m.winrate}
        spark={s.wr}
        hint={`${m.wins} gagnants · ${m.losses} perdants`}
      />
      <KpiCard
        label="Profit factor"
        value={num(m.profitFactor)}
        valueClass={pfClass(m.profitFactor)}
        change={delta(m.profitFactor, p?.profitFactor)}
        spark={s.pf}
        sparkColor={m.profitFactor >= 1 ? GAIN : LOSS}
        hint="Gains bruts ÷ pertes brutes"
      />
      <KpiCard
        label="R moyen"
        value={`${m.avgR >= 0 ? "+" : "−"}${num(Math.abs(m.avgR))}R`}
        valueClass={pnlClass(m.avgR)}
        change={delta(m.avgR, p?.avgR)}
        spark={s.r}
        sparkColor={m.avgR >= 0 ? GAIN : LOSS}
        hint={`Total ${num(m.totalR, 1)}R`}
      />
      <KpiCard
        label="Drawdown max"
        value={money(-m.maxDrawdown, data.currency)}
        valueClass={m.maxDrawdown ? "text-loss" : ""}
        change={delta(m.maxDrawdown, p?.maxDrawdown)}
        invert
        spark={s.dd}
        sparkColor={LOSS}
        sparkVariant="underwater"
        hint="Plus forte baisse depuis un sommet d'equity"
      />
      <KpiCard
        label="Nb de trades"
        value={m.count}
        change={delta(m.count, p?.count)}
        spark={s.counts}
        sparkColor="hsl(var(--chart-neutral))"
        sparkVariant="bars"
      />
    </div>
  );
}
