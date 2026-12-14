"use client";

import { useEffect, useMemo, useState } from "react";
import { TraderAvatar } from "@/components/app/trader-avatar";
import { useUI } from "@/components/app/ui-state";
import { Badge } from "@/components/ui/badge";
import { byUsage, Combobox } from "@/components/ui/combobox";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StarRating } from "@/components/ui/star-rating";
import { riskAmount } from "@/lib/account";
import { useTrackRecord } from "@/lib/data/store";
import { money, num, pnlClass, price } from "@/lib/format";
import { EXIT_LABELS, type ExitType } from "@/lib/types";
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
  const [f, setF] = useState({ exit: "", r: "", pnl: "", commission: "", exitType: "" as ExitType | "", notes: "", rating: 0 });

  useEffect(() => {
    if (pos) setF({ exit: "", r: "", pnl: "", commission: "", exitType: "", notes: pos.notes, rating: 0 });
  }, [pos?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const trader = pos ? data.traders.find((t) => t.id === pos.traderId)! : null;
  const oneR = trader ? riskAmount(trader, data.trades) : 0;

  const autoR = useMemo(() => {
    const exit = parse(f.exit);
    if (!pos || exit === null || !pos.entry || !pos.stopLoss || pos.entry === pos.stopLoss) return null;
    const sign = pos.direction === "long" ? 1 : -1;
    return Math.round(((sign * (exit - pos.entry)) / Math.abs(pos.entry - pos.stopLoss)) * 100) / 100;
  }, [f.exit, pos]);

  const r = parse(f.r) ?? autoR ?? 0;
  const pnl = parse(f.pnl) ?? Math.round(r * oneR * 100) / 100;
  const commission = Math.abs(parse(f.commission) ?? 0);
  // Type de sortie deviné depuis le prix (modifiable)
  const autoExit: ExitType | "" = useMemo(() => {
    const exit = parse(f.exit);
    if (!pos || exit === null) return "";
    const near = (a: number, b: number) => b > 0 && Math.abs(a - b) <= Math.abs(pos.entry - pos.stopLoss) * 0.05;
    if (pos.takeProfit && near(exit, pos.takeProfit)) return "tp";
    if (pos.stopLoss && near(exit, pos.stopLoss)) return "sl";
    if (pos.entry && near(exit, pos.entry)) return "be";
    return "manual";
  }, [f.exit, pos]);
  const exitType = f.exitType || autoExit;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pos) return;
    closePosition(pos.id, { r, pnl, notes: f.notes.trim(), rating: f.rating || undefined, exitType: exitType || undefined, commission: commission || undefined });
    setClosingPositionId(null);
  };

  return (
    <Dialog open={!!pos} onOpenChange={(o) => !o && setClosingPositionId(null)}>
      <DialogContent className="max-w-md">
        {pos && trader && (
          <form onSubmit={submit} className="space-y-5">
            <DialogHeader>
              <DialogTitle>Clôturer la position</DialogTitle>
              <DialogDescription>Le trade rejoint le journal et les statistiques.</DialogDescription>
            </DialogHeader>

            <div className="flex items-center gap-3 rounded-lg border bg-muted/40 p-3">
              <TraderAvatar trader={trader} size={30} />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 text-[13px] font-semibold">
                  {pos.pair}
                  <Badge variant={pos.direction}>{pos.direction === "long" ? "Long" : "Short"}</Badge>
                </p>
                <p className="tabular text-xs text-muted-foreground">
                  Entrée {pos.entry ? price(pos.entry) : "—"} · SL {pos.stopLoss ? price(pos.stopLoss) : "—"} · TP {pos.takeProfit ? price(pos.takeProfit) : "—"}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1.5">
                <Label htmlFor="cp-exit">Prix de sortie</Label>
                <Input id="cp-exit" autoFocus inputMode="decimal" value={f.exit} onChange={(e) => setF({ ...f, exit: e.target.value })} className="tabular" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cp-r">Résultat (R)</Label>
                <Combobox id="cp-r" value={f.r} onChange={(v) => setF({ ...f, r: v.replace(",", ".") })} placeholder={autoR !== null ? `auto : ${num(autoR)}` : "Choisir le R"} options={["-1", "-0.5", "0", "0.5", "1", "1.5", "2", "2.5", "3", "4", "5"].map((x) => ({ value: x, label: `${Number(x) > 0 ? "+" : ""}${x.replace(".", ",")} R` }))} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cp-pnl">Net P&L</Label>
                <Input
                  id="cp-pnl"
                  inputMode="decimal"
                  value={f.pnl}
                  placeholder={`auto : ${money(Math.round(r * oneR * 100) / 100, data.currency)}`}
                  onChange={(e) => setF({ ...f, pnl: e.target.value })}
                  className="tabular"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label htmlFor="cp-type">Sortie</Label>
                <Combobox id="cp-type" creatable={false} value={exitType} onChange={(v) => setF({ ...f, exitType: v as ExitType | "" })} placeholder="—" options={[{ value: "", label: "—" }, ...(Object.keys(EXIT_LABELS) as ExitType[]).map((x) => ({ value: x, label: EXIT_LABELS[x] }))]} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cp-com">Commission</Label>
                <Combobox id="cp-com" value={f.commission} onChange={(v) => setF({ ...f, commission: v.replace(",", ".") })} placeholder="Choisir" options={byUsage(data.trades.map((t) => (t.commission ? String(t.commission) : undefined)), ["0", "3", "5", "7", "10"])} />
              </div>
            </div>
            <p className="-mt-2 text-[11px] text-muted-foreground">
              1R ≈ {money(oneR, data.currency)} selon le compte de {trader.name}. Net retenu :{" "}
              <span className={cn("tabular font-semibold", pnlClass(pnl))}>
                {r >= 0 ? "+" : ""}
                {r}R · {money(pnl, data.currency, { sign: true })}
              </span>
            </p>

            <div className="flex flex-col items-start gap-1.5">
              <Label>Note d&apos;exécution</Label>
              <StarRating value={f.rating} onChange={(rating) => setF({ ...f, rating })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cp-notes">Notes</Label>
              <Textarea id="cp-notes" rows={3} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
            </div>

            <DialogFooter>
              <Button type="button" variant="secondary" onClick={() => setClosingPositionId(null)}>
                Annuler
              </Button>
              <Button type="submit">Clôturer</Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
