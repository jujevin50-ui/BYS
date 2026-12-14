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

  return (
    <Card className={cn("flex flex-col overflow-hidden", a.status === "invalidated" && "opacity-65")}>
      {cover && (
        <button onClick={() => setZoom(!zoom)} className="block border-b bg-muted focus-visible:outline-none">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={cover} alt={`Analyse ${a.pair}`} className={cn("w-full object-cover transition-[max-height] duration-300", zoom ? "max-h-[480px]" : "max-h-36")} />
        </button>
      )}

      <div className="flex items-start justify-between gap-2 p-4 pb-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[15px] font-semibold tracking-tight">{a.pair}</span>
            <Badge variant={a.bias}>{a.bias === "long" ? "▲ Haussier" : "▼ Baissier"}</Badge>
            {a.timeframe && <Badge variant="outline">{a.timeframe}</Badge>}
          </div>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
            <TraderAvatar trader={author} size={16} />
            {author.name}
            {a.strategy && <> · {a.strategy}</>}
            <span className="text-muted-foreground/60">· {formatDistanceToNowStrict(parseISO(a.createdAt), { locale: fr, addSuffix: true })}</span>
          </p>
        </div>
        <div className="flex items-center gap-1">
          <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", expired ? "bg-amber-500/15 text-amber-600 dark:text-amber-400" : STATUS_STYLE[a.status])}>
            {expired ? "Expirée" : ANALYSIS_STATUS_LABELS[a.status]}
          </span>
          {mine && (
          <DropdownMenu>
            <DropdownMenuTrigger aria-label="Options" className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground">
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
          )}
        </div>
      </div>

      <div className="flex-1 space-y-3 px-4 pb-3">
        <p className="line-clamp-3 text-[13px] leading-relaxed text-foreground/85">{a.context}</p>


        {a.confluences.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {a.confluences.map((c) => (
              <span key={c} className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] text-primary">
                ✓ {c}
              </span>
            ))}
          </div>
        )}
        {a.invalidation && (
          <p className="text-[11px] text-muted-foreground">
            <span className="font-medium text-foreground/70">Invalidation :</span> {a.invalidation}
          </p>
        )}
      </div>

      {a.detail && analysisFilled(a.detail) > 0 && (
        <div className="px-4 pb-3">
          <Button variant="ghost" size="sm" className="w-full justify-center border" onClick={() => setDetailOpen(true)}>
            <NotebookText /> Voir l&apos;analyse complète · {analysisFilled(a.detail)} éléments
          </Button>
          <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
            <DialogContent className="max-w-5xl">
              <DialogHeader>
                <DialogTitle>
                  Analyse · {a.pair} · {author.name}
                </DialogTitle>
              </DialogHeader>
              {/* lecture seule */}
              <fieldset disabled className="min-w-0 [&_button]:hidden">
                <AnalysisTemplate value={a.detail} onChange={() => {}} />
              </fieldset>
            </DialogContent>
          </Dialog>
        </div>
      )}

      {/* Avis du binôme */}
      <div className="space-y-2 border-t bg-muted/25 px-4 py-3">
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
        {mine && a.feedback.length === 0 && (
          <p className="text-xs text-muted-foreground">En attente de l&apos;avis de {partner.name}</p>
        )}
        {!mine && (
        <div className="flex items-center gap-1.5">
          <span className="shrink-0 text-[11px] text-muted-foreground">Ton avis</span>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onBlur={() => myFeedback && note !== myFeedback.note && setAnalysisFeedback(a.id, partner.id, myFeedback.vote, note)}
            placeholder="Commentaire…"
            className="h-7 min-w-0 flex-1 rounded-md border bg-card px-2 text-[12px] outline-none focus:border-ring"
          />
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="D'accord"
            aria-pressed={myFeedback?.vote === "up"}
            onClick={() => vote(partner.id, "up")}
            className={cn(myFeedback?.vote === "up" && "bg-gain/15 text-gain hover:bg-gain/20 hover:text-gain")}
          >
            <ThumbsUp />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Pas d'accord"
            aria-pressed={myFeedback?.vote === "down"}
            onClick={() => vote(partner.id, "down")}
            className={cn(myFeedback?.vote === "down" && "bg-loss/15 text-loss hover:bg-loss/20 hover:text-loss")}
          >
            <ThumbsDown />
          </Button>
        </div>
        )}
        {mine && a.status === "watching" && (
          <Button variant="secondary" size="sm" className="w-full" onClick={trigger}>
            <Play /> Déclencher la position
          </Button>
        )}
      </div>
    </Card>
  );
}
