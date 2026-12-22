"use client";

import { ChevronDown, Maximize2, Pencil, X } from "lucide-react";
import { useId, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { TraderDot } from "@/components/app/trader-avatar";
import { useUI } from "@/components/app/ui-state";
import { Button } from "@/components/ui/button";
import { DirectionTag } from "@/components/ui/direction";
import { StarRating } from "@/components/ui/star-rating";
import { MAIN, accountsOf } from "@/lib/accounts";
import { useTrackRecord } from "@/lib/data/store";
import { fdate, money, pnlClass, rMultiple } from "@/lib/format";
import { setupScore } from "@/lib/score";
import { EXIT_LABELS, exitLabel, type Trade } from "@/lib/types";
import { usePersistentState } from "@/lib/use-persistent-state";
import { cn } from "@/lib/utils";
import { ScoreBar } from "./score-bar";
import { AnalysisView } from "./trade-analysis-dialog";

/** Trade ouvert dans la fiche : trade clôturé, ou à défaut position en cours (affichée de la même façon). */
export function useSheetTrade() {
  const { sheetTradeId } = useUI();
  const { data } = useTrackRecord();
  if (!sheetTradeId) return null;
  const closed = data.trades.find((t) => t.id === sheetTradeId);
  const pos = closed ? undefined : data.openPositions.find((p) => p.id === sheetTradeId);
  const trade: Trade | undefined = closed ?? (pos ? { ...pos, pnl: 0, r: 0, rating: 0 } : undefined);
  if (!trade) return null;
  // Analyse du trade, ou à défaut celle de la fiche du Desk dont il est issu
  const linked = data.analyses.find((a) => a.tradeId === trade.id || (pos?.analysisId && a.id === pos.analysisId));
  return { trade, pos, trader: data.traders.find((t) => t.id === trade.traderId)!, analysis: trade.analysis ?? linked?.detail, linked };
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 items-baseline justify-between gap-3 border-b border-border/60 py-2">
      <dt className="shrink-0 text-[12px] text-muted-foreground">{label}</dt>
      <dd className="tabular min-w-0 truncate text-right text-[13px]">{children}</dd>
    </div>
  );
}

/** Section de la fiche : repliable (état mémorisé), ou une simple ligne quand il n'y a rien à lire. */
function Fold({ id, title, hint, empty, defaultOpen = false, children }: { id: string; title: string; hint?: React.ReactNode; empty?: string | false; defaultOpen?: boolean; children: React.ReactNode }) {
  const [open, setOpen] = usePersistentState<boolean>(`tr-trade-fold:${id}`, defaultOpen, (v): v is boolean => typeof v === "boolean");
  const panel = useId();
  if (empty)
    return (
      <div className="flex items-center justify-between gap-3 border-b py-3 text-[13px]">
        <span className="font-medium text-muted-foreground">{title}</span>
        <span className="text-[12px] text-muted-foreground">{empty}</span>
      </div>
    );
  return (
    <section className="border-b">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panel}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-3 py-3 text-left text-[13px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
      >
        <span className="font-medium">{title}</span>
        <span className="ml-auto text-[12px] text-muted-foreground">{hint}</span>
        <ChevronDown className={cn("size-3.5 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>
      <div id={panel} hidden={!open} className="pb-4 pt-1">
        {children}
      </div>
    </section>
  );
}

type Shot = { src: string; label: string };

function Capture({ shot, onZoom }: { shot: Shot; onZoom: (s: Shot) => void }) {
  return (
    <button
      type="button"
      onClick={() => onZoom(shot)}
      aria-label={`Agrandir : ${shot.label}`}
      className="group relative block w-full overflow-hidden rounded-lg border bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={shot.src} alt={shot.label} className="w-full object-contain" />
      <span className="absolute right-2 top-2 rounded-md bg-black/50 p-1.5 text-white opacity-0 transition-opacity group-hover:opacity-100">
        <Maximize2 className="size-3.5" />
      </span>
    </button>
  );
}

/** Contenu de la fiche d'un trade : le résultat et la capture d'abord, le reste se déplie. */
export function TradeDetail({ value, onClose }: { value: NonNullable<ReturnType<typeof useSheetTrade>>; onClose: () => void }) {
  const { trade, pos, trader, analysis, linked } = value;
  const { data, trader: activeTrader } = useTrackRecord();
  const { openEditTrade, openEditPosition } = useUI();
  const [zoom, setZoom] = useState<Shot | null>(null);
  const c = data.currency;
  const sc = setupScore(trade.confluences, trader);
  const account = accountsOf(trader).find((a) => a.id === (trade.accountId ?? MAIN))?.name ?? "—";
  const coverSrc = analysis?.cover ?? trade.screenshot ?? linked?.screenshot;
  const shots = [
    { label: "Entry", src: analysis?.entry.screenshot },
    // Toutes les captures de gestion, même si leur étape n'a pas de texte
    ...(analysis?.managementShots ?? []).map((src, i) => {
      const step = analysis?.management[i]?.trim();
      return { label: `Management M${i + 1}${step ? ` · ${step}` : ""}`, src };
    }),
    { label: "Close", src: analysis?.close?.screenshot },
  ].filter((x): x is Shot => !!x.src);
  const points = analysis ? [...analysis.htf.points, ...analysis.ltf.points, ...analysis.entry.points, ...analysis.management].filter((x) => x.trim()).length : 0;
  const exits = trade.exits && trade.exits.length > 1 ? trade.exits : null;

  return (
    <>
      <header className="flex shrink-0 items-center gap-2 border-b py-2.5 pl-5 pr-3">
        <h2 className="text-[15px] font-semibold">{trade.pair}</h2>
        <DirectionTag value={trade.direction} />
        {trade.timeframe && <span className="text-[12px] text-cat">{trade.timeframe}</span>}
        <span className="ml-auto flex items-center gap-1">
          {/* Chacun ne modifie que ses trades : la fiche peut être ouverte depuis la vue binôme */}
          {trade.traderId === activeTrader && (
            <Button size="sm" variant="ghost" onClick={() => (pos ? openEditPosition(pos) : openEditTrade(trade))}>
              <Pencil /> Modifier
            </Button>
          )}
          <Button size="icon" variant="ghost" className="size-8" aria-label="Fermer la fiche" onClick={onClose}>
            <X />
          </Button>
        </span>
      </header>

      <div className="relative min-h-0 flex-1 overflow-y-auto px-5 pb-6 pt-5 scrollbar-thin">
        {pos ? (
          <p className="num-hero flex items-center gap-2 text-[26px] text-info">En cours</p>
        ) : (
          <p className="flex items-baseline gap-3">
            <span className={cn("num-hero text-[30px]", pnlClass(trade.pnl))}>{money(trade.pnl, c, { sign: true })}</span>
            <span className={cn("tabular text-[15px] font-medium", pnlClass(trade.r))}>{rMultiple(trade.r)}</span>
          </p>
        )}
        <p className="mt-2 flex items-center gap-1.5 text-[12px] text-muted-foreground">
          <TraderDot id={trader.id} /> {trader.name} · {fdate(trade.date, "EEEE d MMMM yyyy · HH:mm")}
        </p>

        <div className="mt-5">
          {coverSrc ? (
            <Capture shot={{ src: coverSrc, label: "Capture principale" }} onZoom={setZoom} />
          ) : (
            <p className="rounded-lg border border-dashed py-5 text-center text-[12px] text-muted-foreground">Aucune capture principale</p>
          )}
        </div>

        <dl className="mt-4 grid gap-x-6 sm:grid-cols-2">
          <Fact label="Entrée">{fdate(trade.date, "d MMM · HH:mm")}</Fact>
          <Fact label="Sortie le">{trade.exitDate ? fdate(trade.exitDate, "d MMM · HH:mm") : "—"}</Fact>
          <Fact label="Type de sortie">{exitLabel(trade)}</Fact>
          <Fact label="Stratégie">{trade.followedStrategy === false ? <span className="text-warn">Hors plan</span> : <span className="text-gain">Respectée</span>}</Fact>
          <Fact label="Risque">{trade.riskPercent != null ? <span className="text-info">{String(trade.riskPercent).replace(".", ",")} %</span> : "—"}</Fact>
          <Fact label="Timeframe">{trade.timeframe ? <span className="text-cat">{trade.timeframe}</span> : "—"}</Fact>
          <div className="sm:col-span-2">
            <Fact label="Compte">{account}</Fact>
          </div>
        </dl>

        <div className="mt-2">
          {!pos && (
            <Fold id="result" title="Résultat et frais" hint={exits ? `${exits.length} sorties` : undefined}>
              <dl>
                {exits?.map((x, i) => (
                  <Fact key={i} label={`Sortie ${i + 1} · ${x.exit ? EXIT_LABELS[x.exit] : "—"}`}>
                    <span className={pnlClass(x.pnl)}>{money(x.pnl, c, { sign: true })}</span>
                  </Fact>
                ))}
                <Fact label="Résultat">{trade.gross != null ? money(trade.gross, c, { sign: true }) : "—"}</Fact>
                <Fact label="Commission">{trade.commission ? money(-trade.commission, c) : "—"}</Fact>
                <Fact label="Swaps">{trade.swap ? money(trade.swap, c, { sign: true }) : "—"}</Fact>
                <Fact label="Net P&L">
                  <span className={cn("font-semibold", pnlClass(trade.pnl))}>{money(trade.pnl, c, { sign: true })}</span>
                </Fact>
              </dl>
            </Fold>
          )}
          <Fold id="confluences" title="Confluences" empty={!sc.picked.length && "Aucune cochée"} hint={<ScoreBar {...sc} />}>
            <ul className="space-y-1.5 text-[13px]">
              {sc.picked.map((x) => (
                <li key={x.id} className="flex justify-between gap-3">
                  <span className="text-cat">{x.label}</span>
                  <span className="tabular text-muted-foreground">{x.points > 0 ? `+${x.points}` : x.points}</span>
                </li>
              ))}
            </ul>
          </Fold>
          <Fold id="analysis" title="Analyse du trade" empty={!points && "Non remplie"} hint={`${points} point${points > 1 ? "s" : ""}`} defaultOpen>
            <AnalysisView value={analysis} stacked />
          </Fold>
          <Fold id="shots" title="Autres captures" empty={!shots.length && "Aucune"} hint={shots.length}>
            <div className="space-y-4">
              {shots.map((s, i) => (
                <figure key={i} className="space-y-1.5">
                  <figcaption className="text-[12px] text-muted-foreground">{s.label}</figcaption>
                  <Capture shot={s} onZoom={setZoom} />
                </figure>
              ))}
            </div>
          </Fold>
          {!pos && (
            <div className="flex items-center justify-between border-b py-3 text-[13px] font-medium">
              Note d&apos;exécution
              <StarRating value={trade.rating} size={16} />
            </div>
          )}
          <Fold id="notes" title="Notes" empty={!trade.notes && "Pas de notes"} defaultOpen>
            <p className="whitespace-pre-wrap text-[13px] leading-relaxed">{trade.notes}</p>
          </Fold>
        </div>
      </div>

      {/* Capture en grand */}
      <DialogPrimitive.Root open={!!zoom} onOpenChange={(o) => !o && setZoom(null)}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-[60] bg-black/80 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
          <DialogPrimitive.Content
            aria-describedby={undefined}
            onClick={() => setZoom(null)}
            className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-3 p-6 data-[state=open]:animate-in data-[state=open]:zoom-in-95"
          >
            <DialogPrimitive.Title className="sr-only">Capture d&apos;écran</DialogPrimitive.Title>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {zoom && <img src={zoom.src} alt="" className="max-h-[calc(100%-2.5rem)] max-w-full rounded-lg" />}
            {zoom && <p className="text-[13px] font-medium text-white">{zoom.label}</p>}
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </>
  );
}
