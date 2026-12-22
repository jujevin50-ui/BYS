"use client";

import { DirectionTag } from "@/components/ui/direction";
import { formatDistanceToNowStrict, isBefore, parseISO, startOfDay } from "date-fns";
import { fr } from "date-fns/locale";
import { ImageOff, MessageSquare, Plus, ThumbsDown, ThumbsUp } from "lucide-react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useState } from "react";
import { AccountMenu, PageHeader } from "@/components/app/page-header";
import { TraderAvatar } from "@/components/app/trader-avatar";
import { useUI } from "@/components/app/ui-state";
import { AnalysisSheet } from "@/components/desk/analysis-sheet";
import { DailyReviews } from "@/components/desk/daily-reviews";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { filterAccount } from "@/lib/accounts";
import { useTrackRecord } from "@/lib/data/store";
import { ANALYSIS_STATUS_LABELS, type Analysis, type TraderId } from "@/lib/types";
import { isOneOf, usePersistentState } from "@/lib/use-persistent-state";
import { cn } from "@/lib/utils";

type Filter = "active" | "cancelled" | "history";

const isExpired = (a: Analysis) =>
  a.status === "watching" && !!a.validUntil && isBefore(parseISO(a.validUntil), startOfDay(new Date()));
const isActive = (a: Analysis) => a.status === "watching" && !isExpired(a);
const isCancelled = (a: Analysis) => a.status === "invalidated";
const cancelledAt = (a: Analysis) => a.cancelledAt ?? a.updatedAt;
const MATCH: Record<Filter, (a: Analysis) => boolean> = { active: isActive, cancelled: isCancelled, history: (a) => !isActive(a) };
const SCOPE: Record<Filter, string> = { active: "en surveillance", cancelled: "annulée", history: "dans l'historique" };
const coverOf = (a: Analysis) =>
  a.screenshot ?? a.detail?.cover ?? a.detail?.htf.screenshot ?? a.detail?.ltf.screenshot ?? a.detail?.entry.screenshot;
const ago = (iso: string) => formatDistanceToNowStrict(parseISO(iso), { locale: fr });

function SectionHead({ title, count, children }: { title: string; count?: number; children?: React.ReactNode }) {
  return (
    <div className="mb-2.5 flex flex-wrap items-center gap-2">
      <h2 className="text-[13px] font-semibold">{title}</h2>
      {count !== undefined && <span className="rounded-md bg-muted px-1.5 text-[11px] font-medium tabular text-muted-foreground">{count}</span>}
      <div className="ml-auto flex items-center gap-2">{children}</div>
    </div>
  );
}

/* ----------------------------- Positions ----------------------------- */

function Positions() {
  const { data, trader: me, accountFilter } = useTrackRecord();
  const { setClosingPositionId, openEditPosition, openTradeSheet } = useUI();
  const traders = Object.fromEntries(data.traders.map((t) => [t.id, t]));
  const list = [...filterAccount(data.openPositions, accountFilter)].sort(
    (a, b) => Number(b.traderId === me) - Number(a.traderId === me) || b.date.localeCompare(a.date),
  );

  return (
    <section>
      <SectionHead title="Positions ouvertes" count={list.length}>
        <AccountMenu size="sm" />
      </SectionHead>
      <div className="overflow-hidden rounded-xl border bg-card">
        {list.length === 0 ? (
          <p className="px-4 py-3 text-[13px] text-muted-foreground">{accountFilter === "all" ? "Aucune position ouverte. Déclenche une analyse pour en ouvrir une." : "Aucune position ouverte sur ce compte."}</p>
        ) : (
          <table className="w-full text-[13px]">
            <thead className="bg-muted/40 text-[11px] text-muted-foreground">
              <tr>
                <th className="h-8 pl-4 text-left font-medium">Trader</th>
                <th className="px-3 text-left font-medium">Paire</th>
                <th className="px-3 text-left font-medium">Sens</th>
                <th className="hidden px-3 text-left font-medium md:table-cell">Setup</th>
                <th className="hidden px-3 text-left font-medium sm:table-cell">TF</th>
                <th className="px-3 text-right font-medium">Ouverte depuis</th>
                <th className="w-px pr-3" />
              </tr>
            </thead>
            <tbody>
              {list.map((p) => {
                const t = traders[p.traderId];
                const mine = p.traderId === me;
                return (
                  <tr key={p.id} className="group relative cursor-pointer border-t transition-colors hover:bg-muted/40" onClick={() => openTradeSheet(p.id)}>
                    <td className="relative py-2 pl-4">
                      <span className="flex items-center gap-2">
                        <TraderAvatar trader={t} size={18} />
                        <span className="font-medium">{t.name}</span>
                      </span>
                    </td>
                    <td className="px-3 font-semibold">{p.pair}</td>
                    <td className="px-3">
                      <DirectionTag value={p.direction} />
                    </td>
                    <td className="hidden px-3 text-cat md:table-cell">{p.setup || "—"}</td>
                    <td className="hidden px-3 text-cat sm:table-cell">{p.timeframe || "—"}</td>
                    <td className="whitespace-nowrap px-3 text-right tabular"><span className="inline-flex items-center gap-1.5 text-info"><span className="size-1.5 animate-pulse rounded-full bg-info" />{ago(p.date)}</span></td>
                    <td className="whitespace-nowrap py-1.5 pr-3 text-right">
                      {mine ? (
                        <span className="inline-flex gap-1" onClick={(e) => e.stopPropagation()}>
                          <Button size="sm" variant="ghost" className="h-7 text-muted-foreground" onClick={() => openEditPosition(p)}>
                            Modifier
                          </Button>
                          <Button size="sm" className="h-7" onClick={() => setClosingPositionId(p.id)}>
                            Clôturer
                          </Button>
                        </span>
                      ) : (
                        <span className="pr-2 text-[11px] text-muted-foreground">lecture seule</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}

/* ------------------------------ Analyses ----------------------------- */

function Tile({ a, dim, onOpen }: { a: Analysis; dim?: boolean; onOpen: () => void }) {
  const cover = coverOf(a);
  const fb = a.feedback[0];
  const expired = isExpired(a);

  const [zoom, setZoom] = useState(false);

  return (
    <div
      className={cn(
        "grid w-full grid-cols-[minmax(0,2fr)_minmax(0,3fr)] overflow-hidden rounded-xl border bg-card text-left transition-all hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
        dim && "opacity-60",
      )}
    >
      {/* Infos à gauche → ouvre l'analyse */}
      <button type="button" onClick={onOpen} className="flex min-w-0 flex-col gap-2 p-3.5 text-left transition-colors hover:bg-muted/40 focus-visible:outline-none">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[16px] font-semibold tracking-tight">{a.pair}</span>
          <DirectionTag value={a.bias} />
          {a.timeframe && <span className="rounded bg-cat/10 px-1 text-[10px] font-medium text-cat">{a.timeframe}</span>}
        </div>
        {(expired || a.status !== "watching") && (
          <span
            className={cn(
              "w-fit rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
              expired ? "bg-warn/15 text-warn" : a.status === "triggered" ? "bg-info/15 text-info" : "bg-muted text-muted-foreground",
            )}
          >
            {expired ? "Expirée" : ANALYSIS_STATUS_LABELS[a.status]}
          </span>
        )}
        {a.strategy && <p className="truncate text-[12px] font-medium text-cat">{a.strategy}</p>}
        <p className={cn("text-[12px] leading-snug text-muted-foreground", isCancelled(a) ? "line-clamp-2" : "line-clamp-4")}>{a.context || "—"}</p>
        {isCancelled(a) && (
          <div className="text-[12px] leading-snug">
            <p className="text-[11px] font-medium text-muted-foreground">Pourquoi annulée</p>
            <p className={cn("line-clamp-4 break-words", !a.cancelReason && "text-muted-foreground")}>{a.cancelReason || "Raison non renseignée"}</p>
          </div>
        )}
        <div className="mt-auto flex items-center gap-2 border-t pt-2 text-[11px] text-muted-foreground">
          {fb ? (
            fb.vote === "up" ? <ThumbsUp className="size-3 text-gain" /> : <ThumbsDown className="size-3 text-loss" />
          ) : (
            <MessageSquare className="size-3 opacity-50" />
          )}
          <span>{isCancelled(a) ? `Annulée il y a ${ago(cancelledAt(a))}` : `il y a ${ago(a.createdAt)}`}</span>
        </div>
      </button>
      {/* Capture à droite → l'ouvre en grand */}
      <button
        type="button"
        onClick={() => (cover ? setZoom(true) : onOpen())}
        className="group relative flex min-h-[170px] cursor-zoom-in items-center overflow-hidden border-l bg-muted focus-visible:outline-none"
      >
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cover} alt="" className="block h-auto w-full transition-transform duration-300 group-hover:scale-[1.02]" />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-gradient-to-br from-muted to-muted/40 text-muted-foreground">
            <ImageOff className="size-5" strokeWidth={1.5} />
            <span className="text-[11px]">Pas de capture</span>
          </div>
        )}
      </button>

      <DialogPrimitive.Root open={zoom} onOpenChange={setZoom}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0" />
          <DialogPrimitive.Content
            aria-describedby={undefined}
            onClick={() => setZoom(false)}
            className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-3 p-6 data-[state=open]:animate-in data-[state=open]:zoom-in-95"
          >
            <DialogPrimitive.Title className="sr-only">Capture d'écran</DialogPrimitive.Title>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {cover && <img src={cover} alt="" className="max-h-[calc(100%-2.5rem)] max-w-full rounded-lg shadow-2xl" />}
            <p className="text-[13px] font-medium text-white">{a.pair} · {a.bias === "long" ? "Long" : "Short"}{a.timeframe ? ` · ${a.timeframe}` : ""}</p>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </div>
  );
}

/** Colonne d'un trader : bandeau à sa couleur + ses analyses */
function TraderColumn({ id, filter, onOpen }: { id: TraderId; filter: Filter; onOpen: (id: string) => void }) {
  const { data, trader: me } = useTrackRecord();
  const { openAnalysisForm } = useUI();
  const member = data.traders.find((t) => t.id === id)!;
  const list = data.analyses
    .filter((a) => a.traderId === id && MATCH[filter](a))
    .sort((a, b) => (filter === "cancelled" ? cancelledAt(b).localeCompare(cancelledAt(a)) : b.createdAt.localeCompare(a.createdAt)));
  const mine = id === me;

  return (
    <div className={cn("min-w-0 rounded-2xl border p-3", id === "a" ? "border-traderA/25 bg-traderA/[0.04]" : "border-traderB/25 bg-traderB/[0.04]")}>
      <div className="mb-3 flex items-center gap-2.5 px-1">
        <span className={cn("h-7 w-1 rounded-full", id === "a" ? "bg-traderA" : "bg-traderB")} />
        <TraderAvatar trader={member} size={26} />
        <div className="min-w-0">
          <p className="text-[14px] font-semibold leading-tight">
            {member.name}
            {mine && <span className="ml-1.5 text-[11px] font-normal text-muted-foreground">(moi)</span>}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {list.length} analyse{list.length > 1 ? "s" : ""} {SCOPE[filter]}{filter === "cancelled" && list.length > 1 ? "s" : ""}
          </p>
        </div>
        {mine && filter === "active" && (
          <Button size="sm" variant="secondary" className="ml-auto" onClick={() => openAnalysisForm()}>
            <Plus /> Analyse
          </Button>
        )}
      </div>
      {list.length ? (
        <div className="space-y-3">
          {list.map((a) => (
            <Tile key={a.id} a={a} dim={filter === "history" && isCancelled(a)} onOpen={() => onOpen(a.id)} />
          ))}
        </div>
      ) : (
        <p className="rounded-xl border border-dashed bg-card/60 py-8 text-center text-[13px] text-muted-foreground">
          {filter === "active" ? (mine ? "Aucune analyse en surveillance." : `${member.name} n'a pas d'analyse en surveillance.`) : filter === "cancelled" ? "Aucune analyse annulée." : "Rien dans l'historique."}
        </p>
      )}
    </div>
  );
}

function Analyses({ onOpen }: { onOpen: (id: string) => void }) {
  const { data, trader: me } = useTrackRecord();
  const [filter, setFilter] = usePersistentState<Filter>("tr-desk-filter", "active", isOneOf("active", "cancelled", "history"));
  const members = [...data.traders].sort((a, b) => Number(b.id === me) - Number(a.id === me));

  return (
    <section>
      <SectionHead title="Analyses">
        <Segmented
          size="sm"
          aria-label="Statut"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "active", label: "En surveillance" },
            { value: "cancelled", label: "Annulées" },
            { value: "history", label: "Historique" },
          ]}
        />
      </SectionHead>
      <div className="grid gap-4 xl:grid-cols-2">
        {members.map((m) => (
          <TraderColumn key={m.id} id={m.id} filter={filter} onOpen={onOpen} />
        ))}
      </div>
    </section>
  );
}

export default function DeskPage() {
  const { data } = useTrackRecord();
  const { openAnalysisForm } = useUI();
  const [openId, setOpenId] = useState<string | null>(null);
  const opened = data.analyses.find((a) => a.id === openId) ?? null;

  return (
    <>
      <PageHeader
        title="Desk"
        period={false}
        actions={
          <Button size="sm" onClick={() => openAnalysisForm()}>
            <Plus /> Analyse
          </Button>
        }
      />
      <div className="space-y-7">
        <Positions />
        <Analyses onOpen={setOpenId} />
        <DailyReviews days={4} compact />
      </div>
      <AnalysisSheet analysis={opened} onClose={() => setOpenId(null)} />
    </>
  );
}
