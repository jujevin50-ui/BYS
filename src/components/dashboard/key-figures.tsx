"use client";

import Link from "next/link";
import { useMemo } from "react";
import { Card } from "@/components/ui/card";
import { Delta, Ring } from "@/components/ui/metric";
import { targetProgress } from "@/lib/account";
import { useTrackRecord } from "@/lib/data/store";
import { money, num, pct, pnlClass } from "@/lib/format";
import { GAIN, LOSS } from "@/lib/hooks";
import { computeMetrics, delta } from "@/lib/stats";
import type { Trade, TraderFilter } from "@/lib/types";

/** Un chiffre clé au centre de son anneau, son équivalent en montant dessous. */
function Figure({
  label,
  value,
  unit,
  change = null,
  ring = 1,
  color,
  footer,
}: {
  label: string;
  value: string;
  unit: string;
  change?: number | null;
  /** Part remplie de l'anneau (0 → 1) */
  ring?: number;
  color?: string;
  footer: React.ReactNode;
}) {
  return (
    <Card className="flex flex-col items-center p-4 transition-colors hover:border-foreground/10 sm:p-5">
      <div className="flex min-h-5 w-full flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <p className="text-[12.5px] font-medium text-muted-foreground">{label}</p>
        <Delta value={change} />
      </div>
      <div className="my-4">
        <Ring value={ring} size={124} stroke={8} color={color}>
          <span className="flex flex-col items-center gap-1.5">
            <span className="num-hero text-[25px]">{value}</span>
            <span className="text-[11px] font-normal text-muted-foreground">{unit}</span>
          </span>
        </Ring>
      </div>
      <p className="tabular mt-auto text-center text-[12px] text-muted-foreground">{footer}</p>
    </Card>
  );
}

/** Nombre signé, sans « + » sur les gains ; « — » quand il n'y a rien à moyenner */
const signed = (v: number, count: number) => (count ? `${v < 0 ? "−" : ""}${num(Math.abs(v))}` : "—");

/** Les quatre cases du dashboard : expectancy, gain et perte moyens en R sur la période, avancement vers l'objectif du compte. */
export function KeyFigures({ trades, prevTrades, all, scope }: { trades: Trade[]; prevTrades: Trade[] | null; /** Trades affichés, toutes périodes */ all: Trade[]; scope: TraderFilter }) {
  const { data, accountFilter } = useTrackRecord();
  const c = data.currency;
  const m = useMemo(() => computeMetrics(trades), [trades]);
  const p = useMemo(() => (prevTrades?.length ? computeMetrics(prevTrades) : null), [prevTrades]);
  const goal = useMemo(() => targetProgress(data.traders, all, scope, accountFilter), [data.traders, all, scope, accountFilter]);

  return (
    <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
      <Figure
        label="Expectancy"
        value={signed(m.avgR, m.count)}
        unit="R par trade"
        change={delta(m.avgR, p?.avgR)}
        ring={m.count ? 1 : 0}
        color={m.avgR < 0 ? LOSS : GAIN}
        footer={<><span className={pnlClass(m.expectancy)}>{money(m.expectancy, c, { sign: true })}</span> par trade</>}
      />
      <Figure
        label="Avg Win R"
        value={signed(m.avgWinR, m.wins)}
        unit="R par gain"
        change={delta(m.avgWinR, p?.avgWinR)}
        ring={m.wins ? 1 : 0}
        color={GAIN}
        footer={<><span className={pnlClass(m.avgWin)}>{money(m.avgWin, c, { sign: true })}</span> · {m.wins} gain{m.wins > 1 ? "s" : ""}</>}
      />
      <Figure
        label="Avg R Loss"
        value={signed(m.avgLossR, m.losses)}
        unit="R par perte"
        change={delta(m.avgLossR, p?.avgLossR)}
        ring={m.losses ? 1 : 0}
        color={LOSS}
        footer={<><span className={pnlClass(-m.avgLoss)}>{money(-m.avgLoss, c)}</span> · {m.losses} perte{m.losses > 1 ? "s" : ""}</>}
      />
      <Figure
        label="% of Target"
        value={goal ? `${goal.ratio < 0 ? "−" : ""}${pct(Math.abs(goal.ratio))}` : "—"}
        unit="de l'objectif"
        ring={goal?.ratio ?? 0}
        footer={
          goal ? (
            <><span className={pnlClass(goal.gain)}>{money(goal.gain, c, { sign: true })}</span> sur {money(goal.target, c)}</>
          ) : (
            <Link href="/account" className="text-info underline-offset-4 hover:underline">Définir un objectif</Link>
          )
        }
      />
    </div>
  );
}
