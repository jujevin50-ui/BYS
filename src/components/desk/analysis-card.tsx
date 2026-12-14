"use client";

import { formatDistanceToNowStrict, isBefore, parseISO, startOfDay } from "date-fns";
import { fr } from "date-fns/locale";
import { MoreHorizontal, NotebookText, Play, ThumbsDown, ThumbsUp } from "lucide-react";
import { useState } from "react";
import { TraderAvatar } from "@/components/app/trader-avatar";
import { useUI } from "@/components/app/ui-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AnalysisTemplate, analysisFilled } from "@/components/trades/trade-analysis-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useTrackRecord } from "@/lib/data/store";
import { num, price } from "@/lib/format";
import { ANALYSIS_STATUS_LABELS, type Analysis, type TraderId } from "@/lib/types";
import { cn } from "@/lib/utils";

const STATUS_STYLE: Record<Analysis["status"], string> = {
  watching: "bg-primary/10 text-primary",
  triggered: "bg-gain/10 text-gain",
  invalidated: "bg-muted text-muted-foreground",
};

export function AnalysisCard({ analysis: a }: { analysis: Analysis }) {
  const { data, trader: me, setAnalysisStatus, setAnalysisFeedback, deleteAnalysis } = useTrackRecord();
  const { openAnalysisForm, openNewTrade } = useUI();
  const author = data.traders.find((t) => t.id === a.traderId)!;
  const partner = data.traders.find((t) => t.id !== a.traderId)!;
  /** Seul l'auteur gère sa fiche ; seul le partenaire donne son avis. */
  const mine = a.traderId === me;
  const myFeedback = a.feedback.find((f) => f.traderId === partner.id);
  const [note, setNote] = useState(myFeedback?.note ?? "");
  const [zoom, setZoom] = useState(false);
  const cover = a.screenshot ?? a.detail?.cover ?? a.detail?.htf.screenshot ?? a.detail?.ltf.screenshot ?? a.detail?.entry.screenshot;
  const [detailOpen, setDetailOpen] = useState(false);
  const expired = a.status === "watching" && a.validUntil && isBefore(parseISO(a.validUntil), startOfDay(new Date()));
  const rr =
    a.entry && a.stopLoss && a.takeProfit && a.entry !== a.stopLoss
      ? Math.abs(a.takeProfit - a.entry) / Math.abs(a.entry - a.stopLoss)
      : null;

  const trigger = () =>
    openNewTrade(undefined, {
      mode: "open",
      analysisId: a.id,
      prefill: {
        traderId: a.traderId,
        pair: a.pair,
        direction: a.bias,
        setup: a.strategy,
        entry: a.entry ?? 0,
        stopLoss: a.stopLoss ?? 0,
        takeProfit: a.takeProfit ?? 0,
        notes: a.context,
        screenshot: cover,
        analysis: a.detail,
        timeframe: a.timeframe || undefined,
        // les confluences de la fiche qui existent dans les paramètres du trader sont pré-cochées
        confluences: author.confluences.filter((c) => a.confluences.includes(c.label)).map((c) => c.id),
      },
    });

  const vote = (traderId: TraderId, v: "up" | "down") => {
    const current = a.feedback.find((f) => f.traderId === traderId);
    setAnalysisFeedback(a.id, traderId, current?.vote === v ? null : v, note);
  };

  const shots = [
    { k: "HTF", src: a.detail?.htf.screenshot },
    { k: "LTF", src: a.detail?.ltf.screenshot },
    { k: "Entrée", src: a.detail?.entry.screenshot },
    { k: "Clôture", src: a.detail?.close?.screenshot },
  ].filter((x): x is { k: string; src: string } => !!x.src && x.src !== cover);
  const hasDetail = !!a.detail && analysisFilled(a.detail) > 0;
  const openDetail = () => (hasDetail ? setDetailOpen(true) : setZoom(true));

  return (
    <Card className={cn("flex flex-col overflow-hidden", a.status === "invalidated" && "opacity-65")}>
      {/* Capture principale */}
      <div className="relative">
        {cover ? (
          <button onClick={openDetail} className="block w-full bg-muted focus-visible:outline-none">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={cover} alt={`Analyse ${a.pair}`} className="aspect-video w-full object-cover" />
          </button>
        ) : (
          <div className="h-11" />
        )}
        <div className={cn("absolute left-3 flex items-center gap-1.5", cover ? "top-3" : "top-3.5")}>
          <Badge variant={a.bias} className="shadow-sm backdrop-blur">{a.bias === "long" ? "▲ Haussier" : "▼ Baissier"}</Badge>
          {a.timeframe && <span className="rounded-full bg-background/85 px-2 py-0.5 text-[11px] font-medium shadow-sm backdrop-blur">{a.timeframe}</span>}
          {(expired || a.status !== "watching") && (
            <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium shadow-sm backdrop-blur", expired ? "bg-amber-500/90 text-white" : a.status === "triggered" ? "bg-gain text-white" : "bg-background/85 text-muted-foreground")}>
              {expired ? "Expirée" : ANALYSIS_STATUS_LABELS[a.status]}
            </span>
          )}
        </div>
        {mine && (
          <div className="absolute right-2 top-2">
            <DropdownMenu>
              <DropdownMenuTrigger aria-label="Options" className="rounded-md bg-background/85 p-1 text-foreground shadow-sm backdrop-blur hover:bg-background">
                <MoreHorizontal className="size-4" strokeWidth={1.75} />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => openAnalysisForm(a)}>Modifier la fiche</DropdownMenuItem>
                {a.status !== "triggered" && <DropdownMenuItem onSelect={trigger}>Déclencher une position</DropdownMenuItem>}
                {a.status === "watching" && <DropdownMenuItem onSelect={() => setAnalysisStatus(a.id, "invalidated")}>Marquer invalidée</DropdownMenuItem>}
                {a.status === "invalidated" && <DropdownMenuItem onSelect={() => setAnalysisStatus(a.id, "watching")}>Remettre en surveillance</DropdownMenuItem>}
                <DropdownMenuSeparator />
                <DropdownMenuItem destructive onSelect={() => confirm("Supprimer cette analyse ?") && deleteAnalysis(a.id)}>
                  Supprimer
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </div>

      {/* Autres captures */}
      {shots.length > 0 && (
        <div className="grid grid-cols-4 gap-1.5 px-3 pt-3">
          {shots.map((x) => (
            <button key={x.k} onClick={openDetail} className="group relative overflow-hidden rounded-md border bg-muted">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={x.src} alt={x.k} className="aspect-video w-full object-cover transition-transform group-hover:scale-105" />
              <span className="absolute bottom-0.5 left-0.5 rounded bg-background/85 px-1 text-[10px] font-medium">{x.k}</span>
            </button>
          ))}
        </div>
      )}

      <div className="space-y-1 px-4 pb-3 pt-3">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[16px] font-semibold tracking-tight">{a.pair}</span>
          <span className="text-[11px] text-muted-foreground">{formatDistanceToNowStrict(parseISO(a.createdAt), { locale: fr, addSuffix: true })}</span>
        </div>
        {a.strategy && <p className="text-xs text-muted-foreground">{a.strategy}{a.confluences.length > 0 && ` · ${a.confluences.length} confluence${a.confluences.length > 1 ? "s" : ""}`}</p>}
        {a.context && <p className="line-clamp-2 pt-1 text-[13px] leading-relaxed text-foreground/80">{a.context}</p>}
        {hasDetail && (
          <button onClick={() => setDetailOpen(true)} className="inline-flex items-center gap-1 pt-1 text-[12px] font-medium text-primary hover:underline">
            <NotebookText className="size-3.5" /> Voir l&apos;analyse complète
          </button>
        )}
      </div>

      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="max-w-5xl">
          <DialogHeader>
            <DialogTitle>
              Analyse · {a.pair} · {author.name}
            </DialogTitle>
          </DialogHeader>
          {a.detail && (
            <fieldset disabled className="min-w-0 [&_button]:hidden">
              <AnalysisTemplate value={a.detail} onChange={() => {}} />
            </fieldset>
          )}
        </DialogContent>
      </Dialog>
      <Dialog open={zoom} onOpenChange={setZoom}>
        <DialogContent className="max-w-6xl p-2">
          <DialogHeader className="sr-only"><DialogTitle>{a.pair}</DialogTitle></DialogHeader>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {cover && <img src={cover} alt={a.pair} className="w-full rounded-md" />}
        </DialogContent>
      </Dialog>

      {/* Avis du binôme + action */}
      <div className="mt-auto space-y-2 border-t px-4 py-3">
        {a.feedback.map((f) => {
          const who = data.traders.find((t) => t.id === f.traderId)!;
          return (
            <p key={f.traderId} className="flex items-start gap-2 text-xs">
              <TraderAvatar trader={who} size={16} className="mt-px" />
              <span>
                <span className={cn("font-medium", f.vote === "up" ? "text-gain" : "text-loss")}>
                  {f.vote === "up" ? "D'accord" : "Pas d'accord"}
                </span>
                {f.note && <span className="text-muted-foreground"> — {f.note}</span>}
              </span>
            </p>
          );
        })}
        {!mine && (
          <div className="flex items-center gap-1.5">
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              onBlur={() => myFeedback && note !== myFeedback.note && setAnalysisFeedback(a.id, partner.id, myFeedback.vote, note)}
              placeholder="Ton avis…"
              className="h-7 min-w-0 flex-1 rounded-md border bg-card px-2 text-[12px] outline-none focus:border-ring"
            />
            <Button variant="ghost" size="icon-sm" aria-label="D'accord" aria-pressed={myFeedback?.vote === "up"} onClick={() => vote(partner.id, "up")}
              className={cn(myFeedback?.vote === "up" && "bg-gain/15 text-gain hover:bg-gain/20 hover:text-gain")}>
              <ThumbsUp />
            </Button>
            <Button variant="ghost" size="icon-sm" aria-label="Pas d'accord" aria-pressed={myFeedback?.vote === "down"} onClick={() => vote(partner.id, "down")}
              className={cn(myFeedback?.vote === "down" && "bg-loss/15 text-loss hover:bg-loss/20 hover:text-loss")}>
              <ThumbsDown />
            </Button>
          </div>
        )}
        {mine && a.status === "watching" && (
          <Button size="sm" className="w-full" onClick={trigger}>
            <Play /> Déclencher la position
          </Button>
        )}
      </div>
    </Card>
  );
}
