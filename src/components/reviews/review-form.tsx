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

const DISCIPLINE = [
  { v: 1, l: "Aucune", on: "border-loss/40 bg-loss/10 text-loss" },
  { v: 2, l: "Faible", on: "border-loss/30 bg-loss/[0.07] text-loss" },
  { v: 3, l: "Moyenne", on: "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300" },
  { v: 4, l: "Bonne", on: "border-gain/30 bg-gain/[0.07] text-gain" },
  { v: 5, l: "Parfaite", on: "border-gain/40 bg-gain/10 text-gain" },
];

const EMOTIONS: { l: string; e: string; tone: "good" | "bad" | "neutral" }[] = [
  { l: "Calme", e: "😌", tone: "good" },
  { l: "Confiant", e: "💪", tone: "good" },
  { l: "Concentré", e: "🎯", tone: "good" },
  { l: "Patient", e: "⏳", tone: "good" },
  { l: "Motivé", e: "🔥", tone: "good" },
  { l: "Stressé", e: "😰", tone: "bad" },
  { l: "Impatient", e: "😤", tone: "bad" },
  { l: "FOMO", e: "🏃", tone: "bad" },
  { l: "Frustré", e: "😠", tone: "bad" },
  { l: "Revanche", e: "⚔️", tone: "bad" },
  { l: "Euphorique", e: "🤑", tone: "bad" },
  { l: "Peur", e: "😨", tone: "bad" },
  { l: "Hésitant", e: "🤔", tone: "neutral" },
  { l: "Fatigué", e: "😴", tone: "neutral" },
];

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
    discipline: 0,
    emotions: [] as string[],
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
            discipline: existing.discipline ?? 0,
            emotions: existing.emotions ?? [],
          }
        : empty(),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [existing, traderId, period, periodKey]);

  const respected = rules.filter((r) => f.rules[r]).length;
  const [custom, setCustom] = useState("");
  const toggleEmotion = (e: string) =>
    setF({ ...f, emotions: f.emotions.includes(e) ? f.emotions.filter((x) => x !== e) : [...f.emotions, e] });
  const extraEmotions = f.emotions.filter((e) => !EMOTIONS.some((x) => x.l === e));

  const footer = (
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
  );

  // Bilan du jour : ce que j'ai fait, discipline /5, émotions
  if (period === "day")
    return (
      <Panel
        title={`Bilan du jour · ${trader.name}`}
        subtitle={existing ? `Modifié le ${fdate(existing.updatedAt, "d MMM à HH:mm")}` : "Pas encore rempli"}
      >
        <form
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            upsertReview({ traderId, period, periodKey, ...f });
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="rv-day">Ce que j&apos;ai fait aujourd&apos;hui</Label>
            <Textarea id="rv-day" rows={6} value={f.whatWorked} onChange={(e) => setF({ ...f, whatWorked: e.target.value })} />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between">
              <Label>Discipline</Label>
              <span className="tabular text-[12px] font-semibold">{f.discipline ? `${f.discipline}/5` : "—"}</span>
            </div>
            <div role="radiogroup" aria-label="Discipline sur 5" className="grid grid-cols-5 gap-1.5">
              {DISCIPLINE.map((d) => {
                const on = f.discipline === d.v;
                return (
                  <button
                    key={d.v}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setF({ ...f, discipline: on ? 0 : d.v })}
                    className={cn(
                      "flex flex-col items-center gap-0.5 rounded-lg border py-2 transition-[background-color,border-color,transform] duration-150 active:scale-95",
                      on ? d.on : "hover:bg-accent/60",
                    )}
                  >
                    <span className="tabular text-[17px] font-bold leading-none">{d.v}</span>
                    <span className="text-[10px] text-muted-foreground">{d.l}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Émotions</Label>
            <div className="flex flex-wrap gap-1.5">
              {[...EMOTIONS, ...extraEmotions.map((l) => ({ l, e: "•", tone: "neutral" as const }))].map((em) => {
                const on = f.emotions.includes(em.l);
                return (
                  <button
                    key={em.l}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleEmotion(em.l)}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[12px] transition-colors active:scale-95",
                      on
                        ? em.tone === "good"
                          ? "border-gain/40 bg-gain/10 text-gain"
                          : em.tone === "bad"
                            ? "border-loss/40 bg-loss/10 text-loss"
                            : "border-foreground/30 bg-foreground/5 text-foreground"
                        : "text-muted-foreground hover:border-foreground/20 hover:text-foreground",
                    )}
                  >
                    <span>{em.e}</span>
                    {em.l}
                  </button>
                );
              })}
              <input
                value={custom}
                onChange={(e) => setCustom(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    const v = custom.trim();
                    if (v && !f.emotions.includes(v)) setF({ ...f, emotions: [...f.emotions, v] });
                    setCustom("");
                  }
                }}
                placeholder="+ autre"
                className="h-[26px] w-24 rounded-full border border-dashed bg-transparent px-2.5 text-[12px] outline-none placeholder:text-muted-foreground focus:w-36 focus:border-solid focus:ring-2 focus:ring-ring/30"
              />
            </div>
          </div>

          {footer}
        </form>
      </Panel>
    );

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

        {footer}
      </form>
    </Panel>
  );
}
