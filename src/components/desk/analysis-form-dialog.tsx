"use client";

import { useEffect, useMemo, useState } from "react";
import { TraderAvatar, TraderDot } from "@/components/app/trader-avatar";
import { useUI } from "@/components/app/ui-state";
import { ScreenshotDrop } from "@/components/trades/screenshot-drop";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AnalysisTemplate, emptyAnalysis } from "@/components/trades/trade-analysis-dialog";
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
  const locked = trader;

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
    detail: emptyAnalysis(data.pairs[0] ?? "EURUSD"),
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
        detail: editing.detail ?? emptyAnalysis(editing.pair),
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


  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const input: AnalysisInput = {
      traderId: f.traderId,
      pair: f.pair.trim().toUpperCase().replace(/[^A-Z0-9]/g, ""),
      timeframe: f.timeframe.trim().toUpperCase(),
      bias: f.bias,
      strategy: f.strategy.trim(),
      context: f.context.trim(),
      detail: f.detail,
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
      <DialogContent className="max-w-5xl">
        <form onSubmit={submit} className="space-y-5">
          <DialogHeader>
            <DialogTitle>{editing ? "Modifier la fiche d'analyse" : "Nouvelle fiche d'analyse"}</DialogTitle>
            <DialogDescription>Ton idée de trade, avant d&apos;entrer. Ton binôme peut la commenter et la valider.</DialogDescription>
          </DialogHeader>

          <div className="grid gap-x-4 gap-y-3.5 sm:grid-cols-2">
            <Field label="Analyste">
              <>
                <div className="flex h-8 items-center gap-2 rounded-md border bg-muted/40 px-2.5 text-[13px] font-medium">
                  <TraderAvatar trader={owner} size={18} />
                  {owner.name}
                </div>
              </>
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
                <Input
                  id="an-pair"
                  list="an-pairs"
                  required
                  value={f.pair}
                  onChange={(e) => {
                    const pair = e.target.value;
                    // les devises du bloc fondamental suivent la paire (si encore vides)
                    const empty = Object.values(f.detail.fundamental).flat().every((x) => !x.trim());
                    setF({ ...f, pair, detail: empty ? { ...f.detail, fundamental: emptyAnalysis(pair).fundamental } : f.detail });
                  }}
                  className="uppercase"
                />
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

            <Field label="Résumé de l'idée" htmlFor="an-ctx" className="sm:col-span-2">
              <Textarea
                id="an-ctx"
                rows={2}
                value={f.context}
                onChange={(e) => setF({ ...f, context: e.target.value })}
                placeholder="En une ou deux phrases : ce que tu attends du marché"
              />
            </Field>


            <Field label="Confluences" className="sm:col-span-2">
              <ListEditor
                value={f.confluences}
                onChange={(confluences) => setF({ ...f, confluences })}
                suggestions={[...owner.confluences.map((c) => c.label), ...(strategy?.checklist ?? [])]}
                placeholder="+ confluence"
              />
            </Field>

            <Field label="Invalidation" htmlFor="an-inv">
              <Input id="an-inv" value={f.invalidation} onChange={(e) => setF({ ...f, invalidation: e.target.value })} placeholder="ex : clôture H1 sous 1.0840" />
            </Field>
            <Field label="Valable jusqu'au" htmlFor="an-until">
              <Input id="an-until" type="date" value={f.validUntil} onChange={(e) => setF({ ...f, validUntil: e.target.value })} />
            </Field>

          </div>

          <AnalysisTemplate value={f.detail} onChange={(detail) => setF({ ...f, detail })} />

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
