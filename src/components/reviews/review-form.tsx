"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Panel } from "@/components/ui/panel";
import { Switch } from "@/components/ui/switch";
import { useTrackRecord } from "@/lib/data/store";
import { fdate } from "@/lib/format";
import type { Review, ReviewPeriod, TraderId } from "@/lib/types";
import { cn } from "@/lib/utils";

const MOODS = [
  { v: 1, e: "😣", l: "Difficile" },
  { v: 2, e: "😕", l: "Tendu" },
  { v: 3, e: "😐", l: "Neutre" },
  { v: 4, e: "🙂", l: "Serein" },
  { v: 5, e: "😎", l: "Excellent" },
];

export function ReviewForm({
  traderId,
  period,
  periodKey,
  existing,
}: {
  traderId: TraderId;
  period: ReviewPeriod;
  periodKey: string;
  existing: Review | undefined;
}) {
  const { data, upsertReview, deleteReview } = useTrackRecord();
  const trader = data.traders.find((t) => t.id === traderId)!;
  const rules = trader.rules;
  const empty = () => ({
    whatWorked: "",
    mistakes: "",
    rules: Object.fromEntries(rules.map((r) => [r, false])) as Record<string, boolean>,
    mentalState: 3,
    nextPlan: "",
  });
  const [f, setF] = useState(empty);

  useEffect(() => {
    setF(
      existing
        ? {
            whatWorked: existing.whatWorked,
            mistakes: existing.mistakes,
            rules: { ...Object.fromEntries(rules.map((r) => [r, false])), ...existing.rules },
            mentalState: existing.mentalState,
            nextPlan: existing.nextPlan,
          }
        : empty(),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [existing, traderId, period, periodKey]);

  const respected = rules.filter((r) => f.rules[r]).length;

  return (
    <Panel
      title={`Bilan de ${trader.name}`}
      subtitle={existing ? `Modifié le ${fdate(existing.updatedAt, "d MMM à HH:mm")}` : "Pas encore rempli"}
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          upsertReview({ traderId, period, periodKey, ...f });
        }}
      >
        <div className="space-y-1.5">
          <Label htmlFor="rv-ok">Ce qui a marché</Label>
          <Textarea id="rv-ok" rows={3} value={f.whatWorked} onChange={(e) => setF({ ...f, whatWorked: e.target.value })} placeholder="Setups bien exécutés, bonnes décisions…" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="rv-ko">Erreurs</Label>
          <Textarea id="rv-ko" rows={3} value={f.mistakes} onChange={(e) => setF({ ...f, mistakes: e.target.value })} placeholder="Ce que je ne referai pas…" />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between">
            <Label>Règles respectées</Label>
            <span className="tabular text-[11px] text-muted-foreground">
              {respected}/{rules.length}
            </span>
          </div>
          <div className="divide-y rounded-lg border bg-card">
            {rules.length === 0 && (
              <p className="px-3 py-2.5 text-[13px] text-muted-foreground">Aucune règle. Ajoute-les dans Paramètres.</p>
            )}
            {rules.map((rule) => (
              <label key={rule} className="flex cursor-pointer items-center justify-between gap-3 px-3 py-2.5 text-[13px]">
                {rule}
                <Switch checked={!!f.rules[rule]} onCheckedChange={(v) => setF({ ...f, rules: { ...f.rules, [rule]: v } })} />
              </label>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label>État mental</Label>
          <div role="radiogroup" aria-label="État mental" className="grid grid-cols-5 gap-1.5">
            {MOODS.map((m) => (
              <button
                key={m.v}
                type="button"
                role="radio"
                aria-checked={f.mentalState === m.v}
                onClick={() => setF({ ...f, mentalState: m.v })}
                className={cn(
                  "flex flex-col items-center gap-0.5 rounded-lg border py-2 transition-[background-color,border-color,transform] duration-150 active:scale-95",
                  f.mentalState === m.v ? "border-primary/40 bg-primary/10" : "hover:bg-accent/60",
                )}
              >
                <span className="text-lg leading-none">{m.e}</span>
                <span className="text-[10px] text-muted-foreground">{m.l}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="rv-plan">Plan pour la suite</Label>
          <Textarea id="rv-plan" rows={2} value={f.nextPlan} onChange={(e) => setF({ ...f, nextPlan: e.target.value })} placeholder="Objectif, focus, limite de risque…" />
        </div>

        <div className="flex justify-between gap-2 pt-1">
          {existing ? (
            <Button
              type="button"
              variant="ghost"
              className="text-loss hover:bg-loss/10 hover:text-loss"
              onClick={() => confirm("Supprimer ce bilan ?") && deleteReview(existing.id)}
            >
              Supprimer
            </Button>
          ) : (
            <span />
          )}
          <Button type="submit">Enregistrer le bilan</Button>
        </div>
      </form>
    </Panel>
  );
}
