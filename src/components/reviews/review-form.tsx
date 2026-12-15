"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Panel } from "@/components/ui/panel";
import { Switch } from "@/components/ui/switch";
import { useTrackRecord } from "@/lib/data/store";
import { fdate, money, pct, pnlClass, rMultiple } from "@/lib/format";
import { accountsOf } from "@/lib/accounts";
import { dateFromPeriodKey, inRange, periodBounds } from "@/lib/periods";
import { ScreenshotDrop } from "@/components/trades/screenshot-drop";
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
    tradeNotes: {} as Record<string, string>,
    tradeShots: {} as Record<string, string>,
    secondaryGoals: "",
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
            tradeNotes: existing.tradeNotes ?? {},
            tradeShots: existing.tradeShots ?? {},
            secondaryGoals: existing.secondaryGoals ?? "",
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

  // Revue de la semaine : rapport hebdomadaire trade par trade
  if (period === "week")
    return (
      <WeeklyReport
        traderId={traderId}
        periodKey={periodKey}
        f={f}
        setF={setF}
        existing={existing}
        footer={footer}
        onSave={() => upsertReview({ traderId, period, periodKey, ...f })}
      />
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

type FormValue = ReturnType<typeof emptyShape>;
function emptyShape() {
  return {
    whatWorked: "",
    mistakes: "",
    rules: {} as Record<string, boolean>,
    mentalState: 3,
    nextPlan: "",
    discipline: 0,
    emotions: [] as string[],
    tradeNotes: {} as Record<string, string>,
    tradeShots: {} as Record<string, string>,
    secondaryGoals: "",
  };
}

function H({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <h3 className="flex items-center gap-2 border-b pb-2 text-[14px] font-semibold">
      <span className="flex size-5 items-center justify-center rounded-md bg-foreground text-[11px] font-bold text-background">{n}</span>
      {children}
    </h3>
  );
}

/** Rapport hebdomadaire : KPIs, synthèse, analyse de chaque trade, bilan, objectifs. */
function WeeklyReport({
  traderId,
  periodKey,
  f,
  setF,
  existing,
  footer,
  onSave,
}: {
  traderId: TraderId;
  periodKey: string;
  f: FormValue;
  setF: (v: FormValue) => void;
  existing: Review | undefined;
  footer: React.ReactNode;
  onSave: () => void;
}) {
  const { data } = useTrackRecord();
  const trader = data.traders.find((t) => t.id === traderId)!;
  const bounds = periodBounds("week", dateFromPeriodKey("week", periodKey));
  const trades = data.trades
    .filter((t) => t.traderId === traderId && inRange(t.date, bounds))
    .sort((a, b) => a.date.localeCompare(b.date));
  const net = trades.reduce((s, t) => s + t.pnl, 0);
  const wins = trades.filter((t) => t.pnl > 0).length;
  const losses = trades.filter((t) => t.pnl < 0).length;
  const followed = trades.filter((t) => t.followedStrategy !== false).length;
  const accounts = accountsOf(trader);
  const c = data.currency;
  const kpis = [
    { l: "Résultat net", v: money(net, c, { sign: true }), tone: net },
    { l: "Trades", v: String(trades.length) },
    { l: "Win rate", v: trades.length ? pct(wins / trades.length, 0) : "—" },
    { l: "Stratégie", v: trades.length ? pct(followed / trades.length, 0) : "—" },
  ];

  return (
    <form
      className="space-y-7"
      onSubmit={(e) => {
        e.preventDefault();
        onSave();
      }}
    >
      <div>
        <p className="text-[12px] text-muted-foreground">
          {fdate(bounds.from.toISOString(), "d MMM yyyy")} – {fdate(bounds.to.toISOString(), "d MMM yyyy")} · {trader.name}
          {existing && <> · modifié le {fdate(existing.updatedAt, "d MMM à HH:mm")}</>}
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {kpis.map((k) => (
            <div key={k.l} className="rounded-xl border bg-muted/40 p-3.5">
              <p className="text-[10.5px] font-medium uppercase tracking-wider text-muted-foreground">{k.l}</p>
              <p className={cn("mt-1 tabular text-[19px] font-bold tracking-tight", k.tone !== undefined && pnlClass(k.tone))}>{k.v}</p>
            </div>
          ))}
        </div>
      </div>

      <section className="space-y-3">
        <H n={1}>Synthèse de la période</H>
        <div className="flex flex-wrap gap-2 text-[13px]">
          <span className="rounded-lg bg-gain/10 px-3 py-1.5 text-gain">
            Trades gagnants : <b className="tabular">{wins}</b>
          </span>
          <span className="rounded-lg bg-loss/10 px-3 py-1.5 text-loss">
            Trades perdants : <b className="tabular">{losses}</b>
          </span>
          {trades.length - wins - losses > 0 && (
            <span className="rounded-lg bg-muted px-3 py-1.5 text-muted-foreground">
              Break-even : <b className="tabular">{trades.length - wins - losses}</b>
            </span>
          )}
        </div>
      </section>

      <section className="space-y-4">
        <H n={2}>Analyse des trades</H>
        {trades.length === 0 && <p className="text-[13px] text-muted-foreground">Aucun trade cette semaine.</p>}
        {trades.map((t, i) => {
          const shot = t.analysis?.cover ?? t.screenshot;
          const acc = accounts.find((a) => a.id === (t.accountId ?? "main"));
          const note = f.tradeNotes[t.id] ?? t.notes ?? "";
          return (
            <article key={t.id} className="space-y-3 rounded-xl border p-4">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="text-[13px] font-bold">Trade {i + 1}</span>
                <span className="text-[13px] font-semibold">{t.pair}</span>
                <span className={cn("tabular text-[13px] font-semibold", pnlClass(t.pnl))}>{money(t.pnl, c, { sign: true })}</span>
                <span className="text-[12px] text-muted-foreground">{fdate(t.date, "EEE d MMM · HH:mm")}</span>
              </div>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-[12.5px] sm:grid-cols-3">
                <div>
                  <dt className="inline text-muted-foreground">Compte : </dt>
                  <dd className="inline font-medium">{acc?.label ?? "—"}</dd>
                </div>
                <div>
                  <dt className="inline text-muted-foreground">Stratégie respectée : </dt>
                  <dd className={cn("inline font-medium", t.followedStrategy === false ? "text-loss" : "text-gain")}>
                    {t.followedStrategy === false ? "non" : "oui"}
                  </dd>
                </div>
                <div>
                  <dt className="inline text-muted-foreground">RR : </dt>
                  <dd className={cn("inline font-medium tabular", pnlClass(t.r))}>{rMultiple(t.r)}</dd>
                </div>
              </dl>
              <div className="space-y-1.5">
                <Label htmlFor={`wr-${t.id}`}>Note</Label>
                <Textarea
                  id={`wr-${t.id}`}
                  rows={2}
                  value={note}
                  onChange={(e) => setF({ ...f, tradeNotes: { ...f.tradeNotes, [t.id]: e.target.value } })}
                />
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Avant · entrée</p>
                  {shot ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={shot} alt={`Capture ${t.pair}`} className="w-full rounded-lg border object-contain" />
                  ) : (
                    <div className="flex h-32 items-center justify-center rounded-lg border border-dashed text-[12px] text-muted-foreground">Pas de capture sur le trade</div>
                  )}
                </div>
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Après · revue</p>
                  <ScreenshotDrop
                    value={f.tradeShots[t.id]}
                    onChange={(v) => {
                      const next = { ...f.tradeShots };
                      if (v) next[t.id] = v;
                      else delete next[t.id];
                      setF({ ...f, tradeShots: next });
                    }}
                  />
                </div>
              </div>
            </article>
          );
        })}
      </section>

      <section className="space-y-3">
        <H n={3}>Bilan de la période</H>
        <Textarea rows={3} value={f.whatWorked} onChange={(e) => setF({ ...f, whatWorked: e.target.value })} aria-label="Bilan de la période" />
      </section>

      <section className="space-y-3">
        <H n={4}>Objectifs</H>
        <div className="space-y-1.5">
          <Label htmlFor="wr-main">Objectif principal</Label>
          <Textarea id="wr-main" rows={2} value={f.nextPlan} onChange={(e) => setF({ ...f, nextPlan: e.target.value })} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="wr-sec">Objectifs secondaires</Label>
          <Textarea id="wr-sec" rows={2} value={f.secondaryGoals} onChange={(e) => setF({ ...f, secondaryGoals: e.target.value })} />
        </div>
      </section>

      {footer}
    </form>
  );
}
