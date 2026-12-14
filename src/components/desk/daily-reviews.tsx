"use client";

import { format, isToday, parseISO } from "date-fns";
import { fr } from "date-fns/locale";
import { Check, Flame, PenLine, X } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { TraderAvatar } from "@/components/app/trader-avatar";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useTrackRecord } from "@/lib/data/store";
import { dailyDiscipline, summarize, type DayRow, type TraderDay } from "@/lib/discipline";
import { money, pct } from "@/lib/format";
import { useTraders } from "@/lib/hooks";
import type { Trader, TraderId } from "@/lib/types";
import { cn } from "@/lib/utils";
import { MOOD_EMOJI, VerdictBadge } from "./verdict-badge";

function reviewHref(day: string) {
  return `/reviews?period=day&date=${day}`;
}

/** Bilans journaliers du binôme : le plan a-t-il été respecté, jour après jour ? */
export function DailyReviews({ days = 10 }: { days?: number }) {
  const { data, trader } = useTrackRecord();
  const { list } = useTraders();
  // Une colonne par membre, le membre actif en premier
  const shown = [...list].sort((a, b) => Number(b.id === trader) - Number(a.id === trader));
  const ids = shown.map((t) => t.id);
  const rows = useMemo(() => dailyDiscipline(data, ids, days), [data, ids.join(), days]); // eslint-disable-line react-hooks/exhaustive-deps
  const [openDay, setOpenDay] = useState<string | null>(null);
  const openRow = rows.find((r) => r.day === openDay) ?? null;

  return (
    <Panel
      title="Bilans journaliers"
      subtitle="Chaque membre a-t-il respecté son plan ?"
      actions={
        <Button asChild variant="secondary" size="sm">
          <Link href={`/reviews?period=day&date=${format(new Date(), "yyyy-MM-dd")}`}>
            <PenLine /> Bilan du jour
          </Link>
        </Button>
      }
      contentClassName="p-0"
    >
      {/* Résumé par trader */}
      <div className={cn("grid gap-px border-b bg-border", shown.length > 1 && "sm:grid-cols-2")}>
        {shown.map((t) => (
          <SummaryCell key={t.id} trader={t} rows={rows} />
        ))}
      </div>

      <div className="overflow-x-auto scrollbar-thin">
        <table className="w-full text-[13px]">
          <thead>
            <tr className="border-b text-left text-[11px] uppercase tracking-wide text-muted-foreground">
              <th className="px-4 py-2 font-medium">Jour</th>
              {shown.map((t) => (
                <th key={t.id} className="px-4 py-2 font-medium">
                  <span className="inline-flex items-center gap-1.5">
                    <TraderAvatar trader={t} size={16} /> {t.name}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.day}
                onClick={() => setOpenDay(row.day)}
                className="cursor-pointer border-b transition-colors last:border-0 hover:bg-accent/50"
              >
                <td className="whitespace-nowrap px-4 py-2.5">
                  <span className="font-medium first-letter:uppercase">
                    {format(parseISO(row.day), "EEE d MMM", { locale: fr })}
                  </span>
                  {isToday(parseISO(row.day)) && <span className="ml-1.5 text-[11px] text-primary">aujourd&apos;hui</span>}
                </td>
                {shown.map((t) => (
                  <td key={t.id} className="px-4 py-2.5">
                    <DayCell d={row.traders[t.id]!} currency={data.currency} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <DaySheet row={openRow} traders={shown} onClose={() => setOpenDay(null)} />
    </Panel>
  );
}

function SummaryCell({ trader, rows }: { trader: Trader; rows: DayRow[] }) {
  const s = summarize(rows, trader.id);
  const tone = s.adherence === null ? "" : s.adherence >= 0.8 ? "text-gain" : s.adherence >= 0.5 ? "text-amber-600 dark:text-amber-400" : "text-loss";
  return (
    <div className="flex items-center gap-3 bg-card px-4 py-3">
      <TraderAvatar trader={trader} size={30} />
      <div className="min-w-0 flex-1">
        <div className="text-[13px] font-medium">{trader.name}</div>
        <div className="text-[12px] text-muted-foreground tabular">
          {s.reviewed}/{s.expected} bilans remplis
        </div>
      </div>
      <div className="text-right">
        <div className={cn("text-lg font-semibold tabular", tone)}>{s.adherence === null ? "—" : pct(s.adherence, 0)}</div>
        <div className="text-[11px] text-muted-foreground">plan respecté</div>
      </div>
      <div
        className={cn("flex items-center gap-1 rounded-full px-2 py-1 text-[12px] font-medium tabular", s.streak > 0 ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground")}
        title="Jours d'affilée avec le plan respecté"
      >
        <Flame className="size-3.5" strokeWidth={2} /> {s.streak}
      </div>
    </div>
  );
}

function DayCell({ d, currency }: { d: TraderDay; currency: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <VerdictBadge verdict={d.verdict} short />
      {d.review && d.total > 0 && (
        <span className="text-[12px] text-muted-foreground tabular">
          {d.respected}/{d.total}
        </span>
      )}
      {d.review && d.review.mentalState > 0 && <span title="État mental">{MOOD_EMOJI[d.review.mentalState]}</span>}
      {d.count > 0 && (
        <span className={cn("ml-auto text-[12px] font-medium tabular", d.pnl >= 0 ? "text-gain" : "text-loss")}>
          {money(d.pnl, currency, { sign: true })}
        </span>
      )}
    </div>
  );
}

function DaySheet({ row, traders, onClose }: { row: DayRow | null; traders: Trader[]; onClose: () => void }) {
  const { data } = useTrackRecord();
  return (
    <Sheet open={!!row} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className={cn(traders.length > 1 && "max-w-3xl")}>
        {row && (
          <>
            <SheetHeader>
              <SheetTitle className="text-base font-semibold first-letter:uppercase">
                {format(parseISO(row.day), "EEEE d MMMM", { locale: fr })}
              </SheetTitle>
              <SheetDescription className="text-[13px] text-muted-foreground">
                Plan prévu, règles et ressenti {traders.length > 1 ? "côte à côte" : ""}
              </SheetDescription>
            </SheetHeader>
            <SheetBody>
              <div className={cn("grid gap-4", traders.length > 1 && "md:grid-cols-2")}>
                {traders.map((t) => (
                  <TraderDayDetail key={t.id} trader={t} d={row.traders[t.id]!} day={row.day} currency={data.currency} onNavigate={onClose} />
                ))}
              </div>
            </SheetBody>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{label}</div>
      {children}
    </div>
  );
}

function TraderDayDetail({
  trader,
  d,
  day,
  currency,
  onNavigate,
}: {
  trader: Trader;
  d: TraderDay;
  day: string;
  currency: string;
  onNavigate: () => void;
}) {
  const r = d.review;
  const { trader: me } = useTrackRecord();
  const isMe = trader.id === me;
  return (
    <div className="space-y-4 rounded-xl border bg-card p-4">
      <div className="flex items-center gap-2.5">
        <TraderAvatar trader={trader} size={26} />
        <span className="font-medium">{trader.name}</span>
        <span className="ml-auto">
          <VerdictBadge verdict={d.verdict} />
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2 text-center">
        <Stat label="P&L" value={d.count ? money(d.pnl, currency, { sign: true }) : "—"} className={d.count ? (d.pnl >= 0 ? "text-gain" : "text-loss") : ""} />
        <Stat label="Trades" value={String(d.count)} />
        <Stat label="Mental" value={r && r.mentalState ? MOOD_EMOJI[r.mentalState] : "—"} />
      </div>

      <Section label="Plan prévu (bilan précédent)">
        <p className="whitespace-pre-line text-[13px]">{d.previousPlan || <span className="text-muted-foreground">Aucun plan écrit.</span>}</p>
      </Section>

      {r ? (
        <>
          <Section label={`Règles · ${d.respected}/${d.total}`}>
            <ul className="space-y-1">
              {trader.rules.map((rule) => {
                const ok = !!r.rules[rule];
                return (
                  <li key={rule} className="flex items-start gap-2 text-[13px]">
                    {ok ? (
                      <Check className="mt-0.5 size-3.5 shrink-0 text-gain" strokeWidth={2.25} />
                    ) : (
                      <X className="mt-0.5 size-3.5 shrink-0 text-loss" strokeWidth={2.25} />
                    )}
                    <span className={cn(!ok && "text-muted-foreground")}>{rule}</span>
                  </li>
                );
              })}
            </ul>
          </Section>
          {r.whatWorked && (
            <Section label="Ce qui a marché">
              <p className="whitespace-pre-line text-[13px]">{r.whatWorked}</p>
            </Section>
          )}
          {r.mistakes && (
            <Section label="Erreurs">
              <p className="whitespace-pre-line text-[13px]">{r.mistakes}</p>
            </Section>
          )}
          {r.nextPlan && (
            <Section label="Plan pour demain">
              <p className="whitespace-pre-line text-[13px]">{r.nextPlan}</p>
            </Section>
          )}
          {isMe && (
            <Button asChild variant="ghost" size="sm" className="w-full" onClick={onNavigate}>
              <Link href={reviewHref(day)}>Modifier le bilan</Link>
            </Button>
          )}
        </>
      ) : (
        <div className="rounded-lg border border-dashed p-4 text-center">
          <p className={cn("text-[13px] text-muted-foreground", isMe && "mb-3")}>Pas de bilan pour ce jour.</p>
          {isMe && (
            <Button asChild size="sm" onClick={onNavigate}>
              <Link href={reviewHref(day)}>
                <PenLine /> Remplir le bilan
              </Link>
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className="rounded-lg bg-muted/60 px-2 py-1.5">
      <div className={cn("text-[13px] font-semibold tabular", className)}>{value}</div>
      <div className="text-[11px] text-muted-foreground">{label}</div>
    </div>
  );
}
