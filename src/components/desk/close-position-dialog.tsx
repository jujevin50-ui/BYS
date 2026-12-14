"use client";

import { useEffect, useState } from "react";
import { TraderAvatar } from "@/components/app/trader-avatar";
import { useUI } from "@/components/app/ui-state";
import { Badge } from "@/components/ui/badge";
import { byUsage, Combobox } from "@/components/ui/combobox";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { riskAmount } from "@/lib/account";
import { useTrackRecord } from "@/lib/data/store";
import { cn } from "@/lib/utils";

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
  const oneR = trader ? riskAmount(trader, data.trades) : 0;
  const pnl = parse(f.pnl);
  const options = (vals: string[], key: "commission" | "swap") =>
    byUsage(data.trades.map((t) => (t[key] ? String(t[key]) : undefined)), vals);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pos || pnl === null) return;
    const r = oneR > 0 ? Math.round((pnl / oneR) * 100) / 100 : 0;
    const exitType = pnl > 0 ? "tp" : pnl < 0 ? "sl" : "be";
    closePosition(pos.id, {
      r,
      pnl,
      exitType,
      commission: Math.abs(parse(f.commission) ?? 0) || undefined,
      swap: parse(f.swap) ?? undefined,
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
              <Label htmlFor="cp-pnl">Net P&L ({data.currency})</Label>
              <Input
                id="cp-pnl"
                autoFocus
                required
                inputMode="decimal"
                placeholder="ex : 420 ou -200"
                value={f.pnl}
                onChange={(e) => setF({ ...f, pnl: e.target.value })}
                className={cn("tabular text-base font-semibold", pnl !== null && pnl > 0 && "text-gain", pnl !== null && pnl < 0 && "text-loss")}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label htmlFor="cp-com">Commissions</Label>
                <Combobox id="cp-com" value={f.commission} onChange={(v) => setF({ ...f, commission: v.replace(",", ".") })} placeholder="Choisir" options={options(["0", "3", "5", "7", "10"], "commission")} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cp-swap">Swaps</Label>
                <Combobox id="cp-swap" value={f.swap} onChange={(v) => setF({ ...f, swap: v.replace(",", ".") })} placeholder="Choisir" options={options(["0", "-1", "-2", "-5", "1", "2"], "swap")} />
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
