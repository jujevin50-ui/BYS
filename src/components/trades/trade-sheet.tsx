"use client";

import { Maximize2, NotebookText, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { TraderAvatar } from "@/components/app/trader-avatar";
import { useUI } from "@/components/app/ui-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { StarRating } from "@/components/ui/star-rating";
import { useTrackRecord } from "@/lib/data/store";
import { fdate, money, pnlClass, rMultiple } from "@/lib/format";
import { setupScore } from "@/lib/score";
import { EXIT_LABELS, exitLabel } from "@/lib/types";
import { ScoreRing } from "./score-ring";
import { AnalysisTemplate, emptyAnalysis } from "./trade-analysis-dialog";
import { cn } from "@/lib/utils";

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-0.5">
      <dt className="text-[11px] text-muted-foreground">{label}</dt>
      <dd className="tabular text-[13px] font-medium">{children}</dd>
    </div>
  );
}

export function TradeSheet() {
  const { sheetTradeId, closeTradeSheet, openEditTrade } = useUI();
  const { data, updateTrade, deleteTrade } = useTrackRecord();
  const [zoom, setZoom] = useState<{ src: string; label: string } | null>(null);
  const trade = data.trades.find((t) => t.id === sheetTradeId);
  const trader = trade ? data.traders.find((t) => t.id === trade.traderId)! : null;


  return (
    <Sheet open={!!trade} onOpenChange={(o) => !o && closeTradeSheet()}>
      <SheetContent aria-describedby={undefined} className="inset-2 w-auto max-w-none">
        {trade && trader && (
          <>
            <SheetHeader>
              <div className="flex items-center gap-3">
                <TraderAvatar trader={trader} size={34} />
                <div className="min-w-0">
                  <SheetTitle className="flex items-center gap-2 text-[15px] font-semibold">
                    {trade.pair}
                    <Badge variant={trade.direction}>{trade.direction === "long" ? "Long" : "Short"}</Badge>
                  </SheetTitle>
                  <SheetDescription className="text-xs text-muted-foreground">
                    {trader.name} · {fdate(trade.date, "EEEE d MMMM yyyy · HH:mm")}
                  </SheetDescription>
                </div>
              </div>
              <div className="mt-4 flex items-end justify-between">
                <div>
                  <p className={cn("tabular text-2xl font-semibold tracking-tight", pnlClass(trade.pnl))}>
                    {money(trade.pnl, data.currency, { sign: true })}
                  </p>
                  <p className={cn("tabular text-[13px] font-medium", pnlClass(trade.r))}>{rMultiple(trade.r)}</p>
                </div>
                <div className="flex gap-1.5">
                  <Button variant="secondary" size="sm" onClick={() => openEditTrade(trade)}>
                    <Pencil /> Modifier
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Supprimer"
                    className="text-loss hover:bg-loss/10 hover:text-loss"
                    onClick={() => {
                      if (confirm("Supprimer ce trade ?")) {
                        deleteTrade(trade.id);
                        closeTradeSheet();
                      }
                    }}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </div>
            </SheetHeader>

            <div className="grid min-h-0 flex-1 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
              <SheetBody className="lg:border-r">
              <dl className="grid grid-cols-3 gap-x-4 gap-y-3 rounded-lg border bg-card p-3.5">
                <Detail label="Entrée">{fdate(trade.date, "d MMM · HH:mm")}</Detail>
                <Detail label="Sortie le">{trade.exitDate ? fdate(trade.exitDate, "d MMM · HH:mm") : "—"}</Detail>
                <Detail label="Risque">{trade.riskPercent != null ? `${String(trade.riskPercent).replace(".", ",")} %` : "—"}</Detail>
                <Detail label="Résultat">{trade.gross != null ? money(trade.gross, data.currency, { sign: true }) : "—"}</Detail>
                <Detail label="Timeframe">{trade.timeframe || "—"}</Detail>
                <Detail label="Type de sortie">{exitLabel(trade)}</Detail>
                <Detail label="Stratégie">
                  {trade.followedStrategy === false ? <span className="text-loss">Hors plan</span> : <span className="text-gain">Respectée</span>}
                </Detail>
                <Detail label="Commission">{trade.commission ? money(-trade.commission, data.currency) : "—"}</Detail>
                <Detail label="Swaps">{trade.swap ? money(trade.swap, data.currency, { sign: true }) : "—"}</Detail>
                <Detail label="Net P&L">
                  <span className={pnlClass(trade.pnl)}>{money(trade.pnl, data.currency, { sign: true })}</span>
                </Detail>
              </dl>

              {trade.exits && trade.exits.length > 1 && (
                <section className="space-y-2">
                  <h4 className="text-xs font-semibold text-muted-foreground">Sorties</h4>
                  <ul className="divide-y rounded-lg border">
                    {trade.exits.map((x, i) => (
                      <li key={i} className="flex items-center justify-between px-3.5 py-2 text-[13px]">
                        <span>
                          <span className="text-muted-foreground">Sortie {i + 1}</span> · {x.exit ? EXIT_LABELS[x.exit] : "—"}
                        </span>
                        <span className={cn("tabular font-medium", pnlClass(x.pnl))}>{money(x.pnl, data.currency, { sign: true })}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {(() => {
                const sc = setupScore(trade.confluences, data.traders.find((t) => t.id === trade.traderId)!);
                return (
                  <section className="space-y-2">
                    <h4 className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                      Confluences <ScoreRing score={sc.score} ratio={sc.ratio} className="text-foreground" />
                      <span className="font-normal tabular">/ {sc.max}</span>
                    </h4>
                    {sc.picked.length ? (
                      <div className="flex flex-wrap gap-1">
                        {sc.picked.map((c) => (
                          <span key={c.id} className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] text-primary">
                            ✓ {c.label} <span className="tabular opacity-70">{c.points > 0 ? `+${c.points}` : c.points}</span>
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[12px] text-muted-foreground">Aucune confluence cochée.</p>
                    )}
                  </section>
                );
              })()}

              <section className="space-y-3 rounded-lg border p-4">
                <h4 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <NotebookText className="size-4 text-primary" strokeWidth={1.75} /> Analyse du trade
                </h4>
                <AnalysisTemplate
                  noShots
                  value={trade.analysis ?? emptyAnalysis(trade.pair)}
                  onChange={(analysis) => updateTrade(trade.id, { analysis })}
                />
              </section>

              <section className="space-y-2">
                <h4 className="text-xs font-semibold text-muted-foreground">Note d'exécution</h4>
                <StarRating value={trade.rating} onChange={(v) => updateTrade(trade.id, { rating: v || undefined })} size={20} />
              </section>


              <section className="space-y-2">
                <h4 className="text-xs font-semibold text-muted-foreground">Notes</h4>
                <p className="whitespace-pre-wrap rounded-lg bg-muted/60 p-3 text-[13px] leading-relaxed">
                  {trade.notes || <span className="text-muted-foreground">Pas de notes.</span>}
                </p>
              </section>
              </SheetBody>

              <SheetBody className="bg-muted/30">
                {(() => {
                  const an = trade.analysis;
                  const shots = [
                    { label: "Capture principale", tone: "yellow", src: an?.cover ?? trade.screenshot },
                    { label: "Technical analysis · HTF", tone: "violet", src: an?.htf.screenshot },
                    { label: "Technical analysis · LTF", tone: "violet", src: an?.ltf.screenshot },
                    { label: "Entry", tone: "blue", src: an?.entry.screenshot },
                    { label: "Close", tone: "blue", src: an?.close?.screenshot },
                  ].filter((x): x is { label: string; tone: string; src: string } => !!x.src);
                  if (!shots.length)
                    return (
                      <button
                        onClick={() => openEditTrade(trade)}
                        className="flex h-full min-h-60 w-full items-center justify-center rounded-lg border border-dashed text-[13px] text-muted-foreground transition-colors hover:bg-accent/50"
                      >
                        Aucune capture · ajouter
                      </button>
                    );
                  return shots.map((s) => (
                    <figure key={s.label} className="space-y-3 border-t pt-4 first:border-t-0 first:pt-0">
                      <figcaption
                        className={cn(
                          "rounded-md px-2 py-1 text-[15px] font-bold uppercase tracking-tight",
                          s.tone === "blue" ? "bg-sky-500/15 text-sky-800 dark:text-sky-200" : s.tone === "yellow" ? "bg-yellow-400/25 text-yellow-900 dark:text-yellow-200" : "bg-violet-500/15 text-violet-800 dark:text-violet-200",
                        )}
                      >
                        {s.label} :
                      </figcaption>
                      <button
                        onClick={() => setZoom({ src: s.src, label: s.label })}
                        className="group relative block w-full overflow-hidden rounded-lg border bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={s.src} alt={s.label} className="w-full object-contain" />
                        <span className="absolute right-2 top-2 rounded-md bg-black/50 p-1.5 text-white opacity-0 backdrop-blur transition-opacity group-hover:opacity-100">
                          <Maximize2 className="size-3.5" />
                        </span>
                      </button>
                    </figure>
                  ));
                })()}
              </SheetBody>
            </div>
          </>
        )}
      </SheetContent>

      {/* Lightbox */}
      <DialogPrimitive.Root open={!!zoom} onOpenChange={(o) => !o && setZoom(null)}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0" />
          <DialogPrimitive.Content
            aria-describedby={undefined}
            onClick={() => setZoom(null)}
            className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-3 p-6 data-[state=open]:animate-in data-[state=open]:zoom-in-95"
          >
            <DialogPrimitive.Title className="sr-only">Capture d'écran</DialogPrimitive.Title>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {zoom && <img src={zoom.src} alt="" className="max-h-[calc(100%-2.5rem)] max-w-full rounded-lg shadow-2xl" />}
            {zoom && <p className="text-[13px] font-medium text-white">{zoom.label}</p>}
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </Sheet>
  );
}
