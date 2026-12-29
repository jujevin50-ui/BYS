"use client";

import { CancelAnalysisDialog } from "@/components/desk/cancel-analysis-dialog";
import { DirectionTag } from "@/components/ui/direction";
import { HoldMenuItem } from "@/components/ui/hold-button";
import { formatDistanceToNowStrict, isBefore, parseISO, startOfDay } from "date-fns";
import { fr } from "date-fns/locale";
import { MoreHorizontal, Play, ThumbsDown, ThumbsUp } from "lucide-react";
import { useState } from "react";
import { TraderAvatar } from "@/components/app/trader-avatar";
import { useUI } from "@/components/app/ui-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { AnalysisTemplate } from "@/components/trades/trade-analysis-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useTrackRecord } from "@/lib/data/store";
import { ANALYSIS_STATUS_LABELS, type Analysis, type TraderId } from "@/lib/types";
import { cn } from "@/lib/utils";

const STATUS_STYLE: Record<Analysis["status"], string> = {
  watching: "bg-info/10 text-info",
  triggered: "bg-info/10 text-info",
  invalidated: "bg-muted text-muted-foreground",
};

export function AnalysisSheet({ analysis: a, onClose }: { analysis: Analysis | null; onClose: () => void }) {
  if (!a) return <Sheet open={false} />;
  return <Inner a={a} onClose={onClose} />;
}

function Inner({ a, onClose }: { a: Analysis; onClose: () => void }) {
  const { data, trader: me, setAnalysisStatus, setAnalysisFeedback, deleteAnalysis } = useTrackRecord();
  const { openAnalysisForm, openNewTrade } = useUI();
  const author = data.traders.find((t) => t.id === a.traderId)!;
  const partner = data.traders.find((t) => t.id !== a.traderId)!;
  /** Seul l'auteur gère sa fiche ; seul le partenaire donne son avis. */
  const mine = a.traderId === me;
  const myFeedback = a.feedback.find((f) => f.traderId === partner.id);
  const [cancelling, setCancelling] = useState(false);
  const [note, setNote] = useState(myFeedback?.note ?? "");
  const cover = a.screenshot ?? a.detail?.cover ?? a.detail?.htf.screenshot ?? a.detail?.ltf.screenshot ?? a.detail?.entry.screenshot;
  const expired = a.status === "watching" && a.validUntil && isBefore(parseISO(a.validUntil), startOfDay(new Date()));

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
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="max-w-2xl">
        <SheetHeader className="border-b pb-4">
          <div className="flex items-center gap-2 pr-8">
            <SheetTitle className="text-lg font-semibold tracking-tight">{a.pair}</SheetTitle>
            <DirectionTag value={a.bias} label={a.bias === "long" ? "Haussier" : "Baissier"} />
            {a.timeframe && <Badge variant="cat">{a.timeframe}</Badge>}
            {(expired || a.status !== "watching") && (
              <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", expired ? "bg-warn/15 text-warn" : STATUS_STYLE[a.status])}>
                {expired ? "Expirée" : ANALYSIS_STATUS_LABELS[a.status]}
              </span>
            )}
          </div>
          <SheetDescription className="mt-1 flex items-center gap-1.5 text-xs">
            <TraderAvatar trader={author} size={16} />
            {author.name}
            {a.strategy && <> · <span className="text-cat">{a.strategy}</span></>} · {formatDistanceToNowStrict(parseISO(a.createdAt), { locale: fr, addSuffix: true })}
          </SheetDescription>
          {mine && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {a.status === "watching" && (
                <Button size="sm" onClick={() => { trigger(); onClose(); }}>
                  <Play /> Déclencher la position
                </Button>
              )}
              <Button size="sm" variant="secondary" onClick={() => { openAnalysisForm(a); onClose(); }}>
                Modifier
              </Button>
              {a.status === "watching" && (
                <Button size="sm" variant="secondary" onClick={() => setCancelling(true)}>
                  Annuler l&apos;analyse
                </Button>
              )}
              <DropdownMenu>
                <DropdownMenuTrigger aria-label="Options" className="rounded-md border px-1.5 text-muted-foreground hover:bg-accent hover:text-foreground">
                  <MoreHorizontal className="size-4" strokeWidth={1.75} />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  {a.status === "invalidated" && <DropdownMenuItem onSelect={() => setAnalysisStatus(a.id, "watching")}>Remettre en surveillance</DropdownMenuItem>}
                  {a.status === "invalidated" && <DropdownMenuSeparator />}
                  <HoldMenuItem onConfirm={() => { deleteAnalysis(a.id); onClose(); }} />
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )}
        </SheetHeader>

        <SheetBody className="space-y-5 p-5">
          {a.status === "invalidated" && (
            <section className="rounded-lg border bg-muted/30 p-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Pourquoi annulée</h4>
                {mine && (
                  <Button size="sm" variant="ghost" className="h-6 text-[12px] text-info" onClick={() => setCancelling(true)}>
                    {a.cancelReason ? "Modifier la raison" : "Ajouter une raison"}
                  </Button>
                )}
              </div>
              <p className={cn("mt-1 whitespace-pre-line break-words text-[13px] leading-relaxed", !a.cancelReason && "text-muted-foreground")}>
                {a.cancelReason || "Raison non renseignée."}
              </p>
            </section>
          )}
          {a.context && <p className="text-[13px] leading-relaxed text-foreground/85">{a.context}</p>}
          {(a.confluences.length > 0 || a.invalidation) && (
            <dl className="grid gap-3 rounded-lg border bg-muted/30 p-3 text-[12px] sm:grid-cols-2">
              {a.confluences.length > 0 && (
                <div>
                  <dt className="mb-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Confluences</dt>
                  <dd className="space-y-0.5">{a.confluences.map((c) => <p key={c} className="text-cat">✓ {c}</p>)}</dd>
                </div>
              )}
              {a.invalidation && (
                <div>
                  <dt className="mb-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Invalidation</dt>
                  <dd>{a.invalidation}</dd>
                </div>
              )}
            </dl>
          )}
          {a.detail ? (
            <fieldset disabled className="min-w-0 [&_[data-add-shot]]:hidden [&_button]:pointer-events-none">
              <AnalysisTemplate preTrade={a.status !== "triggered"} value={a.detail} onChange={() => {}} />
            </fieldset>
          ) : (
            cover && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={cover} alt={a.pair} className="w-full rounded-lg border" />
            )
          )}

          <section className="rounded-lg border">
            <h4 className="border-b px-3 py-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Avis de {partner.name}</h4>
            <div className="space-y-2 p-3">
              {a.feedback.map((f) => (
                <p key={f.traderId} className="text-[13px]">
                  <span className={cn("font-medium", f.vote === "up" ? "text-gain" : "text-loss")}>{f.vote === "up" ? "👍 D'accord" : "👎 Pas d'accord"}</span>
                  {f.note && <span className="text-muted-foreground"> — {f.note}</span>}
                </p>
              ))}
              {mine && a.feedback.length === 0 && <p className="text-[13px] text-muted-foreground">Pas encore d&apos;avis.</p>}
              {!mine && (
                <div className="flex items-center gap-1.5">
                  <input
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    onBlur={() => myFeedback && note !== myFeedback.note && setAnalysisFeedback(a.id, partner.id, myFeedback.vote, note)}
                    placeholder="Ton commentaire…"
                    className="h-8 min-w-0 flex-1 rounded-md border bg-card px-2.5 text-[13px] outline-none focus:border-ring"
                  />
                  <Button variant="secondary" size="icon-sm" aria-label="D'accord" aria-pressed={myFeedback?.vote === "up"} onClick={() => vote(partner.id, "up")}
                    className={cn(myFeedback?.vote === "up" && "bg-gain/15 text-gain hover:bg-gain/20 hover:text-gain")}>
                    <ThumbsUp />
                  </Button>
                  <Button variant="secondary" size="icon-sm" aria-label="Pas d'accord" aria-pressed={myFeedback?.vote === "down"} onClick={() => vote(partner.id, "down")}
                    className={cn(myFeedback?.vote === "down" && "bg-loss/15 text-loss hover:bg-loss/20 hover:text-loss")}>
                    <ThumbsDown />
                  </Button>
                </div>
              )}
            </div>
          </section>
        </SheetBody>
        {cancelling && <CancelAnalysisDialog analysis={a} onClose={() => setCancelling(false)} />}
      </SheetContent>
    </Sheet>
  );
}
