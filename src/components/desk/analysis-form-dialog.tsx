"use client";

import { useEffect, useMemo, useState } from "react";
import { TraderAvatar, TraderDot } from "@/components/app/trader-avatar";
import { useUI } from "@/components/app/ui-state";
import { ScreenshotDrop } from "@/components/trades/screenshot-drop";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ListEditor } from "@/components/ui/list-editor";
import { Segmented } from "@/components/ui/segmented";
import { useTrackRecord } from "@/lib/data/store";
import type { AnalysisInput, Direction, TraderId } from "@/lib/types";
import { cn } from "@/lib/utils";

const TIMEFRAMES = ["M1", "M5", "M15", "M30", "H1", "H4", "D1"];

function Field({ label, htmlFor, hint, className, children }: { label: string; htmlFor?: string; hint?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex items-baseline justify-between gap-2">
        <Label htmlFor={htmlFor}>{label}</Label>
        {hint && <span className="tabular text-[11px] text-muted-foreground">{hint}</span>}
      </div>
      {children}
    </div>
  );
}

const num = (v: string) => {
  const n = parseFloat(v.replace(",", "."));
  return Number.isFinite(n) && n !== 0 ? n : undefined;
};

/** Fiche d'analyse de setup : remplie avant d'entrer, partagée avec le binôme. */
export function AnalysisFormDialog() {
  const { analysisForm, closeAnalysisForm } = useUI();
  const { data, trader, upsertAnalysis } = useTrackRecord();
  const editing = analysisForm.editing;
  const locked = trader === "all" ? null : trader;

  const blank = () => ({
    traderId: (locked ?? "a") as TraderId,
    pair: data.pairs[0] ?? "EURUSD",
    timeframe: "H1",
    bias: "long" as Direction,
    strategy: "",
    context: "",
    entry: "",
    stopLoss: "",
    takeProfit: "",
    confluences: [] as string[],
    invalidation: "",
    validUntil: "",
    screenshot: undefined as string | undefined,
  });
  const [f, setF] = useState(blank);

  useEffect(() => {
    if (!analysisForm.open) return;
    if (editing) {
      setF({
        traderId: editing.traderId,
        pair: editing.pair,
        timeframe: editing.timeframe,
        bias: editing.bias,
        strategy: editing.strategy,
        context: editing.context,
        entry: editing.entry ? String(editing.entry) : "",
        stopLoss: editing.stopLoss ? String(editing.stopLoss) : "",
        takeProfit: editing.takeProfit ? String(editing.takeProfit) : "",
        confluences: editing.confluences,
        invalidation: editing.invalidation,
        validUntil: editing.validUntil ?? "",
        screenshot: editing.screenshot,
      });
    } else {
      const b = blank();
      setF({ ...b, strategy: data.strategies.find((s) => s.traderId === b.traderId && s.active)?.name ?? "" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [analysisForm.open, editing]);

  const strategies = data.strategies.filter((s) => s.traderId === f.traderId && s.active);
  const strategy = strategies.find((s) => s.name === f.strategy);
  const owner = data.traders.find((t) => t.id === f.traderId)!;

  const rr = useMemo(() => {
    const e = num(f.entry),
      sl = num(f.stopLoss),
      tp = num(f.takeProfit);
    if (!e || !sl || !tp || e === sl) return null;
    return Math.abs(tp - e) / Math.abs(e - sl);
  }, [f.entry, f.stopLoss, f.takeProfit]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const input: AnalysisInput = {
      traderId: f.traderId,
      pair: f.pair.trim().toUpperCase().replace(/[^A-Z0-9]/g, ""),
      timeframe: f.timeframe.trim().toUpperCase(),
      bias: f.bias,
      strategy: f.strategy.trim(),
      context: f.context.trim(),
      entry: num(f.entry),
      stopLoss: num(f.stopLoss),
      takeProfit: num(f.takeProfit),
      confluences: f.confluences,
      invalidation: f.invalidation.trim(),
      validUntil: f.validUntil || undefined,
      screenshot: f.screenshot,
    };
    upsertAnalysis(input, editing?.id);
    closeAnalysisForm();
  };

  return (
    <Dialog open={analysisForm.open} onOpenChange={(o) => !o && closeAnalysisForm()}>
      <DialogContent className="max-w-2xl">
        <form onSubmit={submit} className="space-y-5">
          <DialogHeader>
            <DialogTitle>{editing ? "Modifier la fiche d'analyse" : "Nouvelle fiche d'analyse"}</DialogTitle>
            <DialogDescription>Ton idée de trade, avant d&apos;entrer. Ton binôme peut la commenter et la valider.</DialogDescription>
          </DialogHeader>

          <div className="grid gap-x-4 gap-y-3.5 sm:grid-cols-2">
            <Field label="Analyste">
              {locked || editing ? (
                <div className="flex h-8 items-center gap-2 rounded-md border bg-muted/40 px-2.5 text-[13px] font-medium">
                  <TraderAvatar trader={owner} size={18} />
                  {owner.name}
                </div>
              ) : (
                <Segmented
                  aria-label="Analyste"
                  className="w-full [&>button]:flex-1"
                  value={f.traderId}
                  onChange={(v: TraderId) =>
                    setF({ ...f, traderId: v, strategy: data.strategies.find((s) => s.traderId === v && s.active)?.name ?? "" })
                  }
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
            </Field>
            <Field label="Biais">
              <Segmented
                aria-label="Biais"
                className="w-full [&>button]:flex-1"
                value={f.bias}
                onChange={(bias) => setF({ ...f, bias })}
                options={[
                  { value: "long", label: <span className={f.bias === "long" ? "text-gain" : ""}>▲ Haussier</span> },
                  { value: "short", label: <span className={f.bias === "short" ? "text-loss" : ""}>▼ Baissier</span> },
                ]}
              />
            </Field>

            <div className="grid grid-cols-[1fr_96px] gap-2">
              <Field label="Paire" htmlFor="an-pair">
                <Input id="an-pair" list="an-pairs" required value={f.pair} onChange={(e) => setF({ ...f, pair: e.target.value })} className="uppercase" />
                <datalist id="an-pairs">
                  {data.pairs.map((p) => (
                    <option key={p} value={p} />
                  ))}
                </datalist>
              </Field>
              <Field label="Timeframe" htmlFor="an-tf">
                <Input id="an-tf" list="an-tfs" value={f.timeframe} onChange={(e) => setF({ ...f, timeframe: e.target.value })} className="uppercase" />
                <datalist id="an-tfs">
                  {TIMEFRAMES.map((t) => (
                    <option key={t} value={t} />
                  ))}
                </datalist>
              </Field>
            </div>
            <Field label="Stratégie" htmlFor="an-strat" hint={f.strategy && !strategy ? "nouvelle" : undefined}>
              <Input id="an-strat" list="an-strats" value={f.strategy} onChange={(e) => setF({ ...f, strategy: e.target.value })} placeholder="Choisis ou crée…" />
              <datalist id="an-strats">
                {strategies.map((s) => (
                  <option key={s.id} value={s.name} />
                ))}
              </datalist>
            </Field>

            <Field label="Contexte et lecture du marché" htmlFor="an-ctx" className="sm:col-span-2">
              <Textarea
                id="an-ctx"
                rows={3}
                required
                value={f.context}
                onChange={(e) => setF({ ...f, context: e.target.value })}
                placeholder="Tendance HTF, structure, niveaux clés, news du jour…"
              />
            </Field>

            <div className="grid grid-cols-3 gap-2 sm:col-span-2">
              <Field label="Entrée visée" htmlFor="an-entry">
                <Input id="an-entry" inputMode="decimal" value={f.entry} onChange={(e) => setF({ ...f, entry: e.target.value })} className="tabular" />
              </Field>
              <Field label="Stop loss" htmlFor="an-sl">
                <Input id="an-sl" inputMode="decimal" value={f.stopLoss} onChange={(e) => setF({ ...f, stopLoss: e.target.value })} className="tabular" />
              </Field>
              <Field label="Take profit" htmlFor="an-tp" hint={rr ? `R:R 1:${rr.toLocaleString("fr-FR", { maximumFractionDigits: 2 })}` : undefined}>
                <Input id="an-tp" inputMode="decimal" value={f.takeProfit} onChange={(e) => setF({ ...f, takeProfit: e.target.value })} className="tabular" />
              </Field>
            </div>

            <Field label="Confluences" className="sm:col-span-2">
              <ListEditor
                value={f.confluences}
                onChange={(confluences) => setF({ ...f, confluences })}
                suggestions={strategy?.checklist}
                placeholder="+ confluence"
              />
            </Field>

            <Field label="Invalidation" htmlFor="an-inv">
              <Input id="an-inv" value={f.invalidation} onChange={(e) => setF({ ...f, invalidation: e.target.value })} placeholder="ex : clôture H1 sous 1.0840" />
            </Field>
            <Field label="Valable jusqu'au" htmlFor="an-until">
              <Input id="an-until" type="date" value={f.validUntil} onChange={(e) => setF({ ...f, validUntil: e.target.value })} />
            </Field>

            <Field label="Capture du graphique" className="sm:col-span-2">
              <ScreenshotDrop value={f.screenshot} onChange={(screenshot) => setF({ ...f, screenshot })} />
            </Field>
          </div>

          <DialogFooter>
            <Button type="button" variant="secondary" onClick={closeAnalysisForm}>
              Annuler
            </Button>
            <Button type="submit">{editing ? "Enregistrer" : "Publier l'analyse"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
