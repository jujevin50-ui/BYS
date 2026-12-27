"use client";

import { HoldButton } from "@/components/ui/hold-button";
import { FileDown } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Panel } from "@/components/ui/panel";
import { Switch } from "@/components/ui/switch";
import { useTrackRecord } from "@/lib/data/store";
import { fdate, money, pct, planClass, pnlClass, rMultiple } from "@/lib/format";
import { accountsOf } from "@/lib/accounts";
import { dateFromPeriodKey, inRange, periodBounds, periodKey as currentPeriodKey } from "@/lib/periods";
import { TimelineField } from "@/components/reviews/timeline-field";
import { ScreenshotDrop } from "@/components/trades/screenshot-drop";
import { cleanTimeline } from "@/lib/timeline";
import type { Review, ReviewPeriod, TimelineEntry, TraderId } from "@/lib/types";
import { cn } from "@/lib/utils";

const DISCIPLINE = [
  { v: 1, l: "Aucune", on: "border-loss/40 bg-loss/10 text-loss" },
  { v: 2, l: "Faible", on: "border-loss/30 bg-loss/[0.07] text-loss" },
  { v: 3, l: "Moyenne", on: "border-warn/40 bg-warn/10 text-warn" },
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
  onSaved,
  readOnly = false,
}: {
  traderId: TraderId;
  period: ReviewPeriod;
  periodKey: string;
  existing: Review | undefined;
  /** Appelé après l'enregistrement (ex. : fermer la fiche et revenir à la liste) */
  onSaved?: () => void;
  /** Mode lecture : le bilan s'affiche sans pouvoir être modifié */
  readOnly?: boolean;
}) {
  const { data, upsertReview: saveReview, deleteReview } = useTrackRecord();
  const upsertReview = (r: Parameters<typeof saveReview>[0]) => {
    saveReview(r);
    onSaved?.();
  };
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
    timeline: [] as TimelineEntry[],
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
            timeline: existing.timeline ?? [],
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

  const footer = readOnly ? null : (
    <div className="flex justify-between gap-2 pt-1">
      {existing ? (
        <HoldButton variant="ghost" className="text-loss hover:bg-loss/10 hover:text-loss" onConfirm={() => deleteReview(existing.id)}>
          Supprimer
        </HoldButton>
      ) : (
        <span />
      )}
      <Button type="submit">Enregistrer le bilan</Button>
    </div>
  );

  // Règles personnelles (Paramètres) : c'est ce que le Desk lit pour dire si le plan est respecté
  const rulesField = (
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
            <Switch className="data-[state=checked]:bg-gain" disabled={readOnly} checked={!!f.rules[rule]} onCheckedChange={(v) => setF({ ...f, rules: { ...f.rules, [rule]: v } })} />
          </label>
        ))}
      </div>
    </div>
  );

  // Revue de la semaine / du mois : rapport trade par trade
  if (period === "week" || period === "month")
    return (
      <WeeklyReport
        period={period}
        traderId={traderId}
        periodKey={periodKey}
        f={f}
        setF={setF}
        existing={existing}
        footer={footer}
        readOnly={readOnly}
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
            upsertReview({ traderId, period, periodKey, ...f, timeline: cleanTimeline(f.timeline) });
          }}
        >
          <TimelineField
            value={f.timeline}
            onChange={(timeline) => setF({ ...f, timeline })}
            isToday={periodKey === currentPeriodKey("day", new Date())}
            readOnly={readOnly}
          />

          <div className="space-y-1.5">
            <Label htmlFor="rv-day">Notes</Label>
            <Textarea readOnly={readOnly} id="rv-day" rows={3} value={f.whatWorked} onChange={(e) => setF({ ...f, whatWorked: e.target.value })} />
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

          {rulesField}

          <div className="space-y-1.5">
            <Label>Émotions</Label>
            <div className="flex flex-wrap gap-1.5">
              {readOnly && f.emotions.length === 0 && <span className="text-[13px] text-muted-foreground">—</span>}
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
                            : "border-info/40 bg-info/10 text-info"
                        : "text-muted-foreground hover:border-foreground/20 hover:text-foreground",
                    )}
                  >
                    {em.l}
                  </button>
                );
              })}
              <input
                data-edit-only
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
          <Textarea readOnly={readOnly} id="rv-ok" rows={3} value={f.whatWorked} onChange={(e) => setF({ ...f, whatWorked: e.target.value })} placeholder="Setups bien exécutés, bonnes décisions…" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="rv-ko">Erreurs</Label>
          <Textarea readOnly={readOnly} id="rv-ko" rows={3} value={f.mistakes} onChange={(e) => setF({ ...f, mistakes: e.target.value })} placeholder="Ce que je ne referai pas…" />
        </div>

        {rulesField}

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
                  f.mentalState === m.v ? "border-info/40 bg-info/10" : "hover:bg-accent/60",
                )}
              >
                <span className="text-[12px] font-medium">{m.l}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="rv-plan">Plan pour la suite</Label>
          <Textarea readOnly={readOnly} id="rv-plan" rows={2} value={f.nextPlan} onChange={(e) => setF({ ...f, nextPlan: e.target.value })} placeholder="Objectif, focus, limite de risque…" />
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
    timeline: [] as TimelineEntry[],
    tradeNotes: {} as Record<string, string>,
    tradeShots: {} as Record<string, string>,
    secondaryGoals: "",
  };
}

function H({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <h3 className="flex items-center gap-2 border-b pb-2 text-[14px] font-semibold">
      <span className="flex size-5 items-center justify-center rounded-md bg-info/15 text-[11px] font-bold text-info">{n}</span>
      {children}
    </h3>
  );
}

/** Rapport hebdomadaire : KPIs, synthèse, analyse de chaque trade, bilan, objectifs. */
function WeeklyReport({
  period,
  traderId,
  periodKey,
  f,
  setF,
  existing,
  footer,
  readOnly,
  onSave,
}: {
  period: "week" | "month";
  traderId: TraderId;
  periodKey: string;
  f: FormValue;
  setF: (v: FormValue) => void;
  existing: Review | undefined;
  footer: React.ReactNode;
  readOnly: boolean;
  onSave: () => void;
}) {
  const { data } = useTrackRecord();
  const trader = data.traders.find((t) => t.id === traderId)!;
  const bounds = periodBounds(period, dateFromPeriodKey(period, periodKey));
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
    { l: "Win rate", v: trades.length ? pct(wins / trades.length, 0) : "—", cls: "text-info" },
    { l: "Stratégie", v: trades.length ? pct(followed / trades.length, 0) : "—", cls: trades.length ? planClass(followed / trades.length) : "" },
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
              <p className={cn("mt-1 tabular text-[19px] font-bold tracking-tight", k.cls, k.tone !== undefined && pnlClass(k.tone))}>{k.v}</p>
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
        {trades.length === 0 && <p className="text-[13px] text-muted-foreground">Aucun trade {period === "week" ? "cette semaine" : "ce mois-ci"}.</p>}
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
                  <dd className={cn("inline font-medium", t.followedStrategy === false ? "text-warn" : "text-gain")}>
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
                  readOnly={readOnly}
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
                  {readOnly ? (
                    f.tradeShots[t.id] ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={f.tradeShots[t.id]} alt={`Revue ${t.pair}`} className="w-full rounded-lg border object-contain" />
                    ) : (
                      <div className="flex h-32 items-center justify-center rounded-lg border border-dashed text-[12px] text-muted-foreground">Pas de capture</div>
                    )
                  ) : (
                  <ScreenshotDrop
                    value={f.tradeShots[t.id]}
                    onChange={(v) => {
                      const next = { ...f.tradeShots };
                      if (v) next[t.id] = v;
                      else delete next[t.id];
                      setF({ ...f, tradeShots: next });
                    }}
                  />
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </section>

      <section className="space-y-3">
        <H n={3}>Bilan de la période</H>
        <Textarea readOnly={readOnly} rows={3} value={f.whatWorked} onChange={(e) => setF({ ...f, whatWorked: e.target.value })} aria-label="Bilan de la période" />
      </section>

      <section className="space-y-3">
        <H n={4}>Objectifs</H>
        <div className="space-y-1.5">
          <Label htmlFor="wr-main">Objectif principal</Label>
          <Textarea readOnly={readOnly} id="wr-main" rows={2} value={f.nextPlan} onChange={(e) => setF({ ...f, nextPlan: e.target.value })} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="wr-sec">Objectifs secondaires</Label>
          <Textarea readOnly={readOnly} id="wr-sec" rows={2} value={f.secondaryGoals} onChange={(e) => setF({ ...f, secondaryGoals: e.target.value })} />
        </div>
      </section>

      <div className="flex justify-end">
        <Button
          type="button"
          variant="secondary"
          onClick={() =>
            exportWeeklyPdf({
              heading: period === "week" ? "Rapport hebdomadaire" : "Rapport mensuel",
              title:
                period === "week"
                  ? `Compte rendu pour la semaine du ${fdate(bounds.from.toISOString(), "d")} au ${fdate(bounds.to.toISOString(), "d MMMM yyyy")}`
                  : `Compte rendu pour le mois de ${fdate(bounds.from.toISOString(), "MMMM yyyy")}`,
              range: `${fdate(bounds.from.toISOString(), "d MMM yyyy")} – ${fdate(bounds.to.toISOString(), "d MMM yyyy")}`,
              trader: trader.name,
              kpis,
              wins,
              losses,
              be: trades.length - wins - losses,
              trades: trades.map((t, i) => ({
                n: i + 1,
                pair: t.pair,
                pnl: money(t.pnl, c, { sign: true }),
                positive: t.pnl >= 0,
                date: fdate(t.date, "EEEE d MMM · HH:mm"),
                account: accounts.find((a) => a.id === (t.accountId ?? "main"))?.label ?? "—",
                followed: t.followedStrategy !== false,
                rr: rMultiple(t.r),
                note: f.tradeNotes[t.id] ?? t.notes ?? "",
                before: t.analysis?.cover ?? t.screenshot,
                after: f.tradeShots[t.id],
              })),
              summary: f.whatWorked,
              mainGoal: f.nextPlan,
              secondaryGoals: f.secondaryGoals,
            })
          }
        >
          <FileDown /> Exporter en PDF
        </Button>
      </div>

      {footer}
    </form>
  );
}

const esc = (v: string) => v.replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]!);
const txt = (v: string) => (v.trim() ? esc(v).replace(/\n/g, "<br>") : "/");

/** Rapport hebdo en PDF : page imprimable (Enregistrer au format PDF) dans un cadre caché. */
function exportWeeklyPdf(r: {
  heading: string;
  title: string;
  range: string;
  trader: string;
  kpis: { l: string; v: string; tone?: number }[];
  wins: number;
  losses: number;
  be: number;
  trades: { n: number; pair: string; pnl: string; positive: boolean; date: string; account: string; followed: boolean; rr: string; note: string; before?: string; after?: string }[];
  summary: string;
  mainGoal: string;
  secondaryGoals: string;
}) {
  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${esc(r.title)}</title><style>
  @page{size:A4;margin:16mm 14mm}
  *{box-sizing:border-box}body{font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#111;font-size:12px;line-height:1.5;margin:0}
  h1{font-size:24px;margin:0 0 2px}.sub{color:#666;margin:0 0 14px}hr{border:0;border-top:1px solid #ddd;margin:14px 0 18px}
  .kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:18px}.kpi{border:1px solid #e3e3e3;background:#f7f7f8;border-radius:10px;padding:12px 14px}
  .kpi small{display:block;font-size:9.5px;letter-spacing:.06em;text-transform:uppercase;color:#777}.kpi b{font-size:17px}
  h2{font-size:14px;margin:20px 0 8px}h3{font-size:12.5px;margin:14px 0 4px}.ind{padding-left:12px}.ind p{margin:2px 0}
  .g{color:#0a7d4f}.l{color:#c62840}.shots{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:8px}.shots img{width:100%;border-radius:6px;border:1px solid #ddd}
  .shots small{display:block;font-size:9px;letter-spacing:.06em;text-transform:uppercase;color:#888;margin-bottom:3px}
  .trade{break-inside:avoid;margin-bottom:14px}
  </style></head><body>
  <h1>${esc(r.heading)}</h1><p class="sub">${esc(r.range)} · ${esc(r.trader)}</p><hr>
  <div class="kpis">${r.kpis.map((k) => `<div class="kpi"><small>${esc(k.l)}</small><b class="${k.tone === undefined ? "" : k.tone >= 0 ? "g" : "l"}">${esc(k.v)}</b></div>`).join("")}</div>
  <h2>1 - Synthèse de la période</h2><div class="ind"><p>Trades gagnants : ${r.wins}</p><p>Trades perdants : ${r.losses}</p>${r.be ? `<p>Break-even : ${r.be}</p>` : ""}</div>
  <h2>2 - Analyse des trades</h2>${r.trades.length ? "" : '<div class="ind"><p>Aucun trade sur la période.</p></div>'}
  ${r.trades
    .map(
      (t) => `<div class="trade"><h3>Trade ${t.n}</h3><div class="ind">
      <p>Paire : <b>${esc(t.pair)}</b> &nbsp; <b class="${t.positive ? "g" : "l"}">${esc(t.pnl)}</b> &nbsp; <span style="color:#777">${esc(t.date)}</span></p>
      <p>Compte : ${esc(t.account)}</p><p>Stratégie respectée : ${t.followed ? "oui" : "non"} &nbsp;·&nbsp; RR : ${esc(t.rr)}</p>
      <p>Note : ${txt(t.note)}</p>
      ${t.before || t.after ? `<div class="shots">${t.before ? `<div><small>Avant · entrée</small><img src="${t.before}"></div>` : "<div></div>"}${t.after ? `<div><small>Après · revue</small><img src="${t.after}"></div>` : ""}</div>` : ""}
      </div></div>`,
    )
    .join("")}
  <h2>3 - Bilan de la période</h2><div class="ind"><p>${txt(r.summary)}</p></div>
  <h2>4 - Objectifs</h2><div class="ind"><p><b>Objectif principal :</b></p><p>${txt(r.mainGoal)}</p><p style="margin-top:8px"><b>Objectifs secondaires :</b></p><p>${txt(r.secondaryGoals)}</p></div>
  </body></html>`;

  const frame = document.createElement("iframe");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  document.body.appendChild(frame);
  const doc = frame.contentDocument!;
  doc.open();
  doc.write(html);
  doc.close();
  const prevTitle = document.title;
  const go = () => {
    // Le titre sert de nom de fichier proposé
    document.title = r.title;
    frame.contentWindow!.focus();
    frame.contentWindow!.print();
    setTimeout(() => {
      document.title = prevTitle;
      frame.remove();
    }, 1000);
  };
  // Attendre le chargement des images avant d'imprimer
  const imgs = Array.from(doc.images);
  if (!imgs.length) setTimeout(go, 50);
  else Promise.all(imgs.map((im) => (im.complete ? Promise.resolve() : new Promise((res) => { im.onload = im.onerror = res; })))).then(go);
}
