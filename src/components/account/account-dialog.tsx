"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Segmented } from "@/components/ui/segmented";
import { useTrackRecord } from "@/lib/data/store";
import { ACCOUNT_TYPE_LABELS, type AccountType, type Trader } from "@/lib/types";

export function AccountDialog({ trader, open, onOpenChange }: { trader: Trader; open: boolean; onOpenChange: (o: boolean) => void }) {
  const { data, updateTrader } = useTrackRecord();
  const [f, setF] = useState({ name: "", broker: "", type: "live" as AccountType, initialBalance: "", riskPercent: "", startDate: "" });

  useEffect(() => {
    if (!open) return;
    setF({
      name: trader.name,
      broker: trader.account.broker,
      type: trader.account.type,
      initialBalance: String(trader.account.initialBalance),
      riskPercent: String(trader.account.riskPercent),
      startDate: trader.account.startDate,
    });
  }, [open, trader]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    updateTrader(trader.id, {
      name: f.name.trim() || trader.name,
      account: {
        broker: f.broker.trim(),
        type: f.type,
        initialBalance: parseFloat(f.initialBalance.replace(",", ".")) || 0,
        riskPercent: parseFloat(f.riskPercent.replace(",", ".")) || 0,
        startDate: f.startDate,
      },
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <form onSubmit={submit} className="space-y-5">
          <DialogHeader>
            <DialogTitle>Compte de {trader.name}</DialogTitle>
            <DialogDescription>Sert à calculer le solde, le rendement et le montant d&apos;un R.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2 space-y-1.5">
              <Label htmlFor="ac-name">Prénom</Label>
              <Input id="ac-name" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
            </div>
            <div className="col-span-2 space-y-1.5">
              <Label>Type de compte</Label>
              <Segmented
                className="w-full [&>button]:flex-1"
                value={f.type}
                onChange={(type) => setF({ ...f, type })}
                options={(Object.keys(ACCOUNT_TYPE_LABELS) as AccountType[]).map((v) => ({ value: v, label: ACCOUNT_TYPE_LABELS[v] }))}
              />
            </div>
            <div className="col-span-2 space-y-1.5">
              <Label htmlFor="ac-broker">Broker / prop firm</Label>
              <Input id="ac-broker" value={f.broker} onChange={(e) => setF({ ...f, broker: e.target.value })} placeholder="ex : IC Markets, FTMO…" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ac-cap">Capital de départ ({data.currency})</Label>
              <Input id="ac-cap" required inputMode="decimal" value={f.initialBalance} onChange={(e) => setF({ ...f, initialBalance: e.target.value })} className="tabular" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ac-risk">Risque par trade (%)</Label>
              <Input id="ac-risk" required inputMode="decimal" value={f.riskPercent} onChange={(e) => setF({ ...f, riskPercent: e.target.value })} className="tabular" />
            </div>
            <div className="col-span-2 space-y-1.5">
              <Label htmlFor="ac-date">Date d&apos;ouverture</Label>
              <Input id="ac-date" type="date" value={f.startDate} onChange={(e) => setF({ ...f, startDate: e.target.value })} />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
              Annuler
            </Button>
            <Button type="submit">Enregistrer</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
