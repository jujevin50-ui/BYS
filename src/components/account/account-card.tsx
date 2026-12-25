"use client";

import { Pencil } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { TraderAvatar } from "@/components/app/trader-avatar";
import { ChartTooltipBox, activeDotFx, axisProps, cursorLine } from "@/components/charts/chart-tooltip";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { moneyScale } from "@/lib/scale";
import { balanceSeries, currentBalance, maxDrawdownPct, monthlyReturns, riskAmount } from "@/lib/account";
import { useTrackRecord } from "@/lib/data/store";
import { fdate, money, pct, pnlClass } from "@/lib/format";
import { ACCOUNT_TYPE_LABELS, type Trader } from "@/lib/types";
import { cn } from "@/lib/utils";
import { AccountDialog } from "./account-dialog";
import { accountsOf, MAIN, tradesOfAccount, viaAccount } from "@/lib/accounts";

/** Solde : valeur de référence, en bleu */
const BALANCE = "hsl(var(--chart-neutral))";

function Stat({ label, value, className, sub }: { label: string; value: React.ReactNode; className?: string; sub?: React.ReactNode }) {
  return (
    <div className="rounded-lg bg-muted/60 px-3 py-2.5">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className={cn("tabular text-[15px] font-semibold tracking-tight", className)}>{value}</p>
      {sub && <p className="tabular text-[11px] text-muted-foreground">{sub}</p>}
    </div>
  );
}

export function AccountCard({ trader: base, accountId = MAIN }: { trader: Trader; accountId?: string }) {
  const { data } = useTrackRecord();
  const trader = useMemo(() => viaAccount(base, accountId), [base, accountId]);
  const trades = useMemo(() => tradesOfAccount(data.trades, base.id, accountId), [data.trades, base.id, accountId]);
  const [edit, setEdit] = useState(false);
  const gid = useId().replace(/:/g, "");
  const c = data.currency;
  const acc = trader.account;

  const { balance, pnl, ret, oneR, series, dd, months } = useMemo(() => {
    const balance = currentBalance(trader, trades);
    const series = balanceSeries(trader, trades);
    return {
      balance,
      pnl: balance - acc.initialBalance,
      ret: acc.initialBalance ? (balance - acc.initialBalance) / acc.initialBalance : 0,
      oneR: riskAmount(trader, trades),
      series,
      dd: maxDrawdownPct(series),
      months: monthlyReturns(trader, trades).slice(0, 6),
    };
  }, [trader, trades, acc.initialBalance]);

  return (
    <Card className="flex flex-col">
      <div className="flex items-start justify-between gap-3 border-b p-4">
        <div className="flex items-center gap-3">
          <TraderAvatar trader={trader} size={40} />
          <div>
            <p className="text-[15px] font-semibold">{accountsOf(base).find((a) => a.id === accountId)?.label}</p>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              {acc.broker || "Broker non renseigné"}
              <Badge variant="cat">{ACCOUNT_TYPE_LABELS[acc.type]}</Badge>
            </p>
          </div>
        </div>
        <Button variant="secondary" size="sm" onClick={() => setEdit(true)}>
          <Pencil /> Modifier
        </Button>
      </div>

      <div className="space-y-4 p-4">
        <div>
          <p className="text-[11px] text-muted-foreground">Solde actuel</p>
          <p className="tabular text-3xl font-semibold tracking-tight">{money(balance, c)}</p>
          <p className={cn("tabular text-[13px] font-medium", pnlClass(pnl))}>
            {money(pnl, c, { sign: true })} · {ret >= 0 ? "+" : "−"}
            {pct(Math.abs(ret))}
          </p>
        </div>

        <div className="chart-fx h-52 [--chart-axis:60px]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={series} margin={{ top: 8, right: 20, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id={`bal-${gid}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={BALANCE} stopOpacity={0.16} />
                  <stop offset="100%" stopColor={BALANCE} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="day" {...axisProps} minTickGap={40} tickFormatter={(d: string) => fdate(d, "d MMM")} />
              <YAxis {...axisProps} {...moneyScale([acc.initialBalance, ...series.map((p) => p.balance)], c)} />
              <ReferenceLine y={acc.initialBalance} stroke="hsl(var(--muted-foreground))" strokeOpacity={0.35} strokeDasharray="4 4" />
              <Tooltip
                cursor={cursorLine}
                content={({ active, payload }) =>
                  active && payload?.length ? (
                    <ChartTooltipBox
                      title={fdate(String(payload[0].payload.day), "d MMMM yyyy")}
                      rows={[{ label: "Solde", value: money(Number(payload[0].value), c), color: BALANCE }]}
                    />
                  ) : null
                }
              />
              <Area
                type="monotone"
                dataKey="balance"
                stroke={BALANCE}
                strokeWidth={2.25}
                fill={`url(#bal-${gid})`}
                dot={false}
                activeDot={activeDotFx(BALANCE)}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label="Capital de départ" value={money(acc.initialBalance, c)} sub={`depuis le ${fdate(acc.startDate, "d MMM yyyy")}`} />
          <Stat label="Risque par trade" value={`${acc.riskPercent.toLocaleString("fr-FR")} %`} className="text-info" sub={`1R ≈ ${money(oneR, c)}`} />
          <Stat label="Drawdown max" value={`−${pct(dd)}`} className={dd ? "text-loss" : ""} sub="du plus haut solde" />
          <Stat label="Rendement" value={`${ret >= 0 ? "+" : "−"}${pct(Math.abs(ret))}`} className={pnlClass(ret)} sub={acc.targetPercent ? `objectif ${acc.targetPercent.toLocaleString("fr-FR")} %` : "depuis l'ouverture"} />
        </div>

        {months.length > 0 && (
          <div>
            <p className="mb-1.5 text-xs font-semibold text-muted-foreground">Rendement mensuel</p>
            <div className="divide-y rounded-lg border">
              {months.map((m) => (
                <div key={m.month} className="flex items-center justify-between px-3 py-2 text-[13px]">
                  <span className="capitalize">{fdate(`${m.month}-01`, "MMMM yyyy")}</span>
                  <span className="flex items-center gap-4">
                    <span className="tabular text-xs text-muted-foreground">{m.count} trades</span>
                    <span className={cn("tabular w-24 text-right font-medium", pnlClass(m.pnl))}>{money(m.pnl, c, { sign: true })}</span>
                    <Badge variant={m.pct >= 0 ? "gain" : "loss"} className="w-16 justify-center">
                      {m.pct >= 0 ? "+" : "−"}
                      {pct(Math.abs(m.pct))}
                    </Badge>
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <AccountDialog trader={base} accountId={accountId} open={edit} onOpenChange={setEdit} />
    </Card>
  );
}
