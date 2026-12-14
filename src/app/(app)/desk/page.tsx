"use client";

import { formatDistanceToNowStrict, isBefore, parseISO, startOfDay } from "date-fns";
import { fr } from "date-fns/locale";
import { ImageOff, MessageSquare, Plus, ThumbsDown, ThumbsUp } from "lucide-react";
import { useState } from "react";
import { PageHeader } from "@/components/app/page-header";
import { TraderAvatar } from "@/components/app/trader-avatar";
import { useUI } from "@/components/app/ui-state";
import { AnalysisSheet } from "@/components/desk/analysis-sheet";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { useTrackRecord } from "@/lib/data/store";
import { ANALYSIS_STATUS_LABELS, type Analysis, type TraderId } from "@/lib/types";
import { cn } from "@/lib/utils";

type Filter = "active" | "history";

const isExpired = (a: Analysis) =>
  a.status === "watching" && !!a.validUntil && isBefore(parseISO(a.validUntil), startOfDay(new Date()));
const isActive = (a: Analysis) => a.status === "watching" && !isExpired(a);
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
  const { data, trader: me } = useTrackRecord();
  const { setClosingPositionId, openEditPosition } = useUI();
  const traders = Object.fromEntries(data.traders.map((t) => [t.id, t]));
  const list = [...data.openPositions].sort(
    (a, b) => Number(b.traderId === me) - Number(a.traderId === me) || b.date.localeCompare(a.date),
  );

  return (
    <section>
      <SectionHead title="Positions ouvertes" count={list.length} />
      <div className="overflow-hidden rounded-xl border bg-card">
        {list.length === 0 ? (
          <p className="px-4 py-3 text-[13px] text-muted-foreground">Aucune position ouverte. Déclenche une analyse pour en ouvrir une.</p>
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
                  <tr key={p.id} className="group relative border-t">
                    <td className="relative py-2 pl-4">
                      <span className="flex items-center gap-2">
                        <TraderAvatar trader={t} size={18} />
                        <span className="font-medium">{t.name}</span>
                      </span>
                    </td>
                    <td className="px-3 font-semibold">{p.pair}</td>
                    <td className="px-3">
                      <span className={cn("text-[12px] font-medium", p.direction === "long" ? "text-gain" : "text-loss")}>
                        {p.direction === "long" ? "▲ Long" : "▼ Short"}
                      </span>
                    </td>
                    <td className="hidden px-3 text-muted-foreground md:table-cell">{p.setup || "—"}</td>
                    <td className="hidden px-3 text-muted-foreground sm:table-cell">{p.timeframe || "—"}</td>
                    <td className="whitespace-nowrap px-3 text-right tabular text-muted-foreground">{ago(p.date)}</td>
                    <td className="whitespace-nowrap py-1.5 pr-3 text-right">
                      {mine ? (
                        <span className="inline-flex gap-1">
                          <Button size="sm" variant="ghost" className="h-7 text-muted-foreground" onClick={() => openEditPosition(p)}>
                            Modifier
                          </Button>
                          <Button size="sm" className="h-7" onClick={() => setClosingPositionId(p.id)}>
                            Clôturer
                          </Button>
                        </span>
                      ) : (
                        <span className="pr-2 text-[11px] text-muted-foreground/70">lecture seule</span>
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

function Tile({ a, onOpen }: { a: Analysis; onOpen: () => void }) {
  const { data } = useTrackRecord();
  const cover = coverOf(a);
  const fb = a.feedback[0];
  const author = data.traders.find((t) => t.id === a.traderId)!;
  const expired = isExpired(a);

  return (
    <button
      onClick={onOpen}
      className={cn(
        "group flex flex-col overflow-hidden rounded-xl border bg-card text-left transition-all hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
        a.status === "invalidated" && "opacity-60",
      )}
    >
      <div className="relative aspect-[16/9] w-full overflow-hidden bg-muted">
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cover} alt="" className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
        ) : (
          <div className="flex size-full flex-col items-center justify-center gap-1 bg-gradient-to-br from-muted to-muted/40 text-muted-foreground/60">
            <ImageOff className="size-5" strokeWidth={1.5} />
            <span className="text-[11px]">Pas de capture</span>
          </div>
        )}
        <span className="absolute left-2 top-2 flex items-center gap-1.5 rounded-full bg-background/90 py-0.5 pl-0.5 pr-2 text-[11px] font-medium shadow-sm backdrop-blur">
          <TraderAvatar trader={author} size={16} />
          {author.name}
        </span>
        {(expired || a.status !== "watching") && (
          <span
            className={cn(
              "absolute right-2 top-2 rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide shadow-sm",
              expired ? "bg-amber-500 text-white" : a.status === "triggered" ? "bg-gain text-white" : "bg-background/90 text-muted-foreground",
            )}
          >
            {expired ? "Expirée" : ANALYSIS_STATUS_LABELS[a.status]}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <div className="flex items-center gap-1.5">
          <span className="text-[14px] font-semibold tracking-tight">{a.pair}</span>
          <span className={cn("text-[11px] font-semibold", a.bias === "long" ? "text-gain" : "text-loss")}>
            {a.bias === "long" ? "▲ Long" : "▼ Short"}
          </span>
          {a.timeframe && <span className="rounded border px-1 text-[10px] font-medium text-muted-foreground">{a.timeframe}</span>}
        </div>
        <p className="line-clamp-2 min-h-[2.5em] text-[12px] leading-snug text-muted-foreground">{a.context || a.strategy || "—"}</p>
        <div className="mt-1 flex items-center gap-1.5 border-t pt-2 text-[11px] text-muted-foreground">
          <TraderAvatar trader={author} size={14} />
          <span className="truncate">{a.strategy || author.name}</span>
          <span className="ml-auto flex shrink-0 items-center gap-2">
            {fb ? (
              fb.vote === "up" ? <ThumbsUp className="size-3 text-gain" /> : <ThumbsDown className="size-3 text-loss" />
            ) : (
              <MessageSquare className="size-3 opacity-50" />
            )}
            {ago(a.createdAt)}
          </span>
        </div>
      </div>
    </button>
  );
}

function Analyses({ onOpen }: { onOpen: (id: string) => void }) {
  const { data, trader: me } = useTrackRecord();
  const { openAnalysisForm } = useUI();
  const [who, setWho] = useState<TraderId>(me);
  const [filter, setFilter] = useState<Filter>("active");
  const member = data.traders.find((t) => t.id === who)!;
  const of = (id: TraderId) => data.analyses.filter((a) => a.traderId === id && (filter === "active" ? isActive(a) : !isActive(a)));
  const list = of(who).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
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
            { value: "history", label: "Historique" },
          ]}
        />
      </SectionHead>

      {/* Onglets membres */}
      <div className="mb-3 flex gap-1 border-b">
        {members.map((m) => {
          const active = m.id === who;
          return (
            <button
              key={m.id}
              onClick={() => setWho(m.id)}
              className={cn(
                "relative -mb-px flex items-center gap-2 px-3 pb-2 pt-1 text-[13px] font-medium transition-colors",
                active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <TraderAvatar trader={m} size={18} />
              {m.id === me ? `${m.name} (moi)` : m.name}
              <span className="rounded-md bg-muted px-1.5 text-[11px] tabular text-muted-foreground">{of(m.id).length}</span>
              {active && <span className="absolute inset-x-2 bottom-0 h-[2px] rounded-full bg-foreground" />}
            </button>
          );
        })}
      </div>

      {list.length ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-3">
          {list.map((a) => (
            <Tile key={a.id} a={a} onOpen={() => onOpen(a.id)} />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed py-8 text-center text-[13px] text-muted-foreground">
          {filter === "active"
            ? who === me
              ? "Aucune analyse en surveillance."
              : `${member.name} n'a pas d'analyse en surveillance.`
            : "Rien dans l'historique."}
          {who === me && filter === "active" && (
            <Button size="sm" variant="secondary" onClick={() => openAnalysisForm()}>
              <Plus /> Nouvelle analyse
            </Button>
          )}
        </div>
      )}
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
      </div>
      <AnalysisSheet analysis={opened} onClose={() => setOpenId(null)} />
    </>
  );
}
