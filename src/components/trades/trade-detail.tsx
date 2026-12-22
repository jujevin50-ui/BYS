"use client";

import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, ImageOff, Images, Maximize2, Pencil, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { TraderDot } from "@/components/app/trader-avatar";
import { useUI } from "@/components/app/ui-state";
import { Button } from "@/components/ui/button";
import { DirectionTag } from "@/components/ui/direction";
import { SheetContent, SheetTitle } from "@/components/ui/sheet";
import { StarRating } from "@/components/ui/star-rating";
import { MAIN, accountsOf } from "@/lib/accounts";
import { useTrackRecord } from "@/lib/data/store";
import { fdate, money, pnlClass, rMultiple } from "@/lib/format";
import { setupScore } from "@/lib/score";
import { shotsOf, type Shot, type StepKey } from "@/lib/shots";
import { EXIT_LABELS, exitLabel, type Trade } from "@/lib/types";
import { usePersistentState } from "@/lib/use-persistent-state";
import { cn } from "@/lib/utils";
import { ScoreBar } from "./score-bar";

/** Trade ouvert dans la fiche : trade clôturé, ou à défaut position en cours (affichée de la même façon). */
export function useSheetTrade() {
  const { sheetTradeId } = useUI();
  const { data, trader: activeTrader } = useTrackRecord();
  if (!sheetTradeId) return null;
  const closed = data.trades.find((t) => t.id === sheetTradeId);
  const pos = closed ? undefined : data.openPositions.find((p) => p.id === sheetTradeId);
  const trade: Trade | undefined = closed ?? (pos ? { ...pos, pnl: 0, r: 0, rating: 0 } : undefined);
  if (!trade) return null;
  // Analyse du trade, ou à défaut celle de la fiche du Desk dont il est issu
  const linked = data.analyses.find((a) => a.tradeId === trade.id || (pos?.analysisId && a.id === pos.analysisId));
  // Les captures « après » viennent des bilans : chacun ne voit que les siennes
  const reviews = trade.traderId === activeTrader ? data.reviews.filter((r) => r.traderId === activeTrader) : [];
  return {
    trade,
    pos,
    trader: data.traders.find((t) => t.id === trade.traderId)!,
    analysis: trade.analysis ?? linked?.detail,
    shots: shotsOf(trade, linked, reviews),
  };
}

type SheetTrade = NonNullable<ReturnType<typeof useSheetTrade>>;

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 items-baseline justify-between gap-3 border-b border-border/60 py-2">
      <dt className="shrink-0 text-[12px] text-muted-foreground">{label}</dt>
      <dd className="tabular min-w-0 truncate text-right text-[13px]">{children}</dd>
    </div>
  );
}

/** Section repliable (état mémorisé). */
function Fold({ id, title, hint, children }: { id: string; title: string; hint?: React.ReactNode; children: React.ReactNode }) {
  const [open, setOpen] = usePersistentState<boolean>(`tr-trade-fold:${id}`, false, (v): v is boolean => typeof v === "boolean");
  const panel = useId();
  return (
    <section className="border-b border-border/60">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panel}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-3 py-2 text-left text-[12px] text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
      >
        {title}
        <span className="ml-auto text-[13px]">{hint}</span>
        <ChevronDown className={cn("size-3.5 shrink-0 transition-transform", open && "rotate-180")} />
      </button>
      <div id={panel} hidden={!open} className="pb-2 pl-3">
        {children}
      </div>
    </section>
  );
}

function Block({ title, hint, children }: { title: string; hint?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="mt-7">
      <h3 className="flex items-center justify-between gap-3 text-[13px] font-semibold">
        {title}
        <span className="font-normal text-muted-foreground">{hint}</span>
      </h3>
      <div className="mt-3">{children}</div>
    </section>
  );
}

/** Scène : la capture choisie en grand, et toutes les autres en vignettes dessous. */
function Stage({ shots, index, onIndex, onZoom }: { shots: Shot[]; index: number; onIndex: (i: number) => void; onZoom: () => void }) {
  const touch = useRef<number | null>(null);
  const strip = useRef<HTMLDivElement>(null);
  const shot = shots[index];
  const many = shots.length > 1;

  // La vignette active reste visible quand le film dépasse
  useEffect(() => {
    const el = strip.current?.children[index] as HTMLElement | undefined;
    if (el && strip.current) strip.current.scrollTo({ left: el.offsetLeft - strip.current.clientWidth / 2 + el.clientWidth / 2, behavior: "smooth" });
  }, [index]);

  return (
    <div className="flex min-w-0 shrink-0 flex-col bg-background lg:min-h-0 lg:flex-1 lg:border-r">
      <div
        className="group relative flex aspect-[16/11] min-h-0 items-center justify-center p-2 sm:p-4 lg:aspect-auto lg:flex-1"
        onTouchStart={(e) => (touch.current = e.touches.length === 1 ? e.touches[0].clientX : null)}
        onTouchEnd={(e) => {
          const dx = touch.current === null ? 0 : e.changedTouches[0].clientX - touch.current;
          touch.current = null;
          if (many && Math.abs(dx) > 40) onIndex(index + (dx < 0 ? 1 : -1));
        }}
      >
        <button
          type="button"
          onClick={onZoom}
          aria-label={`Agrandir : ${shot.label}`}
          className="flex size-full cursor-zoom-in items-center justify-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
        >
          {/* Capture entière, jamais rognée */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img key={shot.src} src={shot.src} alt={`Capture ${shot.label}`} className="size-full object-contain duration-200 animate-in fade-in-0" />
        </button>
        <span className="pointer-events-none absolute right-4 top-4 rounded-md bg-black/60 p-1.5 text-white opacity-0 transition-opacity group-hover:opacity-100 max-lg:hidden">
          <Maximize2 className="size-3.5" />
        </span>
        {many &&
          ([-1, 1] as const).map((d) => (
            <button
              key={d}
              type="button"
              aria-label={d < 0 ? "Capture précédente" : "Capture suivante"}
              onClick={() => onIndex(index + d)}
              className={cn(
                "absolute top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white transition-opacity hover:bg-black/80 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:opacity-0 lg:group-hover:opacity-100",
                d < 0 ? "left-3" : "right-3",
              )}
            >
              {d < 0 ? <ChevronLeft className="size-5" /> : <ChevronRight className="size-5" />}
            </button>
          ))}
      </div>
      {many && (
        <div ref={strip} role="group" aria-label="Captures du trade" className="relative flex shrink-0 gap-2 overflow-x-auto px-4 pb-4 pt-1 scrollbar-thin">
          {shots.map((s, i) => (
            <button
              key={i}
              type="button"
              aria-pressed={i === index}
              aria-label={`Capture ${s.label}`}
              onClick={() => onIndex(i)}
              className="group/thumb min-w-[88px] max-w-36 flex-1 text-left focus-visible:outline-none"
            >
              <span
                className={cn(
                  "block aspect-video overflow-hidden rounded-md border bg-muted transition group-focus-visible/thumb:ring-2 group-focus-visible/thumb:ring-ring",
                  i === index ? "border-info ring-1 ring-info" : "opacity-75 group-hover/thumb:opacity-100",
                )}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={s.src} alt="" decoding="async" className="size-full object-cover" />
              </span>
              <span className={cn("mt-1.5 block truncate text-[12px]", i === index ? "font-medium text-info" : "text-muted-foreground")}>{s.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Récit du trade : chaque étape avec ses points ; un clic affiche sa capture. */
function Story({ analysis, shots, index, onIndex }: { analysis: SheetTrade["analysis"]; shots: Shot[]; index: number; onIndex: (i: number) => void }) {
  const steps: { key: StepKey; title: string; points: string[] }[] = [
    { key: "htf", title: "HTF", points: analysis?.htf.points ?? [] },
    { key: "ltf", title: "LTF", points: analysis?.ltf.points ?? [] },
    { key: "entry", title: "Entry", points: analysis?.entry.points ?? [] },
    ...Array.from({ length: Math.max(analysis?.management.length ?? 0, analysis?.managementShots?.length ?? 0) }, (_, i) => ({
      key: `m${i + 1}` as const,
      title: `Management M${i + 1}`,
      points: [analysis?.management[i] ?? ""],
    })),
    { key: "close", title: "Close", points: analysis?.close?.points ?? [] },
    { key: "after", title: "Après, dans le bilan", points: [] },
  ];
  const filled = steps
    .map((s) => ({ ...s, points: s.points.filter((p) => p.trim()), shot: shots.findIndex((x) => x.step === s.key) }))
    .filter((s) => s.points.length || s.shot >= 0);
  if (!filled.length) return <p className="text-[13px] text-muted-foreground">Non remplie</p>;

  return (
    <ol>
      {filled.map((s, k) => {
        const active = shots[index]?.step === s.key;
        const head = (
          <>
            <span className={cn("text-[13px] font-medium", active && "text-info")}>{s.title}</span>
            {s.shot >= 0 && (
              <span className={cn("ml-auto inline-flex items-center gap-1 text-[12px]", active ? "text-info" : "text-muted-foreground group-hover:text-foreground")}>
                <Images className="size-3.5" /> {active ? "Affichée" : "Voir"}
              </span>
            )}
          </>
        );
        return (
          <li key={s.key} className="relative pb-5 pl-6 last:pb-0">
            {k < filled.length - 1 && <span aria-hidden className="absolute bottom-0 left-[4px] top-4 w-px bg-border" />}
            <span aria-hidden className={cn("absolute left-0 top-[6px] size-[9px] rounded-full border-2", active ? "border-info bg-info" : "border-muted-foreground/60 bg-card")} />
            {s.shot >= 0 ? (
              <button
                type="button"
                onClick={() => onIndex(s.shot)}
                className="group flex w-full items-center rounded text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
              >
                {head}
              </button>
            ) : (
              <p className="flex items-center">{head}</p>
            )}
            {s.points.map((p, i) => (
              <p key={i} className="mt-1 whitespace-pre-wrap break-words text-[13px] leading-relaxed text-foreground/85">
                {p}
              </p>
            ))}
          </li>
        );
      })}
    </ol>
  );
}

/** Lecture d'un trade : les captures en grand d'un côté, le résultat et le récit de l'autre. */
export function TradeDetail({ value, onClose }: { value: SheetTrade; onClose: () => void }) {
  const { trade, pos, trader, analysis, shots } = value;
  const { data, trader: activeTrader } = useTrackRecord();
  const { openEditTrade, openEditPosition, openTradeSheet, sheetOrder } = useUI();
  // Capture choisie, propre à chaque trade : en changeant de trade on repart de la principale
  const [picked, setPicked] = useState({ id: trade.id, index: 0 });
  const [zoom, setZoom] = useState(false);
  const index = picked.id === trade.id ? Math.min(picked.index, Math.max(shots.length - 1, 0)) : 0;
  const setIndex = (i: number) => shots.length && setPicked({ id: trade.id, index: (i + shots.length) % shots.length });

  // ← → d'une capture à l'autre, où que soit le focus, sauf si une fenêtre (formulaire…) est ouverte par-dessus
  useEffect(() => {
    if (shots.length < 2) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.key !== "ArrowLeft" && e.key !== "ArrowRight") || e.metaKey || e.ctrlKey || e.altKey) return;
      if (document.querySelectorAll("[role=dialog]").length > (zoom ? 2 : 1)) return;
      e.preventDefault();
      setIndex(index + (e.key === "ArrowRight" ? 1 : -1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const c = data.currency;
  const sc = setupScore(trade.confluences, trader);
  const account = accountsOf(trader).find((a) => a.id === (trade.accountId ?? MAIN))?.name ?? "—";
  const exits = trade.exits && trade.exits.length > 1 ? trade.exits : null;
  const rank = sheetOrder.indexOf(trade.id);
  const wide = shots.length > 0;

  return (
    <SheetContent
      aria-describedby={undefined}
      hideClose
      className={cn("inset-y-0 right-0 w-full rounded-none border-y-0 border-r-0 bg-card sm:inset-y-3 sm:right-3 sm:rounded-xl sm:border", wide ? "max-w-none sm:w-[calc(100%-1.5rem)]" : "max-w-[420px]")}
    >
      <header className="flex h-14 shrink-0 items-center gap-2.5 border-b pl-5 pr-3">
        <SheetTitle className="text-[16px] font-semibold">{trade.pair}</SheetTitle>
        <DirectionTag value={trade.direction} />
        {trade.timeframe && <span className="text-[12px] text-cat">{trade.timeframe}</span>}
        <span className="ml-auto flex items-center gap-1">
          {rank >= 0 && sheetOrder.length > 1 && (
            <span className="mr-1 flex items-center">
              {([-1, 1] as const).map((d) => {
                const next = sheetOrder[rank + d];
                return (
                  <Button
                    key={d}
                    size="icon"
                    variant="ghost"
                    className={cn("size-8", !next && "opacity-30")}
                    aria-label={d < 0 ? "Trade précédent de la liste" : "Trade suivant de la liste"}
                    aria-disabled={!next}
                    onClick={() => next && openTradeSheet(next)}
                  >
                    {d < 0 ? <ChevronUp /> : <ChevronDown />}
                  </Button>
                );
              })}
              <span className="tabular ml-1 whitespace-nowrap text-[12px] text-muted-foreground max-sm:hidden">
                {rank + 1} / {sheetOrder.length}
              </span>
            </span>
          )}
          {/* Chacun ne modifie que ses trades : la fiche peut être ouverte depuis la vue binôme */}
          {trade.traderId === activeTrader && (
            <Button size="sm" variant="ghost" aria-label="Modifier" onClick={() => (pos ? openEditPosition(pos) : openEditTrade(trade))}>
              <Pencil /> <span className="max-sm:hidden">Modifier</span>
            </Button>
          )}
          <Button size="icon" variant="ghost" className="size-8" aria-label="Fermer la fiche" onClick={onClose}>
            <X />
          </Button>
        </span>
      </header>

      <div key={trade.id} className="flex min-h-0 flex-1 flex-col overflow-y-auto scrollbar-thin lg:flex-row lg:overflow-hidden">
        {wide && <Stage shots={shots} index={index} onIndex={setIndex} onZoom={() => setZoom(true)} />}

        <div className={cn("shrink-0 px-5 pb-8 pt-5 scrollbar-thin lg:overflow-y-auto", wide ? "lg:w-[390px]" : "lg:w-full")}>
          {pos ? (
            <p className="num-hero text-[28px] text-info">En cours</p>
          ) : (
            <p className="flex items-baseline gap-3">
              <span className={cn("num-hero text-[34px]", pnlClass(trade.pnl))}>{money(trade.pnl, c, { sign: true })}</span>
              <span className={cn("tabular text-[16px] font-medium", pnlClass(trade.r))}>{rMultiple(trade.r)}</span>
            </p>
          )}
          <p className="mt-2 flex items-center gap-1.5 text-[12px] text-muted-foreground">
            <TraderDot id={trader.id} /> {trader.name} · {fdate(trade.date, "EEEE d MMMM yyyy · HH:mm")}
          </p>
          {!wide && (
            <p className="mt-4 flex items-center gap-2 rounded-lg bg-muted/60 px-3 py-2.5 text-[12px] text-muted-foreground">
              <ImageOff className="size-4" strokeWidth={1.5} /> Aucune capture sur ce trade
            </p>
          )}

          <Block title="Analyse du trade">
            <Story analysis={analysis} shots={shots} index={index} onIndex={setIndex} />
          </Block>

          <Block title="Notes">
            <p className={cn("whitespace-pre-wrap break-words text-[13px] leading-relaxed", !trade.notes && "text-muted-foreground")}>{trade.notes || "Pas de notes"}</p>
          </Block>

          <Block title="Confluences" hint={<ScoreBar {...sc} />}>
            {sc.picked.length ? (
              <ul className="flex flex-wrap gap-1.5">
                {sc.picked.map((x) => (
                  <li key={x.id} className="rounded-md bg-cat/10 px-2 py-1 text-[12px] text-cat">
                    {x.label} <span className="tabular ml-0.5 text-foreground/80">{x.points > 0 ? `+${x.points}` : x.points}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[13px] text-muted-foreground">Aucune cochée</p>
            )}
          </Block>

          <Block title="Détails">
            <dl className="-mt-2">
              <Fact label="Entrée">{fdate(trade.date, "d MMM · HH:mm")}</Fact>
              <Fact label="Sortie le">{trade.exitDate ? fdate(trade.exitDate, "d MMM · HH:mm") : "—"}</Fact>
              <Fact label="Type de sortie">{exitLabel(trade)}</Fact>
              <Fact label="Stratégie">{trade.followedStrategy === false ? <span className="text-warn">Hors plan</span> : <span className="text-gain">Respectée</span>}</Fact>
              <Fact label="Risque">{trade.riskPercent != null ? <span className="text-info">{String(trade.riskPercent).replace(".", ",")} %</span> : "—"}</Fact>
              <Fact label="Timeframe">{trade.timeframe ? <span className="text-cat">{trade.timeframe}</span> : "—"}</Fact>
              <Fact label="Compte">{account}</Fact>
              {trade.externalId && <Fact label="Source">Myfxbook</Fact>}
            </dl>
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
            {!pos && (
              <div className="flex items-center justify-between py-2.5 text-[12px] text-muted-foreground">
                Note d&apos;exécution
                <StarRating value={trade.rating} size={16} />
              </div>
            )}
          </Block>
        </div>
      </div>

      {/* Capture en plein écran */}
      <DialogPrimitive.Root open={zoom && wide} onOpenChange={setZoom}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-[60] bg-black/90 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
          <DialogPrimitive.Content
            aria-describedby={undefined}
            onClick={() => setZoom(false)}
            className="fixed inset-0 z-[60] flex cursor-zoom-out flex-col items-center justify-center gap-3 p-3 outline-none data-[state=open]:animate-in data-[state=open]:zoom-in-95 sm:p-6"
          >
            <DialogPrimitive.Title className="sr-only">Capture d&apos;écran</DialogPrimitive.Title>
            {wide && (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={shots[index].src} alt="" className="min-h-0 w-full flex-1 object-contain" />
                <p className="text-[13px] font-medium text-white">
                  {shots[index].label}
                  {shots.length > 1 && <span className="tabular ml-2 text-white/60">{index + 1} / {shots.length}</span>}
                </p>
              </>
            )}
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </SheetContent>
  );
}
