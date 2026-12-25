"use client";

import { Activity, Gauge, ShieldCheck, Target } from "lucide-react";
import { useMemo } from "react";
import { Card } from "@/components/ui/card";
import { Delta, ProgressBar, Ring, StatusBadge } from "@/components/ui/metric";
import { useTrackRecord } from "@/lib/data/store";
import { money, num, pct, pfClass, pnlClass, rMultiple } from "@/lib/format";
import { byDay, computeMetrics, delta, sortAsc } from "@/lib/stats";
import type { Trade } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Tuile de synthèse : un titre discret, une valeur dominante, un visuel, une ligne de contexte. */
function Tile({
  icon: Icon,
  label,
  aside,
  children,
  footer,
}: {
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  label: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <Card className="flex min-h-[176px] flex-col p-5 transition-colors hover:border-foreground/10">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-[12.5px] font-medium text-muted-foreground">
          <Icon className="size-3.5" strokeWidth={1.8} />
          {label}
        </p>
        {aside}
      </div>
      <div className="mt-4 flex-1">{children}</div>
      {footer && <div className="mt-4 text-[12px] text-muted-foreground">{footer}</div>}
    </Card>
  );
}

/**
 * Synthèse de l'analyse détaillée en quatre tuiles : performance, rendement (évolution),
 * risque et régularité. Une valeur forte par tuile, le reste en second plan.
 */
export function InsightTiles({ trades, prevTrades }: { trades: Trade[]; prevTrades: Trade[] | null }) {
  const { data } = useTrackRecord();
  const c = data.currency;
  const m = useMemo(() => computeMetrics(trades), [trades]);
  const p = useMemo(() => (prevTrades?.length ? computeMetrics(prevTrades) : null), [prevTrades]);

  const risk = useMemo(() => {
    let eq = 0,
      peak = 0;
    for (const t of sortAsc(trades)) {
      eq += t.pnl;
      peak = Math.max(peak, eq);
    }
    return { current: peak - eq, peak };
  }, [trades]);

  const days = useMemo(() => [...byDay(trades).values()].sort((a, b) => a.day.localeCompare(b.day)), [trades]);
  const green = days.filter((d) => d.pnl > 0).length;
  const regularity = days.length ? green / days.length : 0;
  const lastDays = days.slice(-20);
  const maxDay = Math.max(1, ...lastDays.map((d) => Math.abs(d.pnl)));

  const streak = useMemo(() => {
    const s = sortAsc(trades).filter((t) => t.pnl !== 0);
    const last = s.at(-1);
    if (!last) return { n: 0, win: true };
    const win = last.pnl > 0;
    let n = 0;
    for (let i = s.length - 1; i >= 0 && s[i].pnl > 0 === win; i--) n++;
    return { n, win };
  }, [trades]);

  const payoff = m.avgLoss ? m.avgWin / m.avgLoss : 0;
  const ddRatio = m.maxDrawdown ? risk.current / m.maxDrawdown : 0;
  const ddTone = risk.current === 0 ? "good" : ddRatio < 0.5 ? "info" : "warn";
  const ddLabel = risk.current === 0 ? "Au plus haut" : ddRatio < 0.5 ? "Sous contrôle" : "En drawdown";

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {/* Performance : winrate et répartition */}
      <Tile
        icon={Target}
        label="Performance"
        aside={<Delta value={delta(m.winrate, p?.winrate)} />}
        footer={
          <span className="tabular">
            <span className="text-gain">{m.wins} gagnants</span> · <span className="text-loss">{m.losses} perdants</span>
            {m.breakeven > 0 && <> · {m.breakeven} BE</>}
          </span>
        }
      >
        <div className="flex items-center gap-4">
          <Ring value={m.winrate} size={60} stroke={5}>
            {Math.round(m.winrate * 100)}%
          </Ring>
          <div>
            <p className={cn("num-hero text-[26px]", pfClass(m.profitFactor))}>{num(m.profitFactor)}</p>
            <p className="mt-1.5 text-[12px] text-muted-foreground">profit factor</p>
          </div>
        </div>
      </Tile>

      {/* Rendement : R moyen et rapport gain / perte */}
      <Tile
        icon={Activity}
        label="Rendement"
        aside={<Delta value={delta(m.avgR, p?.avgR)} />}
        footer={
          <span className="tabular">
            Gain moyen <span className="text-gain">{money(m.avgWin, c)}</span> · perte <span className="text-loss">{money(-m.avgLoss, c)}</span>
          </span>
        }
      >
        <p className={cn("num-hero text-[26px]", pnlClass(m.avgR))}>{rMultiple(m.avgR)}</p>
        <p className="mt-1.5 text-[12px] text-muted-foreground">par trade · espérance <span className={pnlClass(m.expectancy)}>{money(m.expectancy, c, { sign: true })}</span></p>
        <div className="mt-3 flex items-center gap-2.5">
          <ProgressBar value={payoff / (payoff + 1)} color="bg-info/80" className="flex-1" marker={0.5} />
          <span className="tabular text-[12px] font-medium">{payoff ? `${num(payoff)}×` : "—"}</span>
        </div>
      </Tile>

      {/* Risque : drawdown actuel rapporté au drawdown max */}
      <Tile icon={ShieldCheck} label="Risque" aside={<StatusBadge tone={ddTone}>{ddLabel}</StatusBadge>} footer={<span className="tabular">Pire trade {m.worst ? <span className={pnlClass(m.worst.pnl)}>{money(m.worst.pnl, c, { sign: true })}</span> : "—"} · {m.maxLossStreak} pertes d&apos;affilée max</span>}>
        <p className={cn("num-hero text-[26px]", risk.current ? "text-loss" : "")}>{money(-risk.current, c)}</p>
        <p className="mt-1.5 text-[12px] text-muted-foreground">
          drawdown actuel · max <span className="tabular">{money(-m.maxDrawdown, c)}</span>
        </p>
        <ProgressBar value={ddRatio} color={ddTone === "warn" ? "bg-warn/80" : "bg-info/70"} className="mt-3" />
      </Tile>

      {/* Régularité : jours gagnants et derniers jours tradés */}
      <Tile
        icon={Gauge}
        label="Régularité"
        aside={
          streak.n > 1 ? (
            <span className={cn("text-[11.5px] font-medium tabular", streak.win ? "text-gain" : "text-loss")}>
              {streak.n} {streak.win ? "gains" : "pertes"} de suite
            </span>
          ) : undefined
        }
        footer={
          <span className="tabular">
            {green} jours verts sur {days.length} tradés
          </span>
        }
      >
        <p className="num-hero text-[26px] text-info">{pct(regularity, 0)}</p>
        <p className="mt-1.5 text-[12px] text-muted-foreground">de journées gagnantes</p>
        {/* 20 dernières journées : une barre par jour, hauteur ∝ résultat */}
        <div className="mt-3 flex h-7 items-end gap-[3px]" role="img" aria-label="Résultat des 20 dernières journées tradées">
          {lastDays.map((d) => (
            <span
              key={d.day}
              title={`${d.day} : ${money(d.pnl, c, { sign: true })}`}
              className={cn("flex-1 rounded-[2px]", d.pnl >= 0 ? "bg-gain/70" : "bg-loss/70")}
              style={{ height: `${Math.max(12, (Math.abs(d.pnl) / maxDay) * 100)}%` }}
            />
          ))}
        </div>
      </Tile>
    </div>
  );
}
