"use client";

import { useEffect, useState } from "react";
import { TraderAvatar, TraderDot } from "@/components/app/trader-avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ListEditor } from "@/components/ui/list-editor";
import { Segmented } from "@/components/ui/segmented";
import { Switch } from "@/components/ui/switch";
import { useTrackRecord } from "@/lib/data/store";
import type { Strategy, StrategyInput, TraderId } from "@/lib/types";

const TIMEFRAMES = ["M1", "M5", "M15", "M30", "H1", "H4", "D1"];

export function StrategyDialog({
  open,
  onOpenChange,
  editing,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  editing: Strategy | null;
}) {
  const { data, trader, upsertStrategy } = useTrackRecord();
  const locked = trader === "all" ? null : trader;

  const blank = (): StrategyInput => ({
    traderId: locked ?? "a",
    name: "",
    description: "",
    timeframe: "",
    pairs: [],
    checklist: [],
    active: true,
  });
  const [f, setF] = useState<StrategyInput>(blank);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setF(editing ? { ...editing } : blank());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editing]);

  const owner = data.traders.find((t) => t.id === f.traderId)!;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const name = f.name.trim();
    const dup = data.strategies.some((s) => s.traderId === f.traderId && s.name === name && s.id !== editing?.id);
    if (dup) return setError(`${owner.name} a déjà une stratégie « ${name} ».`);
    upsertStrategy({ ...f, name }, editing?.id);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <form onSubmit={submit} className="space-y-5">
          <DialogHeader>
            <DialogTitle>{editing ? "Modifier la stratégie" : "Nouvelle stratégie"}</DialogTitle>
            <DialogDescription>
              Chaque trader a ses propres stratégies. Renommer une stratégie met à jour ses trades.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3.5">
            <div className="space-y-1.5">
              <Label>Trader</Label>
              {locked || editing ? (
                <div className="flex h-8 items-center gap-2 rounded-md border bg-muted/40 px-2.5 text-[13px] font-medium">
                  <TraderAvatar trader={owner} size={18} />
                  {owner.name}
                </div>
              ) : (
                <Segmented
                  aria-label="Trader"
                  className="w-full [&>button]:flex-1"
                  value={f.traderId}
                  onChange={(v: TraderId) => setF({ ...f, traderId: v })}
                  options={data.traders.map((t) => ({
                    value: t.id,
                    label: (
                      <span className="inline-flex items-center gap-1.5">
                        <TraderDot id={t.id} /> {t.name}
                      </span>
                    ),
                  }))}
                />
              )}
            </div>

            <div className="grid grid-cols-[1fr_120px] gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="st-name">Nom</Label>
                <Input id="st-name" required autoFocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="ex : Breakout Londres" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="st-tf">Timeframe</Label>
                <Input id="st-tf" list="st-tfs" value={f.timeframe} onChange={(e) => setF({ ...f, timeframe: e.target.value.toUpperCase() })} placeholder="H1" />
                <datalist id="st-tfs">
                  {TIMEFRAMES.map((t) => (
                    <option key={t} value={t} />
                  ))}
                </datalist>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="st-desc">Description</Label>
              <Textarea id="st-desc" rows={3} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="Contexte, déclencheur, gestion de la position…" />
            </div>

            <div className="space-y-1.5">
              <Label>Paires</Label>
              <ListEditor
                value={f.pairs}
                onChange={(pairs) => setF({ ...f, pairs })}
                suggestions={data.pairs}
                placeholder="+ paire"
                transform={(v) => v.trim().toUpperCase().replace(/[^A-Z0-9]/g, "")}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Checklist d&apos;entrée</Label>
              <ListEditor variant="rows" value={f.checklist} onChange={(checklist) => setF({ ...f, checklist })} placeholder="Ajouter une condition…" />
            </div>

            <label className="flex items-center justify-between rounded-lg border px-3 py-2.5 text-[13px]">
              <span>
                <span className="block font-medium">Active</span>
                <span className="text-xs text-muted-foreground">Proposée dans le formulaire de trade</span>
              </span>
              <Switch checked={f.active} onCheckedChange={(active) => setF({ ...f, active })} />
            </label>

            {error && <p className="text-[13px] text-loss">{error}</p>}
          </div>

          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
              Annuler
            </Button>
            <Button type="submit">{editing ? "Enregistrer" : "Créer la stratégie"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
