"use client";

import { format } from "date-fns";
import { useEffect, useState } from "react";
import { useUI } from "@/components/app/ui-state";
import { TraderDot } from "@/components/app/trader-avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Segmented } from "@/components/ui/segmented";
import { StarRating } from "@/components/ui/star-rating";
import { useTrackRecord } from "@/lib/data/store";
import { EXIT_LABELS, SESSION_LABELS, type Direction, type ExitType, type TradeAnalysis, type TradeInput, type TradingSession, type TraderId } from "@/lib/types";
import { cn } from "@/lib/utils";
import { riskAmount } from "@/lib/account";
import { accountsOf, MAIN, tradesOfAccount, viaAccount } from "@/lib/accounts";
import { money } from "@/lib/format";
import { TraderAvatar } from "@/components/app/trader-avatar";
import { Switch } from "@/components/ui/switch";
import { ConfluencePicker } from "./confluence-picker";
import { ScreenshotDrop } from "./screenshot-drop";
import { AnalysisTemplate, emptyAnalysis } from "./trade-analysis-dialog";
import { byUsage, Combobox, TIMEFRAMES } from "@/components/ui/combobox";

interface FormState {
  date: string;
  exitDate: string;
  accountId: string;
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
  swap: string;
  rating: number;
  screenshot?: string;
  timeframe: string;
  confluences: string[];
  exit: ExitType | "";
  commission: string;
  followedStrategy: boolean;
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
  const { data, trader: traderFilter, accountFilter, addTrade, updateTrade, openPosition, updatePosition } = useTrackRecord();
  const editing = tradeForm.editing;
  const editingPosition = tradeForm.editingPosition;
  const [mode, setMode] = useState(tradeForm.mode);
  const isOpen = mode === "open";
  /** Le trade est toujours celui du membre actif. */
  const lockedTrader = traderFilter;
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
      swap: "",
      rating: 0,
      timeframe: "",
      confluences: [],
      exit: "",
      commission: "",
      followedStrategy: true,
      exitDate: "",
      accountId: accountFilter !== "all" ? accountFilter : MAIN,
    };
  };

  const [f, setF] = useState<FormState>(blank);
  const [analysis, setAnalysis] = useState<TradeAnalysis | undefined>();

  useEffect(() => {
    if (!tradeForm.open) return;
    setMode(tradeForm.mode);
    setAnalysis(editing?.analysis ?? editingPosition?.analysis ?? tradeForm.prefill?.analysis);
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
        swap: "",
        screenshot: p.screenshot,
        timeframe: p.timeframe ?? "",
        confluences: p.confluences ?? [],
        followedStrategy: p.followedStrategy ?? true,
        accountId: p.accountId ?? MAIN,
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
        swap: editing.swap != null ? String(editing.swap) : "",
        rating: editing.rating ?? 0,
        screenshot: editing.screenshot,
        timeframe: editing.timeframe ?? "",
        confluences: editing.confluences ?? [],
        exit: editing.exit ?? "",
        commission: editing.commission ? String(editing.commission) : "",
        followedStrategy: editing.followedStrategy ?? true,
        accountId: editing.accountId ?? MAIN,
        exitDate: editing.exitDate ? format(new Date(editing.exitDate), "yyyy-MM-dd'T'HH:mm") : "",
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
              timeframe: pf.timeframe ?? "",
              confluences: pf.confluences ?? [],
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
  const accounts = accountsOf(formTrader);
  const oneR = riskAmount(viaAccount(formTrader, f.accountId), tradesOfAccount(data.trades, formTrader.id, f.accountId));
  const switchTrader = (id: TraderId) =>
    setF((s) => ({
      ...s,
      traderId: id,
      setup: strategiesOf(id).some((x) => x.name === s.setup) ? s.setup : (strategiesOf(id)[0]?.name ?? ""),
    }));


  const num = (v: string) => parseFloat(v.replace(",", ".")) || 0;
  const commission = Math.abs(num(f.commission));
  // Net P&L saisi à la main ; vide : R × montant risqué du compte
  const net = f.pnl.trim() ? num(f.pnl) : Math.round(num(f.r) * oneR * 100) / 100;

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
      r: num(f.r),
      pnl: net,
      commission: commission || undefined,
      swap: parseFloat(f.swap) || undefined,
      exit: f.exit || undefined,
      timeframe: f.timeframe.trim() || undefined,
      confluences: f.confluences,
      followedStrategy: f.followedStrategy,
      accountId: f.accountId === MAIN ? undefined : f.accountId,
      exitDate: f.exitDate ? new Date(f.exitDate).toISOString() : undefined,
      // l'analyse détaillée suit le trade (édition, position, ou fiche du Desk déclenchée)
      analysis,
      notes: f.notes.trim(),
      tags: f.tags.split(",").map((t) => t.trim()).filter(Boolean),
      rating: f.rating || undefined,
      screenshot: f.screenshot,
    };
    if (isOpen) {
      // Position en cours : pas encore de R / P&L
      const { r: _r, pnl: _p, rating: _rt, exit: _e, commission: _c, swap: _s, ...pos } = input;
      void [_r, _p, _rt, _e, _c];
      if (editingPosition) updatePosition(editingPosition.id, pos);
      else openPosition({ ...pos, analysisId: tradeForm.analysisId });
    } else if (editing) updateTrade(editing.id, input);
    else addTrade(input);
    closeTradeForm();
  };

  const pnlNum = parseFloat(f.pnl.replace(",", "."));

  return (
    <Dialog open={tradeForm.open} onOpenChange={(o) => !o && closeTradeForm()}>
      <DialogContent className="max-w-4xl">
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
              <>
                <div className="flex h-8 items-center gap-2 rounded-md border bg-muted/40 px-2.5 text-[13px] font-medium">
                  <TraderAvatar trader={formTrader} size={18} />
                  {formTrader.name}
                  <span className="ml-auto text-[11px] font-normal text-muted-foreground">membre actif</span>
                </div>
              </>
            </Field>
            <Field label={isOpen ? "Date et heure" : "Date d'entrée"} htmlFor="tf-date">
              <Input id="tf-date" type="datetime-local" required value={f.date} onChange={(e) => set("date", e.target.value)} />
            </Field>
            {!isOpen && (
              <Field label="Date de sortie" htmlFor="tf-exitdate">
                <Input id="tf-exitdate" type="datetime-local" value={f.exitDate} onChange={(e) => set("exitDate", e.target.value)} />
              </Field>
            )}
            {accounts.length > 1 && (
              <Field label="Compte" htmlFor="tf-acc">
                <Combobox id="tf-acc" creatable={false} value={f.accountId} onChange={(v) => set("accountId", v)} options={accounts.map((a) => ({ value: a.id, label: a.label }))} />
              </Field>
            )}

            <Field label="Paire" htmlFor="tf-pair">
              <Combobox id="tf-pair" upper required creatable={false} value={f.pair} onChange={(v) => set("pair", v)} placeholder="Choisir une paire" options={data.pairs} />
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


            <Field label="Timeframe" htmlFor="tf-tf">
              <Combobox id="tf-tf" upper value={f.timeframe} onChange={(v) => set("timeframe", v)} placeholder="Choisir" options={TIMEFRAMES} />
            </Field>
            <Field label="Stratégie respectée">
              <label className="flex h-8 cursor-pointer items-center gap-2.5 rounded-md border bg-card px-2.5 text-[13px]">
                <Switch checked={f.followedStrategy} onCheckedChange={(v) => set("followedStrategy", v)} aria-label="Stratégie respectée" />
                {f.followedStrategy ? "Oui, plan suivi" : <span className="text-loss">Non, hors plan</span>}
              </label>
            </Field>

            <Field label="Confluences" className="sm:col-span-2">
              <ConfluencePicker trader={formTrader} value={f.confluences} onChange={(v) => set("confluences", v)} />
            </Field>


            {!isOpen && (
            <>
            <Field label="RR (résultat en R)" htmlFor="tf-r">
              <Combobox id="tf-r" required value={f.r} onChange={(v) => set("r", v.replace(",", "."))} placeholder="Choisir le R" options={["-1", "-0.5", "0", "0.5", "1", "1.5", "2", "2.5", "3", "4", "5"].map((x) => ({ value: x, label: `${Number(x) > 0 ? "+" : ""}${x.replace(".", ",")} R` }))} />
            </Field>
            <Field label="Sortie" htmlFor="tf-exit">
              <Combobox id="tf-exit" creatable={false} value={f.exit} onChange={(v) => set("exit", v as ExitType | "")} placeholder="—" options={[{ value: "", label: "—" }, ...(Object.keys(EXIT_LABELS) as ExitType[]).map((x) => ({ value: x, label: EXIT_LABELS[x] }))]} />
            </Field>
            <Field label={`Net P&L (${data.currency})`} htmlFor="tf-pnl" hint={oneR > 0 ? `1R ≈ ${money(oneR, data.currency)}` : undefined}>
              <Input
                id="tf-pnl"
                inputMode="decimal"
                placeholder={
                  f.r && oneR > 0
                    ? `auto : ${money(num(f.r) * oneR, data.currency, { sign: true })}`
                    : "ex : 420 ou -200"
                }
                value={f.pnl}
                onChange={(e) => set("pnl", e.target.value)}
                className={cn("tabular font-medium", pnlNum > 0 && "text-gain", pnlNum < 0 && "text-loss")}
              />
            </Field>
            <Field
              label="Commission"
              htmlFor="tf-com"
              hint="info, non déduite"
            >
              <Input id="tf-com" inputMode="decimal" placeholder="ex : 7" value={f.commission} onChange={(e) => set("commission", e.target.value)} className="tabular" />
            </Field>
            <Field label="Swaps" htmlFor="tf-swap" hint="info, non déduits">
              <Input id="tf-swap" inputMode="decimal" placeholder="ex : -2" value={f.swap} onChange={(e) => set("swap", e.target.value)} className="tabular" />
            </Field>
            </>
            )}

            <Field label="Note d'exécution" className={isOpen ? "hidden" : undefined}>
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

            <div className="space-y-3 rounded-lg border p-4 sm:col-span-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Analyse du trade</p>
              <AnalysisTemplate value={analysis ?? emptyAnalysis(f.pair)} onChange={setAnalysis} />
            </div>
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
