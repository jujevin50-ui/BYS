"use client";

import { Maximize2, NotebookText } from "lucide-react";
import { useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { TraderAvatar } from "@/components/app/trader-avatar";
import { useUI } from "@/components/app/ui-state";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { StarRating } from "@/components/ui/star-rating";
import { useTrackRecord } from "@/lib/data/store";
import { fdate, money, pnlClass, rMultiple } from "@/lib/format";
import { MAIN, accountsOf } from "@/lib/accounts";
import { setupScore } from "@/lib/score";
import { EXIT_LABELS, exitLabel, type Trade } from "@/lib/types";
import { ScoreRing } from "./score-ring";
import { AnalysisView } from "./trade-analysis-dialog";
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
  const { sheetTradeId, closeTradeSheet } = useUI();
  const { data } = useTrackRecord();
  const [zoom, setZoom] = useState<{ src: string; label: string } | null>(null);
  // Trade clôturé, ou à défaut position en cours (affichée de la même façon)
  const pos = data.trades.some((t) => t.id === sheetTradeId) ? undefined : data.openPositions.find((p) => p.id === sheetTradeId);
  const trade: Trade | undefined = data.trades.find((t) => t.id === sheetTradeId) ?? (pos ? { ...pos, pnl: 0, r: 0, rating: 0 } : undefined);
  const trader = trade ? data.traders.find((t) => t.id === trade.traderId)! : null;
  // Analyse du trade, ou à défaut celle de la fiche du Desk dont il est issu
  const linked = trade ? data.analyses.find((a) => a.tradeId === trade.id || (pos?.analysisId && a.id === pos.analysisId)) : undefined;
  const analysis = trade?.analysis ?? linked?.detail;


  return (
    <Sheet open={!!trade} onOpenChange={(o) => !o && closeTradeSheet()}>
      <SheetContent aria-describedby={undefined} className="inset-2 w-auto max-w-none md:left-[224px]" overlayClassName="md:left-[216px]">
        {trade && trader && (
          <>
            <SheetHeader className="flex items-center gap-3 py-3">
              <TraderAvatar trader={trader} size={28} />
              <div className="min-w-0">
                <SheetTitle className="flex items-center gap-2 text-[15px] font-semibold">
                  {trade.pair}
                  <Badge variant={trade.direction}>{trade.direction === "long" ? "Long" : "Short"}</Badge>
                </SheetTitle>
                <SheetDescription className="text-xs text-muted-foreground">
                  {trader.name} · {fdate(trade.date, "EEEE d MMMM yyyy · HH:mm")}
                </SheetDescription>
              </div>
              {pos ? (
                <span className="ml-6 inline-flex items-center gap-1.5 rounded-full bg-orange-500/15 px-2.5 py-1 text-[12px] font-semibold text-orange-600 dark:text-orange-400">
                  <span className="size-1.5 animate-pulse rounded-full bg-orange-500" /> En cours
                </span>
              ) : (
                <div className="ml-6 flex items-baseline gap-2">
                  <span className={cn("tabular text-xl font-semibold tracking-tight", pnlClass(trade.pnl))}>{money(trade.pnl, data.currency, { sign: true })}</span>
                  <span className={cn("tabular text-[13px] font-medium", pnlClass(trade.r))}>{rMultiple(trade.r)}</span>
                </div>
              )}
            </SheetHeader>

            <div className="grid min-h-0 flex-1 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
              <SheetBody className="lg:border-r">
              <dl className="dark grid grid-cols-3 gap-x-4 gap-y-3 rounded-lg bg-[hsl(225_10%_18%)] p-4 text-foreground">
                <Detail label="Entrée">{fdate(trade.date, "d MMM · HH:mm")}</Detail>
                <Detail label="Sortie le">{trade.exitDate ? fdate(trade.exitDate, "d MMM · HH:mm") : "—"}</Detail>
                <Detail label="Risque">{trade.riskPercent != null ? `${String(trade.riskPercent).replace(".", ",")} %` : "—"}</Detail>
                <Detail label="Résultat">{trade.gross != null ? money(trade.gross, data.currency, { sign: true }) : "—"}</Detail>
                <Detail label="Compte">
                  {(() => {
                    const tr = data.traders.find((x) => x.id === trade.traderId);
                    return (tr && accountsOf(tr).find((x) => x.id === (trade.accountId ?? MAIN))?.name) ?? "—";
                  })()}
                </Detail>
                <Detail label="Timeframe">{trade.timeframe || "—"}</Detail>
                <Detail label="Type de sortie">{exitLabel(trade)}</Detail>
                <Detail label="Stratégie">
                  {trade.followedStrategy === false ? <span className="text-loss">Hors plan</span> : <span className="text-gain">Respectée</span>}
                </Detail>
                <Detail label="Commission">{trade.commission ? money(-trade.commission, data.currency) : "—"}</Detail>
                <Detail label="Swaps">{trade.swap ? money(trade.swap, data.currency, { sign: true }) : "—"}</Detail>
                <Detail label="Net P&L">
                  {pos ? <span className="text-orange-400">En cours</span> : <span className={pnlClass(trade.pnl)}>{money(trade.pnl, data.currency, { sign: true })}</span>}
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
                <AnalysisView value={analysis} />
              </section>

              {!pos && (
                <section className="space-y-2">
                  <h4 className="text-xs font-semibold text-muted-foreground">Note d'exécution</h4>
                  <StarRating value={trade.rating} size={20} />
                </section>
              )}


              <section className="space-y-2">
                <h4 className="text-xs font-semibold text-muted-foreground">Notes</h4>
                <p className="whitespace-pre-wrap rounded-lg bg-muted/60 p-3 text-[13px] leading-relaxed">
                  {trade.notes || <span className="text-muted-foreground">Pas de notes.</span>}
                </p>
              </section>
              </SheetBody>

              <SheetBody className="bg-muted/30">
                {(() => {
                  const an = analysis;
                  const shots = [
                    { label: "Capture principale", tone: "yellow", src: an?.cover ?? trade.screenshot ?? linked?.screenshot },
                    { label: "Entry", tone: "blue", src: an?.entry.screenshot },
                    ...(an?.management ?? []).map((m, i) => ({
                      label: `Management · M${i + 1}${m.trim() ? ` — ${m.trim()}` : ""}`,
                      tone: "violet",
                      src: an?.managementShots?.[i],
                    })),
                    { label: "Close", tone: "blue", src: an?.close?.screenshot },
                  ].filter((x): x is { label: string; tone: string; src: string } => !!x.src);
                  if (!shots.length)
                    return (
                      <div className="flex h-full min-h-60 w-full items-center justify-center rounded-lg border border-dashed text-[13px] text-muted-foreground">
                        Aucune capture
                      </div>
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
