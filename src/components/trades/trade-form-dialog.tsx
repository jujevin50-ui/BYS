"use client";

import { format } from "date-fns";
import { useEffect, useMemo, useState } from "react";
import { useUI } from "@/components/app/ui-state";
import { TraderDot } from "@/components/app/trader-avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Segmented } from "@/components/ui/segmented";
import { StarRating } from "@/components/ui/star-rating";
import { useTrackRecord } from "@/lib/data/store";
import { SESSION_LABELS, type Direction, type TradeInput, type TradingSession, type TraderId } from "@/lib/types";
import { cn } from "@/lib/utils";
import { riskAmount } from "@/lib/account";
import { money } from "@/lib/format";
import { TraderAvatar } from "@/components/app/trader-avatar";
import { ScreenshotDrop } from "./screenshot-drop";

interface FormState {
  date: string;
  traderId: TraderId;
  pair: string;
  direction: Direction;
  setup: string;
  session: TradingSession;
  entry: string;
  stopLoss: string;
  takeProfit: string;
  r: string;
  pnl: string;
  notes: string;
  tags: string;
  rating: number;
  screenshot?: string;
}

function guessSession(d: Date): TradingSession {
  const h = d.getHours();
  if (h < 7) return "asia";
  if (h < 13) return "london";
  if (h < 16) return "overlap";
  return "newyork";
}

function Field({ label, htmlFor, children, className, hint }: { label: string; htmlFor?: string; children: React.ReactNode; className?: string; hint?: React.ReactNode }) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex items-baseline justify-between gap-2">
        <Label htmlFor={htmlFor}>{label}</Label>
        {hint && <span className="text-[11px] text-muted-foreground tabular">{hint}</span>}
      </div>
      {children}
    </div>
  );
}

export function TradeFormDialog() {
  const { tradeForm, closeTradeForm } = useUI();
  const { data, trader: traderFilter, addTrade, updateTrade, openPosition, updatePosition } = useTrackRecord();
  const editing = tradeForm.editing;
  const editingPosition = tradeForm.editingPosition;
  const [mode, setMode] = useState(tradeForm.mode);
  const isOpen = mode === "open";
  /** Dans l'espace d'un trader, le trade est forcément le sien. */
  const lockedTrader = traderFilter === "all" ? null : traderFilter;
  const strategiesOf = (id: TraderId) => data.strategies.filter((s) => s.traderId === id && s.active);

  const blank = (): FormState => {
    const d = new Date(tradeForm.defaultDate ?? Date.now());
    if (tradeForm.defaultDate) d.setHours(new Date().getHours(), new Date().getMinutes());
    return {
      date: format(d, "yyyy-MM-dd'T'HH:mm"),
      traderId: lockedTrader ?? "a",
      pair: data.pairs[0] ?? "EURUSD",
      direction: "long",
      setup: strategiesOf(lockedTrader ?? "a")[0]?.name ?? "",
      session: guessSession(d),
      entry: "",
      stopLoss: "",
      takeProfit: "",
      r: "",
      pnl: "",
      notes: "",
      tags: "",
      rating: 0,
    };
  };

  const [f, setF] = useState<FormState>(blank);

  useEffect(() => {
    if (!tradeForm.open) return;
    setMode(tradeForm.mode);
    if (editingPosition) {
      const p = editingPosition;
      setF({
        ...blank(),
        date: format(new Date(p.date), "yyyy-MM-dd'T'HH:mm"),
        traderId: p.traderId,
        pair: p.pair,
        direction: p.direction,
        setup: p.setup,
        session: p.session,
        entry: String(p.entry || ""),
        stopLoss: String(p.stopLoss || ""),
        takeProfit: String(p.takeProfit || ""),
        notes: p.notes,
        tags: p.tags.join(", "),
        screenshot: p.screenshot,
      });
    } else if (editing) {
      setF({
        date: format(new Date(editing.date), "yyyy-MM-dd'T'HH:mm"),
        traderId: editing.traderId,
        pair: editing.pair,
        direction: editing.direction,
        setup: editing.setup,
        session: editing.session,
        entry: String(editing.entry || ""),
        stopLoss: String(editing.stopLoss || ""),
        takeProfit: String(editing.takeProfit || ""),
        r: String(editing.r),
        pnl: String(editing.pnl),
        notes: editing.notes,
        tags: editing.tags.join(", "),
        rating: editing.rating ?? 0,
        screenshot: editing.screenshot,
      });
    } else {
      const b = blank();
      const pf = tradeForm.prefill;
      setF(
        pf
          ? {
              ...b,
              traderId: pf.traderId ?? b.traderId,
              pair: pf.pair ?? b.pair,
              direction: pf.direction ?? b.direction,
              setup: pf.setup ?? b.setup,
              entry: pf.entry ? String(pf.entry) : "",
              stopLoss: pf.stopLoss ? String(pf.stopLoss) : "",
              takeProfit: pf.takeProfit ? String(pf.takeProfit) : "",
              notes: pf.notes ?? "",
              screenshot: pf.screenshot,
            }
          : b,
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tradeForm.open, editing, editingPosition]);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setF((s) => ({ ...s, [k]: v }));

  const formTrader = data.traders.find((t) => t.id === f.traderId)!;
  const strategies = strategiesOf(f.traderId);
  const strategy = strategies.find((s) => s.name === f.setup);
  const oneR = riskAmount(formTrader, data.trades);
  const switchTrader = (id: TraderId) =>
    setF((s) => ({
      ...s,
      traderId: id,
      setup: strategiesOf(id).some((x) => x.name === s.setup) ? s.setup : (strategiesOf(id)[0]?.name ?? ""),
    }));

  const plannedRR = useMemo(() => {
    const e = parseFloat(f.entry),
      sl = parseFloat(f.stopLoss),
      tp = parseFloat(f.takeProfit);
    if (!e || !sl || !tp || e === sl) return null;
    return Math.abs(tp - e) / Math.abs(e - sl);
  }, [f.entry, f.stopLoss, f.takeProfit]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const input: TradeInput = {
      date: new Date(f.date).toISOString(),
      traderId: f.traderId,
      pair: f.pair.trim().toUpperCase().replace(/[^A-Z0-9]/g, ""),
      direction: f.direction,
      setup: f.setup.trim(),
      session: f.session,
      entry: parseFloat(f.entry) || 0,
      stopLoss: parseFloat(f.stopLoss) || 0,
      takeProfit: parseFloat(f.takeProfit) || 0,
      r: parseFloat(f.r.replace(",", ".")) || 0,
      // P&L vide : calculé depuis R × montant risqué du compte
      pnl: f.pnl.trim() ? parseFloat(f.pnl.replace(",", ".")) || 0 : Math.round((parseFloat(f.r.replace(",", ".")) || 0) * oneR * 100) / 100,
      notes: f.notes.trim(),
      tags: f.tags.split(",").map((t) => t.trim()).filter(Boolean),
      rating: f.rating || undefined,
      screenshot: f.screenshot,
    };
    if (isOpen) {
      // Position en cours : pas encore de R / P&L
      const { r: _r, pnl: _p, rating: _rt, ...pos } = input;
      void _r;
      void _p;
      void _rt;
      if (editingPosition) updatePosition(editingPosition.id, pos);
      else openPosition({ ...pos, analysisId: tradeForm.analysisId });
    } else if (editing) updateTrade(editing.id, input);
    else addTrade(input);
    closeTradeForm();
  };

  const pnlNum = parseFloat(f.pnl.replace(",", "."));

  return (
    <Dialog open={tradeForm.open} onOpenChange={(o) => !o && closeTradeForm()}>
      <DialogContent className="max-w-2xl">
        <form onSubmit={submit} className="space-y-5">
          <DialogHeader>
            <DialogTitle>
              {editingPosition ? "Modifier la position" : editing ? "Modifier le trade" : isOpen ? "Ouvrir une position" : "Nouveau trade"}
            </DialogTitle>
            <DialogDescription>
              {isOpen
                ? "La position apparaît dans « Trades en cours ». Tu saisiras le résultat à la clôture."
                : "Les champs prix sont optionnels ; R et P&L alimentent les statistiques."}
            </DialogDescription>
          </DialogHeader>

          {!editing && !editingPosition && (
            <Segmented
              aria-label="Statut du trade"
              className="w-full [&>button]:flex-1"
              value={mode}
              onChange={setMode}
              options={[
                { value: "closed", label: "Trade clôturé" },
                { value: "open", label: "En cours" },
              ]}
            />
          )}

          <div className="grid gap-x-4 gap-y-3.5 sm:grid-cols-2">
            <Field label="Trader">
              {(lockedTrader && !editing) || editingPosition ? (
                <div className="flex h-8 items-center gap-2 rounded-md border bg-muted/40 px-2.5 text-[13px] font-medium">
                  <TraderAvatar trader={formTrader} size={18} />
                  {formTrader.name}
                  <span className="ml-auto text-[11px] font-normal text-muted-foreground">espace actif</span>
                </div>
              ) : (
                <Segmented
                  aria-label="Trader"
                  className="w-full [&>button]:flex-1"
                  value={f.traderId}
                  onChange={switchTrader}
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
            <Field label="Date et heure" htmlFor="tf-date">
              <Input id="tf-date" type="datetime-local" required value={f.date} onChange={(e) => set("date", e.target.value)} />
            </Field>

            <Field label="Paire" htmlFor="tf-pair">
              <Input id="tf-pair" list="tf-pairs" required value={f.pair} onChange={(e) => set("pair", e.target.value)} className="uppercase" />
              <datalist id="tf-pairs">
                {data.pairs.map((p) => (
                  <option key={p} value={p} />
                ))}
              </datalist>
            </Field>
            <Field label="Sens">
              <Segmented
                aria-label="Sens"
                className="w-full [&>button]:flex-1"
                value={f.direction}
                onChange={(v) => set("direction", v)}
                options={[
                  { value: "long", label: <span className={f.direction === "long" ? "text-gain" : ""}>▲ Long</span> },
                  { value: "short", label: <span className={f.direction === "short" ? "text-loss" : ""}>▼ Short</span> },
                ]}
              />
            </Field>

            <Field
              label="Stratégie"
              htmlFor="tf-setup"
              hint={f.setup && !strategy ? "nouvelle stratégie" : strategy?.timeframe || undefined}
            >
              <Input id="tf-setup" list="tf-setups" value={f.setup} onChange={(e) => set("setup", e.target.value)} placeholder="Choisis ou crée…" />
              <datalist id="tf-setups">
                {strategies.map((p) => (
                  <option key={p.id} value={p.name} />
                ))}
              </datalist>
              {strategy && strategy.checklist.length > 0 && (
                <ul className="flex flex-wrap gap-1 pt-0.5">
                  {strategy.checklist.map((c) => (
                    <li key={c} className="rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">
                      ✓ {c}
                    </li>
                  ))}
                </ul>
              )}
            </Field>
            <Field label="Session" htmlFor="tf-session">
              <NativeSelect id="tf-session" value={f.session} onChange={(e) => set("session", e.target.value as TradingSession)}>
                {(Object.keys(SESSION_LABELS) as TradingSession[]).map((s) => (
                  <option key={s} value={s}>
                    {SESSION_LABELS[s]}
                  </option>
                ))}
              </NativeSelect>
            </Field>

            <div className="grid grid-cols-3 gap-2 sm:col-span-2">
              <Field label="Entrée" htmlFor="tf-entry">
                <Input id="tf-entry" type="number" step="any" inputMode="decimal" value={f.entry} onChange={(e) => set("entry", e.target.value)} />
              </Field>
              <Field label="Stop loss" htmlFor="tf-sl">
                <Input id="tf-sl" type="number" step="any" inputMode="decimal" value={f.stopLoss} onChange={(e) => set("stopLoss", e.target.value)} />
              </Field>
              <Field label="Take profit" htmlFor="tf-tp" hint={plannedRR ? `R:R 1:${plannedRR.toFixed(2)}` : undefined}>
                <Input id="tf-tp" type="number" step="any" inputMode="decimal" value={f.takeProfit} onChange={(e) => set("takeProfit", e.target.value)} />
              </Field>
            </div>

            {!isOpen && (
            <>
            <Field label="Résultat (R)" htmlFor="tf-r">
              <Input id="tf-r" required inputMode="decimal" placeholder="ex : 2.1 ou -1" value={f.r} onChange={(e) => set("r", e.target.value)} className="tabular" />
            </Field>
            <Field label={`P&L (${data.currency})`} htmlFor="tf-pnl" hint={oneR > 0 ? `1R ≈ ${money(oneR, data.currency)}` : undefined}>
              <Input
                id="tf-pnl"
                inputMode="decimal"
                placeholder={
                  f.r && oneR > 0
                    ? `auto : ${money((parseFloat(f.r.replace(",", ".")) || 0) * oneR, data.currency, { sign: true })}`
                    : "ex : 420 ou -200"
                }
                value={f.pnl}
                onChange={(e) => set("pnl", e.target.value)}
                className={cn("tabular font-medium", pnlNum > 0 && "text-gain", pnlNum < 0 && "text-loss")}
              />
            </Field>

            </>
            )}

            <Field label="Tags" htmlFor="tf-tags">
              <Input id="tf-tags" placeholder="A+, patience, news…" value={f.tags} onChange={(e) => set("tags", e.target.value)} />
            </Field>
            <Field label="Note d'exécution" className={isOpen ? "invisible" : undefined}>
              <div className="flex h-8 items-center">
                <StarRating value={f.rating} onChange={(v) => set("rating", v)} />
              </div>
            </Field>

            <Field label="Notes" htmlFor="tf-notes" className="sm:col-span-2">
              <Textarea id="tf-notes" rows={3} placeholder="Contexte, raison de l'entrée, gestion…" value={f.notes} onChange={(e) => set("notes", e.target.value)} />
            </Field>

            <Field label="Capture d'écran" className="sm:col-span-2">
              <ScreenshotDrop value={f.screenshot} onChange={(v) => set("screenshot", v)} />
            </Field>
          </div>

          <DialogFooter>
            <Button type="button" variant="secondary" onClick={closeTradeForm}>
              Annuler
            </Button>
            <Button type="submit">{editing || editingPosition ? "Enregistrer" : isOpen ? "Ouvrir la position" : "Ajouter le trade"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
