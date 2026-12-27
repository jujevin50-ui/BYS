"use client";

import { ChevronRight, Eye, Pencil, Plus } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { PageHeader } from "@/components/app/page-header";
import { PnlBars } from "@/components/dashboard/small-charts";
import { ReviewForm } from "@/components/reviews/review-form";
import { ReviewStats } from "@/components/reviews/review-stats";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Panel } from "@/components/ui/panel";
import { Segmented } from "@/components/ui/segmented";
import { Sheet, SheetBody, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { filterAccount } from "@/lib/accounts";
import { useTrackRecord } from "@/lib/data/store";
import { money, num, pct, pfClass, pnlClass, rMultiple } from "@/lib/format";
import { dateFromPeriodKey, inRange, periodBounds, periodKey, periodLabel } from "@/lib/periods";
import { computeMetrics, type Metrics } from "@/lib/stats";
import { timelineText } from "@/lib/timeline";
import type { Review, ReviewPeriod, Trade } from "@/lib/types";
import { useConsumedParams, useTraderState } from "@/lib/hooks";
import { isOneOf } from "@/lib/use-persistent-state";
import { cn } from "@/lib/utils";

export default function ReviewsPage() {
  return (
    <Suspense>
      <Reviews />
    </Suspense>
  );
}

const NAME: Record<ReviewPeriod, string> = { day: "du jour", week: "de la semaine", month: "du mois" };
const COL: Record<ReviewPeriod, string> = { day: "Jour", week: "Semaine", month: "Mois" };

interface Row {
  key: string;
  date: Date;
  trades: Trade[];
  m: Metrics;
  review?: Review;
}

/** Libellé court pour le graphique */
function shortLabel(period: ReviewPeriod, key: string) {
  if (period === "week") return `S${key.split("-W")[1]}`;
  if (period === "month") {
    const d = dateFromPeriodKey("month", key);
    return d.toLocaleDateString("fr-FR", { month: "short" }).replace(".", "");
  }
  return key.slice(8, 10) + "/" + key.slice(5, 7);
}

function Reviews() {
  const { data, trader, accountFilter } = useTrackRecord();
  const params = useSearchParams();
  const q = params.get("period");
  const [storedPeriod, setPeriod] = useTraderState<ReviewPeriod>("tr-reviews-period", "day", isOneOf("day", "week", "month"));
  // Un lien avec ?period=… (Desk, calendrier) a priorité sur la vue mémorisée
  const [urlPeriod, setUrlPeriod] = useState<ReviewPeriod | null>(q === "day" || q === "week" || q === "month" ? q : null);
  const period = urlPeriod ?? storedPeriod;
  const [open, setOpen] = useState<{ period: ReviewPeriod; key: string } | null>(() => {
    const d = params.get("date");
    return d && /^\d{4}-\d{2}-\d{2}$/.test(d) && (q === "day" || q === "week" || q === "month")
      ? { period: q, key: periodKey(q, new Date(`${d}T12:00:00`)) }
      : null;
  });
  useConsumedParams(params.has("period"));

  const mine = useMemo(() => filterAccount(data.trades.filter((t) => t.traderId === trader), accountFilter), [data.trades, trader, accountFilter]);
  const reviews = useMemo(() => data.reviews.filter((r) => r.traderId === trader && r.period === period), [data.reviews, trader, period]);

  // Une ligne par période qui a des trades ou un bilan, la plus récente en haut
  const rows = useMemo<Row[]>(() => {
    const groups = new Map<string, Trade[]>();
    for (const t of mine) {
      const k = periodKey(period, new Date(t.date));
      (groups.get(k) ?? groups.set(k, []).get(k)!).push(t);
    }
    for (const r of reviews) if (!groups.has(r.periodKey)) groups.set(r.periodKey, []);
    // Bilan quotidien obligatoire du lundi au vendredi : chaque jour ouvré apparaît, même sans trade
    if (period === "day") {
      const keys = [...groups.keys()].sort();
      const today = new Date();
      today.setHours(12, 0, 0, 0);
      const start = keys.length ? new Date(`${keys[0]}T12:00:00`) : new Date(today);
      const limit = new Date(today);
      limit.setFullYear(limit.getFullYear() - 1);
      const d = new Date(Math.max(start.getTime(), limit.getTime()));
      for (; d <= today; d.setDate(d.getDate() + 1)) {
        const wd = d.getDay();
        if (wd === 0 || wd === 6) continue;
        const k = periodKey("day", d);
        if (!groups.has(k)) groups.set(k, []);
      }
    }
    return [...groups.entries()]
      .map(([key, trades]) => ({
        key,
        date: dateFromPeriodKey(period, key),
        trades,
        m: computeMetrics(trades),
        review: reviews.find((r) => r.periodKey === key),
      }))
      .sort((a, b) => b.key.localeCompare(a.key));
  }, [mine, reviews, period]);

  const chart = useMemo(
    () =>
      rows
        .filter((r) => r.m.count > 0)
        .slice(0, period === "day" ? 30 : 12)
        .reverse()
        .map((r) => ({ k: r.key, label: shortLabel(period, r.key), pnl: Math.round(r.m.netPnl * 100) / 100, count: r.m.count })),
    [rows, period],
  );
  const traded = rows.filter((r) => r.m.count > 0);
  const positive = traded.filter((r) => r.m.netPnl > 0).length;
  const best = traded.reduce<Row | null>((b, r) => (!b || r.m.netPnl > b.m.netPnl ? r : b), null);
  const worst = traded.reduce<Row | null>((b, r) => (!b || r.m.netPnl < b.m.netPnl ? r : b), null);
  const avg = traded.length ? traded.reduce((s, r) => s + r.m.netPnl, 0) / traded.length : 0;
  const filled = rows.filter((r) => r.review).length;

  const currentKey = periodKey(period, new Date());
  const c = data.currency;

  return (
    <>
      <PageHeader title="Bilans" period={false} accountMenu />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <Segmented
          aria-label="Type de bilan"
          value={period}
          onChange={(v) => {
            setUrlPeriod(null);
            setPeriod(v);
          }}
          options={[
            { value: "day", label: "Jours" },
            { value: "week", label: "Semaines" },
            { value: "month", label: "Mois" },
          ]}
        />
        <Button onClick={() => setOpen({ period, key: currentKey })}>
          <Plus /> Bilan {NAME[period]}
        </Button>
      </div>

      {/* Stats des périodes */}
      <div className="mb-4 grid gap-4 lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)]">
        <Panel title={`P&L par ${COL[period].toLowerCase()}`}>
          {chart.length ? (
            <PnlBars data={chart} xKey="label" />
          ) : (
            <EmptyState compact title="Aucun trade" />
          )}
        </Panel>
        <div className="grid grid-cols-2 gap-3">
          {[
            { l: { day: "Jours positifs", week: "Semaines positives", month: "Mois positifs" }[period], v: traded.length ? `${positive}/${traded.length}` : "—", sub: traded.length ? pct(positive / traded.length, 0) : "", cls: "text-info" },
            { l: "Moyenne", v: traded.length ? money(avg, c, { sign: true }) : "—", tone: avg },
            { l: "Meilleur", v: best ? money(best.m.netPnl, c, { sign: true }) : "—", tone: best?.m.netPnl, sub: best ? periodLabel(period, best.date) : "" },
            { l: "Pire", v: worst ? money(worst.m.netPnl, c, { sign: true }) : "—", tone: worst?.m.netPnl, sub: worst ? periodLabel(period, worst.date) : "" },
            { l: "Bilans remplis", v: `${filled}/${rows.length}`, sub: rows.length ? pct(filled / rows.length, 0) : "", cls: "text-info" },
            { l: "Trades", v: String(mine.length), sub: traded.length ? `${num(mine.length / traded.length, 1)} / ${COL[period].toLowerCase()}` : "" },
          ].map((s) => (
            <Card key={s.l} className="p-3.5">
              <p className="text-[11px] text-muted-foreground">{s.l}</p>
              <p className={cn("tabular text-[17px] font-semibold tracking-tight", s.cls, s.tone !== undefined && pnlClass(s.tone))}>{s.v}</p>
              {s.sub && <p className="truncate text-[11px] text-muted-foreground first-letter:uppercase">{s.sub}</p>}
            </Card>
          ))}
        </div>
      </div>

      {/* Liste des bilans */}
      <Card className="overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState title="Aucun bilan" description="Ajoute ton premier bilan avec le bouton en haut." />
        ) : (
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full border-collapse text-[13px]">
              <thead className="border-b">
                <tr className="text-[11px] text-muted-foreground">
                  <th className="h-9 pl-4 text-left font-medium">{COL[period]}</th>
                  <th className="px-3 text-right font-medium">Trades</th>
                  <th className="px-3 text-right font-medium">Winrate</th>
                  <th className="px-3 text-right font-medium">RR</th>
                  <th className="px-3 text-right font-medium">PF</th>
                  <th className="px-3 text-right font-medium">Net P&L</th>
                  <th className="px-3 text-left font-medium">Bilan</th>
                  <th className="w-8" />
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr
                    key={r.key}
                    tabIndex={0}
                    onClick={() => setOpen({ period, key: r.key })}
                    onKeyDown={(e) => e.key === "Enter" && setOpen({ period, key: r.key })}
                    className="cursor-default border-b border-border/60 transition-colors last:border-0 hover:bg-accent/40 focus-visible:bg-accent/60 focus-visible:outline-none"
                  >
                    <td className="py-3 pl-4">
                      <span className="flex items-center gap-2 font-medium first-letter:uppercase">
                        {periodLabel(period, r.date)}
                        {r.key === currentKey && <span className="rounded-full bg-info/15 px-2 py-0.5 text-[11px] font-medium text-info">en cours</span>}
                      </span>
                    </td>
                    <td className="px-3 text-right tabular text-muted-foreground">{r.m.count || "—"}</td>
                    <td className={cn("px-3 text-right tabular", r.m.count > 0 && "text-info")}>{r.m.count ? pct(r.m.winrate, 0) : "—"}</td>
                    <td className={cn("px-3 text-right tabular font-medium", pnlClass(r.m.totalR))}>{r.m.count ? rMultiple(r.m.totalR) : "—"}</td>
                    <td className={cn("px-3 text-right tabular", r.m.count ? pfClass(r.m.profitFactor) : "text-muted-foreground")}>{r.m.count ? num(r.m.profitFactor) : "—"}</td>
                    <td className={cn("px-3 text-right tabular font-semibold", pnlClass(r.m.netPnl))}>{r.m.count ? money(r.m.netPnl, c, { sign: true }) : "—"}</td>
                    <td className="max-w-[320px] px-3">
                      <ReviewCell review={r.review} period={period} />
                    </td>
                    <td className="pr-3">
                      <ChevronRight className="size-4 text-muted-foreground" strokeWidth={1.75} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <ReviewSheet open={open} onClose={() => setOpen(null)} />
    </>
  );
}

function ReviewCell({ review, period }: { review?: Review; period: ReviewPeriod }) {
  if (!review)
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-warn/10 px-2 py-0.5 text-[11.5px] font-medium text-warn">
        <span className="size-1.5 rounded-full bg-warn" />À faire
      </span>
    );
  if (period === "day")
    return (
      <span className="flex min-w-0 items-center gap-1.5">
        {review.discipline ? (
          <span
            className={cn(
              "shrink-0 rounded-md px-1.5 py-px text-[11px] font-semibold tabular",
              review.discipline >= 4 ? "bg-gain/10 text-gain" : review.discipline === 3 ? "bg-warn/10 text-warn" : "bg-loss/10 text-loss",
            )}
          >
            {review.discipline}/5
          </span>
        ) : null}
        <span className="truncate text-[12px] text-muted-foreground">{[review.emotions?.join(", "), timelineText(review.timeline), review.whatWorked].filter(Boolean).join(" · ") || "Rempli"}</span>
      </span>
    );
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <span className="size-1.5 shrink-0 rounded-full bg-gain" />
      <span className="truncate text-[12px] text-muted-foreground">{review.whatWorked || review.nextPlan || "Rempli"}</span>
    </span>
  );
}

/** Panneau d'un bilan : stats de la période + formulaire */
function ReviewSheet({ open, onClose }: { open: { period: ReviewPeriod; key: string } | null; onClose: () => void }) {
  const { data, trader, accountFilter } = useTrackRecord();
  const date = open ? dateFromPeriodKey(open.period, open.key) : new Date();
  const bounds = open ? periodBounds(open.period, date) : null;
  const trades = useMemo(
    () => (bounds ? filterAccount(data.trades, accountFilter).filter((t) => t.traderId === trader && inRange(t.date, bounds)) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data.trades, trader, accountFilter, open?.key, open?.period],
  );
  const existing = open ? data.reviews.find((r) => r.traderId === trader && r.period === open.period && r.periodKey === open.key) : undefined;
  // Un bilan déjà rempli s'ouvre en lecture ; « Modifier » passe en édition
  const [editing, setEditing] = useState(false);
  const openId = open ? `${open.period}:${open.key}` : "";
  const [seen, setSeen] = useState(openId);
  if (seen !== openId) {
    setSeen(openId);
    setEditing(false);
  }
  const readOnly = !!existing && !editing;

  return (
    <Sheet open={!!open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent aria-describedby={undefined} className="max-w-5xl">
        {open && (
          <>
            <SheetHeader className="flex items-center justify-between gap-3 py-3.5">
              <SheetTitle className="text-[15px] font-semibold first-letter:uppercase">
                {open.period === "week" ? "Rapport hebdomadaire" : open.period === "month" ? "Rapport mensuel" : `Bilan ${NAME[open.period]}`} · {periodLabel(open.period, date)}
              </SheetTitle>
              {existing && (
                <Button size="sm" variant={readOnly ? "secondary" : "ghost"} className="mr-8" onClick={() => setEditing(readOnly)}>
                  {readOnly ? (
                    <>
                      <Pencil /> Modifier
                    </>
                  ) : (
                    <>
                      <Eye /> Lecture
                    </>
                  )}
                </Button>
              )}
            </SheetHeader>
            {open.period !== "day" ? (
              <SheetBody className={cn("mx-auto w-full max-w-4xl", readOnly && "review-read")}>
                <ReviewForm traderId={trader} period={open.period} periodKey={open.key} existing={existing} onSaved={onClose} readOnly={readOnly} />
              </SheetBody>
            ) : (
              <SheetBody className={cn("grid gap-4 space-y-0 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start", readOnly && "review-read")}>
                <ReviewStats trades={trades} />
                <ReviewForm traderId={trader} period={open.period} periodKey={open.key} existing={existing} onSaved={onClose} readOnly={readOnly} />
              </SheetBody>
            )}
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
