"use client";

import { HoldButton } from "@/components/ui/hold-button";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Segmented } from "@/components/ui/segmented";
import { Combobox } from "@/components/ui/combobox";
import { useTrackRecord } from "@/lib/data/store";
import { accountsOf, MAIN } from "@/lib/accounts";
import { ACCOUNT_TYPE_LABELS, type AccountType, type Trader } from "@/lib/types";

/** accountId : "main", un id de compte supplémentaire, ou "new" pour en créer un */
export function AccountDialog({ trader, accountId = MAIN, open, onOpenChange }: { trader: Trader; accountId?: string; open: boolean; onOpenChange: (o: boolean) => void }) {
  const { data, updateTrader } = useTrackRecord();
  const [f, setF] = useState({ name: "", broker: "", type: "live" as AccountType, initialBalance: "", riskPercent: "", targetPercent: "", startDate: "" });

  useEffect(() => {
    if (!open) return;
    const acc = accountId === "new" ? null : accountsOf(trader).find((a) => a.id === accountId);
    setF({
      name: acc?.name && acc.name !== acc.broker ? acc.name : accountId === MAIN ? (trader.account.name ?? "") : "",
      broker: acc?.broker ?? "",
      type: acc?.type ?? "prop",
      initialBalance: acc ? String(acc.initialBalance) : "",
      riskPercent: acc ? String(acc.riskPercent) : "1",
      targetPercent: acc?.targetPercent ? String(acc.targetPercent) : "",
      startDate: acc?.startDate ?? new Date().toISOString().slice(0, 10),
    });
  }, [open, trader, accountId]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const acc = {
      name: f.name.trim() || undefined,
      broker: f.broker.trim(),
      type: f.type,
      initialBalance: parseFloat(f.initialBalance.replace(",", ".")) || 0,
      riskPercent: parseFloat(f.riskPercent.replace(",", ".")) || 0,
      targetPercent: parseFloat(f.targetPercent.replace(",", ".")) || undefined,
      startDate: f.startDate,
    };
    const others = trader.otherAccounts ?? [];
    if (accountId === MAIN) updateTrader(trader.id, { account: acc });
    else if (accountId === "new") updateTrader(trader.id, { otherAccounts: [...others, { ...acc, id: crypto.randomUUID() }] });
    else updateTrader(trader.id, { otherAccounts: others.map((o) => (o.id === accountId ? { ...acc, id: o.id } : o)) });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <form onSubmit={submit} className="space-y-5">
          <DialogHeader>
            <DialogTitle>{accountId === "new" ? "Nouveau compte" : "Modifier le compte"} · {trader.name}</DialogTitle>
            <DialogDescription>Sert à calculer le solde, le rendement et le montant d&apos;un R.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2 space-y-1.5">
              <Label htmlFor="ac-name">Nom du compte</Label>
              <Input id="ac-name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="ex : FTMO 100k, Perso IC Markets…" />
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
              <Combobox id="ac-broker" value={f.broker} onChange={(v) => setF({ ...f, broker: v })} placeholder="Choisir" options={["IC Markets", "Pepperstone", "Vantage", "FP Markets", "XM", "Exness", "FTMO", "The5ers", "FundedNext", "Funding Pips", "Alpha Capital", "E8 Markets"].map((v, i) => ({ value: v, group: i >= 6 ? "Prop firms" : "Brokers" }))} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ac-cap">Capital de départ ({data.currency})</Label>
              <Combobox id="ac-cap" required value={f.initialBalance} onChange={(v) => setF({ ...f, initialBalance: v.replace(/\s/g, "").replace(",", ".") })} placeholder="Choisir" options={["1000", "5000", "10000", "25000", "50000", "100000", "200000"].map((v) => ({ value: v, label: Number(v).toLocaleString("fr-FR") }))} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ac-risk">Risque par trade (%)</Label>
              <Combobox id="ac-risk" required value={f.riskPercent} onChange={(v) => setF({ ...f, riskPercent: v.replace(",", ".") })} placeholder="Choisir" options={["0.25", "0.5", "0.75", "1", "1.5", "2"].map((v) => ({ value: v, label: `${v.replace(".", ",")} %` }))} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ac-target">Objectif de gain (%)</Label>
              <Combobox id="ac-target" value={f.targetPercent} onChange={(v) => setF({ ...f, targetPercent: v.replace(",", ".") })} placeholder="Aucun" options={[{ value: "0", label: "Aucun" }, ...["5", "8", "10", "20", "50", "100"].map((v) => ({ value: v, label: `${v} %` }))]} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ac-date">Date d&apos;ouverture</Label>
              <Input id="ac-date" type="date" value={f.startDate} onChange={(e) => setF({ ...f, startDate: e.target.value })} />
            </div>
          </div>
          <DialogFooter>
            {accountId !== MAIN && accountId !== "new" && (
              <HoldButton
                variant="ghost"
                className="mr-auto text-loss hover:bg-loss/10 hover:text-loss"
                onConfirm={() => {
                  updateTrader(trader.id, { otherAccounts: (trader.otherAccounts ?? []).filter((o) => o.id !== accountId) });
                  onOpenChange(false);
                }}
              >
                Supprimer
              </HoldButton>
            )}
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
