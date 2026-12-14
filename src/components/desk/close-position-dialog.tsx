"use client";

import { useEffect, useState } from "react";
import { TraderAvatar } from "@/components/app/trader-avatar";
import { useUI } from "@/components/app/ui-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { currentBalance } from "@/lib/account";
import { tradesOfAccount, viaAccount, MAIN } from "@/lib/accounts";
import { useTrackRecord } from "@/lib/data/store";
import { cn } from "@/lib/utils";
import { money } from "@/lib/format";
import { MinusInput } from "@/components/trades/trade-form-dialog";

const parse = (v: string) => {
  const n = parseFloat(v.replace(",", "."));
  return Number.isFinite(n) ? n : null;
};

/** Clôture d'une position : prix de sortie → R calculé → P&L calculé (tous modifiables). */
export function ClosePositionDialog() {
  const { closingPositionId, setClosingPositionId } = useUI();
  const { data, closePosition } = useTrackRecord();
  const pos = data.openPositions.find((p) => p.id === closingPositionId);
  const [f, setF] = useState({ pnl: "", commission: "", swap: "" });

  useEffect(() => {
    if (pos) setF({ pnl: "", commission: "", swap: "" });
  }, [pos?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const trader = pos ? data.traders.find((t) => t.id === pos.traderId)! : null;
  const acc = trader && pos ? viaAccount(trader, pos.accountId ?? MAIN) : null;
  const balance = acc ? currentBalance(acc, tradesOfAccount(data.trades, acc.id, pos?.accountId ?? MAIN)) : 0;
  const risk = balance * ((pos?.riskPercent ?? acc?.account.riskPercent ?? 0) / 100);
  const gross = parse(f.pnl);
  const commission = Math.abs(parse(f.commission) ?? 0);
  const swap = parse(f.swap) ?? 0;
  const pnl = gross === null ? null : Math.round((gross - commission + swap) * 100) / 100;
  const rr = pnl !== null && risk > 0 ? Math.round((pnl / risk) * 100) / 100 : 0;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pos || pnl === null) return;
    const r = rr;
    const exitType = pnl > 0 ? "tp" : pnl < 0 ? "sl" : "be";
    closePosition(pos.id, {
      r,
      pnl,
      gross: gross ?? undefined,
      exitType,
      commission: commission || undefined,
      swap: swap || undefined,
    });
    setClosingPositionId(null);
  };

  return (
    <Dialog open={!!pos} onOpenChange={(o) => !o && setClosingPositionId(null)}>
      <DialogContent className="max-w-sm">
        {pos && trader && (
          <form onSubmit={submit} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <TraderAvatar trader={trader} size={20} />
                Clôturer {pos.pair}
                <Badge variant={pos.direction}>{pos.direction === "long" ? "Long" : "Short"}</Badge>
              </DialogTitle>
            </DialogHeader>

            <div className="space-y-1.5">
              <Label htmlFor="cp-pnl">Résultat ({data.currency})</Label>
              <Input
                id="cp-pnl"
                autoFocus
                required
                inputMode="decimal"
                placeholder="0"
                value={f.pnl}
                onChange={(e) => setF({ ...f, pnl: e.target.value })}
                className={cn("tabular text-base font-semibold", gross !== null && gross > 0 && "text-gain", gross !== null && gross < 0 && "text-loss")}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label htmlFor="cp-com">Commissions</Label>
                <MinusInput id="cp-com" value={f.commission} onChange={(v) => setF({ ...f, commission: v })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cp-swap">Swaps</Label>
                <Input id="cp-swap" inputMode="decimal" placeholder="0" value={f.swap} onChange={(e) => setF({ ...f, swap: e.target.value })} className="tabular" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 dark rounded-md bg-[hsl(225_10%_18%)] p-3 text-[13px] text-foreground">
              <div>
                <p className="text-[11px] text-muted-foreground">Net P&L</p>
                <p className={cn("font-semibold tabular", pnl !== null && pnl > 0 && "text-gain", pnl !== null && pnl < 0 && "text-loss")}>{pnl === null ? "—" : money(pnl, data.currency, { sign: true })}</p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">RR</p>
                <p className={cn("font-semibold tabular", rr > 0 && "text-gain", rr < 0 && "text-loss")}>{pnl === null || risk <= 0 ? "—" : `${rr > 0 ? "+" : ""}${rr.toFixed(2).replace(".", ",")} R`}</p>
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="secondary" onClick={() => setClosingPositionId(null)}>
                Annuler
              </Button>
              <Button type="submit" disabled={pnl === null}>Clôturer</Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
