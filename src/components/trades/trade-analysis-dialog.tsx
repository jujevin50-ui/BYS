"use client";

import { ArrowRight, Plus, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useTrackRecord } from "@/lib/data/store";
import type { AnalysisBlock, Trade, TradeAnalysis } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ScreenshotDrop } from "./screenshot-drop";

/** Devises d'une paire : EURGBP → [EUR, GBP], XAUUSD → [XAU, USD] */
export function pairCurrencies(pair: string) {
  const p = pair.replace(/[^A-Z]/gi, "").toUpperCase();
  return p.length >= 6 ? [p.slice(0, 3), p.slice(3, 6)] : [p];
}

const block = (): AnalysisBlock => ({ points: [""] });

export function emptyAnalysis(pair: string): TradeAnalysis {
  return {
    fundamental: Object.fromEntries(pairCurrencies(pair).map((c) => [c, [""]])),
    htf: block(),
    ltf: block(),
    entry: block(),
    management: [""],
  };
}

/** Nombre de points remplis (pour afficher l'avancement) */
export function analysisFilled(a?: TradeAnalysis) {
  if (!a) return 0;
  const all = [...a.htf.points, ...a.ltf.points, ...a.entry.points, ...a.management];
  return all.filter((x) => x.trim()).length + [a.htf, a.ltf, a.entry, a.close ?? { points: [] }].filter((b) => b.screenshot).length + (a.cover ? 1 : 0);
}

function Section({ title, tone, children }: { title: string; tone: "blue" | "violet"; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h3
        className={cn(
          "rounded-md px-2 py-1 text-[15px] font-bold uppercase tracking-tight",
          tone === "blue" ? "bg-sky-500/15 text-sky-800 dark:text-sky-200" : "bg-violet-500/15 text-violet-800 dark:text-violet-200",
        )}
      >
        {title} :
      </h3>
      <div className="space-y-3 border-t pt-3">{children}</div>
    </section>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return <p className="text-[13px] font-semibold italic">{children} :</p>;
}

/** Liste de points « → » : un champ par défaut, « + » ou Entrée en ajoute. Les champs vides en fin de liste sont masqués. */
function Points({ value, onChange, placeholder }: { value: string[]; onChange: (v: string[]) => void; placeholder?: string }) {
  const [min, setMin] = useState(1);
  const lastFilled = value.reduce((acc, x, i) => (x.trim() ? i : acc), -1);
  const n = Math.min(value.length, Math.max(lastFilled + 1, min, 1));
  const shown = value.slice(0, n);
  const set = (i: number, v: string) => onChange(value.map((x, j) => (j === i ? v : x)));
  const add = () => {
    if (n >= value.length) onChange([...value, ""]);
    setMin(n + 1);
  };
  return (
    <ul className="space-y-1">
      {shown.map((p, i) => (
        <li key={i} className="group flex items-center gap-2">
          <ArrowRight className="size-3.5 shrink-0 text-muted-foreground" strokeWidth={2} />
          <input
            value={p}
            placeholder={placeholder ?? "Écrire…"}
            onChange={(e) => set(i, e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                const next = [...value.slice(0, i + 1), "", ...value.slice(i + 1)];
                onChange(next);
                setMin(n + 1);
                requestAnimationFrame(() => {
                  const inputs = (e.target as HTMLElement).closest("ul")?.querySelectorAll("input");
                  (inputs?.[i + 1] as HTMLInputElement | undefined)?.focus();
                });
              }
              if (e.key === "Backspace" && !p && value.length > 1) {
                e.preventDefault();
                onChange(value.filter((_, j) => j !== i));
                setMin(Math.max(1, n - 1));
              }
            }}
            className="h-8 min-w-0 flex-1 rounded-md border border-input bg-card px-2.5 text-[13px] outline-none transition-colors placeholder:text-muted-foreground/50 hover:border-foreground/20 focus:border-ring focus:ring-2 focus:ring-ring/20"
          />
          {n > 1 && (
            <button type="button" aria-label="Retirer" onClick={() => { onChange(value.filter((_, j) => j !== i)); setMin(Math.max(1, n - 1)); }} className="rounded p-0.5 text-muted-foreground opacity-0 hover:text-foreground group-hover:opacity-100">
              <X className="size-3" />
            </button>
          )}
        </li>
      ))}
      <li>
        <button type="button" onClick={add} className="ml-5 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground hover:bg-accent hover:text-foreground">
          <Plus className="size-3" /> Ajouter un point
        </button>
      </li>
    </ul>
  );
}

function Block({ label, value, onChange, noShots }: { label?: string; value: AnalysisBlock; onChange: (b: AnalysisBlock) => void; noShots?: boolean }) {
  return (
    <div className="space-y-2">
      {label && <Label>{label}</Label>}
      <Points value={value.points} onChange={(points) => onChange({ ...value, points })} />
      {!noShots && (
        <div className="rounded-lg bg-muted/60 p-3">
          <p className="mb-2 text-[12px] font-medium italic underline">Screenshot :</p>
          <ScreenshotDrop value={value.screenshot} onChange={(screenshot) => onChange({ ...value, screenshot })} />
        </div>
      )}
    </div>
  );
}

/** Actions de gestion fréquentes, insérées en un clic */
const MGMT_ACTIONS = ["SL au BE", "Partiel", "Trail stop", "SL remonté", "Ajout de position", "TP déplacé", "Sortie manuelle"];

/**
 * Management en timeline : chaque étape (M1, M2…) a son action, sa note et sa capture.
 * Les étapes vides se suppriment, les actions rapides pré-remplissent le texte.
 */
function ManagementEditor({ value: a, onChange: setA, noShots }: { value: TradeAnalysis; onChange: (a: TradeAnalysis) => void; noShots?: boolean }) {
  // Une seule étape proposée par défaut : on masque les étapes vides en trop (anciens modèles à 3 lignes)
  const all = a.management.length ? a.management : [""];
  let n = all.length;
  while (n > 1 && !all[n - 1].trim() && !a.managementShots?.[n - 1]) n--;
  const steps = all.slice(0, n);
  const shots = (a.managementShots ?? []).slice(0, n);
  const setStep = (i: number, text: string) => setA({ ...a, management: steps.map((x, j) => (j === i ? text : x)), managementShots: shots });
  const setShot = (i: number, shot?: string) => {
    const next = [...shots];
    next[i] = shot;
    setA({ ...a, management: steps, managementShots: next });
  };
  const add = () => setA({ ...a, management: [...steps, ""], managementShots: shots });
  const remove = (i: number) =>
    setA({ ...a, management: steps.filter((_, j) => j !== i), managementShots: shots.filter((_, j) => j !== i) });
  const pick = (i: number, action: string) => {
    const cur = steps[i].trim();
    if (!cur) return setStep(i, action);
    if (cur.toLowerCase().startsWith(action.toLowerCase())) return;
    setStep(i, `${action} · ${cur}`);
  };

  return (
    <div className="space-y-0">
      <ol className="relative">
        {steps.map((m, i) => (
          <li key={i} className="relative pb-5 pl-9 last:pb-3">
            {/* Ligne de la timeline */}
            {i < steps.length - 1 && <span aria-hidden className="absolute bottom-0 left-[11px] top-7 w-px bg-violet-500/25" />}
            <span className="absolute left-0 top-0.5 flex size-6 items-center justify-center rounded-full bg-violet-500/15 text-[11px] font-bold text-violet-700 ring-4 ring-background dark:text-violet-200">
              M{i + 1}
            </span>
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <input
                  value={m}
                  placeholder="Ce que tu as fait (ex : SL au BE après cassure)"
                  onChange={(e) => setStep(i, e.target.value)}
                  className="h-8 min-w-0 flex-1 rounded-md border bg-card px-2.5 text-[13px] outline-none placeholder:text-muted-foreground/60 focus:ring-2 focus:ring-ring/30"
                />
                <button
                  type="button"
                  aria-label={`Supprimer M${i + 1}`}
                  onClick={() => remove(i)}
                  className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-loss/10 hover:text-loss"
                >
                  <X className="size-3.5" />
                </button>
              </div>
              <div className="flex flex-wrap gap-1">
                {MGMT_ACTIONS.map((act) => {
                  const on = m.toLowerCase().startsWith(act.toLowerCase());
                  return (
                    <button
                      key={act}
                      type="button"
                      onClick={() => pick(i, act)}
                      className={cn(
                        "rounded-full border px-2 py-0.5 text-[11px] transition-colors",
                        on ? "border-violet-500/40 bg-violet-500/15 text-violet-800 dark:text-violet-200" : "text-muted-foreground hover:border-foreground/20 hover:text-foreground",
                      )}
                    >
                      {act}
                    </button>
                  );
                })}
              </div>
              {!noShots && <ScreenshotDrop value={shots[i]} onChange={(shot) => setShot(i, shot)} />}
            </div>
          </li>
        ))}
      </ol>
      <button
        type="button"
        onClick={add}
        className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed py-2 text-[12px] font-medium text-muted-foreground transition-colors hover:border-violet-500/40 hover:bg-violet-500/5 hover:text-violet-700 dark:hover:text-violet-200"
      >
        <Plus className="size-3.5" /> Ajouter un management (M{steps.length + 1})
      </button>
    </div>
  );
}

/** Le modèle à 4 blocs (fondamental, technique, entrée, management), réutilisé par les trades et les fiches du Desk. */
/** `preTrade` : analyse avant d'entrer (Desk) → capture + HTF/LTF seulement ; Entry/Management/Close reviennent une fois le setup en cours. */
export function AnalysisTemplate({ value: a, onChange: setA, noShots, preTrade }: { value: TradeAnalysis; onChange: (a: TradeAnalysis) => void; noShots?: boolean; preTrade?: boolean }) {
  const close = a.close ?? { points: [] };
  return (
    <div className="space-y-8">
      {/* Capture principale */}
      {!noShots && <ScreenshotDrop value={a.cover} onChange={(cover) => setA({ ...a, cover })} />}

      <Section title="Technical analysis" tone="violet">
        <Block noShots label="HTF" value={a.htf} onChange={(htf) => setA({ ...a, htf })} />
        <div className="border-t pt-3">
          <Block noShots label="LTF" value={a.ltf} onChange={(ltf) => setA({ ...a, ltf })} />
        </div>
      </Section>

      {!preTrade && (
        <Section title="Entry" tone="blue">
          <Block noShots={noShots} value={a.entry} onChange={(entry) => setA({ ...a, entry })} />
        </Section>
      )}

      {!preTrade && (
        <Section title="Management" tone="violet">
          <ManagementEditor value={a} onChange={setA} noShots={noShots} />
        </Section>
      )}

      {!noShots && !preTrade && <Section title="Close" tone="blue">
        <div className="rounded-lg bg-muted/60 p-3">
          <p className="mb-2 text-[12px] font-medium italic underline">Screenshot :</p>
          <ScreenshotDrop value={close.screenshot} onChange={(screenshot) => setA({ ...a, close: { ...close, screenshot } })} />
        </div>
      </Section>}
    </div>
  );
}

/** Lecture seule de l'analyse : seuls les points remplis sont affichés. */
export function AnalysisView({ value }: { value?: TradeAnalysis }) {
  const a = value ?? emptyAnalysis("");
  const list = (pts: string[]) => {
    const filled = pts.filter((x) => x.trim());
    return filled.length ? (
      <ul className="space-y-1">
        {filled.map((x, i) => (
          <li key={i} className="flex items-start gap-2 text-[13px] leading-relaxed">
            <ArrowRight className="mt-[3px] size-3.5 shrink-0 text-muted-foreground" strokeWidth={2} />
            <span className="whitespace-pre-wrap">{x}</span>
          </li>
        ))}
      </ul>
    ) : (
      <p className="text-[12.5px] text-muted-foreground/70">—</p>
    );
  };
  const mgmt = a.management.map((m, i) => ({ m, i })).filter((x) => x.m.trim());
  return (
    <div className="space-y-6">
      <Section title="Technical analysis" tone="violet">
        <div className="space-y-1.5">
          <Label>HTF</Label>
          {list(a.htf.points)}
        </div>
        <div className="space-y-1.5 border-t pt-3">
          <Label>LTF</Label>
          {list(a.ltf.points)}
        </div>
      </Section>
      <div className="grid gap-x-8 gap-y-6 md:grid-cols-2">
        <Section title="Entry" tone="blue">
          {list(a.entry.points)}
        </Section>
        <Section title="Management" tone="violet">
          {mgmt.length ? (
            <ol>
              {mgmt.map(({ m, i }, k) => (
                <li key={i} className="relative pb-3 pl-9 last:pb-0">
                  {k < mgmt.length - 1 && <span aria-hidden className="absolute bottom-0 left-[11px] top-7 w-px bg-violet-500/25" />}
                  <span className="absolute left-0 top-0 flex size-6 items-center justify-center rounded-full bg-violet-500/15 text-[11px] font-bold text-violet-700 dark:text-violet-200">
                    M{i + 1}
                  </span>
                  <p className="pt-0.5 text-[13px] leading-relaxed">{m}</p>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-[12.5px] text-muted-foreground/70">—</p>
          )}
        </Section>
      </div>
    </div>
  );
}

/** Fiche d'analyse détaillée d'un trade, en 4 blocs comme un template Notion. */
export function TradeAnalysisDialog({ trade, open, onOpenChange }: { trade: Trade; open: boolean; onOpenChange: (o: boolean) => void }) {
  const { updateTrade } = useTrackRecord();
  const [a, setA] = useState<TradeAnalysis>(() => trade.analysis ?? emptyAnalysis(trade.pair));

  useEffect(() => {
    if (!open) return;
    const base = trade.analysis ?? emptyAnalysis(trade.pair);
    // ajoute les devises de la paire si elles manquent
    for (const c of pairCurrencies(trade.pair)) if (!base.fundamental[c]) base.fundamental = { ...base.fundamental, [c]: [""] };
    setA(base);
  }, [open, trade.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = () => {
    updateTrade(trade.id, { analysis: a });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl">
        <DialogHeader>
          <DialogTitle>Analyse · {trade.pair}</DialogTitle>
          <DialogDescription>Capture, analyse technique, entrée, management et clôture.</DialogDescription>
        </DialogHeader>

        <AnalysisTemplate value={a} onChange={setA} />

        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Annuler
          </Button>
          <Button onClick={save}>Enregistrer l&apos;analyse</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
