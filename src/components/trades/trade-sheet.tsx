"use client";

import { Maximize2, NotebookText, Pencil, Plus, Trash2, X } from "lucide-react";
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
import { EXIT_LABELS, SESSION_LABELS } from "@/lib/types";
import { ScoreRing } from "./score-ring";
import { TradeAnalysisDialog, analysisFilled } from "./trade-analysis-dialog";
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
  const [zoom, setZoom] = useState(false);
  const [analysisOpen, setAnalysisOpen] = useState(false);
  const [tag, setTag] = useState("");
  const trade = data.trades.find((t) => t.id === sheetTradeId);
  const trader = trade ? data.traders.find((t) => t.id === trade.traderId)! : null;

  const addTag = () => {
    const v = tag.trim();
    if (!trade || !v || trade.tags.includes(v)) return setTag("");
    updateTrade(trade.id, { tags: [...trade.tags, v] });
    setTag("");
  };

  return (
    <Sheet open={!!trade} onOpenChange={(o) => !o && closeTradeSheet()}>
      <SheetContent aria-describedby={undefined}>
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

            <SheetBody>
              {trade.screenshot ? (
                <button
                  onClick={() => setZoom(true)}
                  className="group relative block w-full overflow-hidden rounded-lg border bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={trade.screenshot} alt={`Capture ${trade.pair}`} className="w-full object-cover" />
                  <span className="absolute right-2 top-2 rounded-md bg-black/50 p-1.5 text-white opacity-0 backdrop-blur transition-opacity group-hover:opacity-100">
                    <Maximize2 className="size-3.5" />
                  </span>
                </button>
              ) : (
                <button
                  onClick={() => openEditTrade(trade)}
                  className="flex w-full items-center justify-center rounded-lg border border-dashed py-8 text-[13px] text-muted-foreground transition-colors hover:bg-accent/50"
                >
                  Aucune capture · ajouter
                </button>
              )}

              <dl className="grid grid-cols-3 gap-x-4 gap-y-3 rounded-lg border bg-card p-3.5">
                <Detail label="Setup">{trade.setup || "—"}</Detail>
                <Detail label="Session">{SESSION_LABELS[trade.session]}</Detail>
                <Detail label="Heure">{fdate(trade.date, "HH:mm")}</Detail>
                <Detail label="Timeframe">{trade.timeframe || "—"}</Detail>
                <Detail label="Sortie">{trade.exit ? EXIT_LABELS[trade.exit] : "—"}</Detail>
                <Detail label="Stratégie">
                  {trade.followedStrategy === false ? <span className="text-loss">Hors plan</span> : <span className="text-gain">Respectée</span>}
                </Detail>
                <Detail label="Commission">{trade.commission ? money(-trade.commission, data.currency) : "—"}</Detail>
                <Detail label="Net P&L">
                  <span className={pnlClass(trade.pnl)}>{money(trade.pnl, data.currency, { sign: true })}</span>
                </Detail>
              </dl>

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

              <button
                onClick={() => setAnalysisOpen(true)}
                className="flex w-full items-center gap-3 rounded-lg border bg-card p-3 text-left transition-colors hover:bg-accent/50"
              >
                <NotebookText className="size-5 shrink-0 text-primary" strokeWidth={1.75} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-semibold">Analyse du trade</span>
                  <span className="block text-[12px] text-muted-foreground">
                    {analysisFilled(trade.analysis) ? `${analysisFilled(trade.analysis)} éléments renseignés` : "Biais fondamental, HTF / LTF, entrée, management"}
                  </span>
                </span>
                <span className="text-[12px] font-medium text-primary">{trade.analysis ? "Ouvrir" : "Remplir"}</span>
              </button>
              <TradeAnalysisDialog trade={trade} open={analysisOpen} onOpenChange={setAnalysisOpen} />

              <section className="space-y-2">
                <h4 className="text-xs font-semibold text-muted-foreground">Note d'exécution</h4>
                <StarRating value={trade.rating} onChange={(v) => updateTrade(trade.id, { rating: v || undefined })} size={20} />
              </section>

              <section className="space-y-2">
                <h4 className="text-xs font-semibold text-muted-foreground">Tags</h4>
                <div className="flex flex-wrap items-center gap-1.5">
                  {trade.tags.map((t) => (
                    <Badge key={t} variant="outline" className="gap-1 pr-1">
                      {t}
                      <button
                        aria-label={`Retirer ${t}`}
                        onClick={() => updateTrade(trade.id, { tags: trade.tags.filter((x) => x !== t) })}
                        className="rounded-full p-0.5 hover:bg-accent"
                      >
                        <X className="size-3" />
                      </button>
                    </Badge>
                  ))}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      addTag();
                    }}
                    className="flex items-center"
                  >
                    <input
                      value={tag}
                      onChange={(e) => setTag(e.target.value)}
                      onBlur={addTag}
                      placeholder="Ajouter…"
                      className="h-6 w-24 rounded-full border border-dashed bg-transparent px-2 text-[11px] outline-none focus:border-ring"
                    />
                    <Plus className="-ml-5 size-3 text-muted-foreground" />
                  </form>
                </div>
              </section>

              <section className="space-y-2">
                <h4 className="text-xs font-semibold text-muted-foreground">Notes</h4>
                <p className="whitespace-pre-wrap rounded-lg bg-muted/60 p-3 text-[13px] leading-relaxed">
                  {trade.notes || <span className="text-muted-foreground">Pas de notes.</span>}
                </p>
              </section>
            </SheetBody>
          </>
        )}
      </SheetContent>

      {/* Lightbox */}
      <DialogPrimitive.Root open={zoom} onOpenChange={setZoom}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0" />
          <DialogPrimitive.Content
            aria-describedby={undefined}
            onClick={() => setZoom(false)}
            className="fixed inset-0 z-[60] flex items-center justify-center p-6 data-[state=open]:animate-in data-[state=open]:zoom-in-95"
          >
            <DialogPrimitive.Title className="sr-only">Capture d'écran</DialogPrimitive.Title>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {trade?.screenshot && <img src={trade.screenshot} alt="" className="max-h-full max-w-full rounded-lg shadow-2xl" />}
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </Sheet>
  );
}
