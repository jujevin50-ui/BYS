"use client";

import { format, isToday, parseISO } from "date-fns";
import { fr } from "date-fns/locale";
import { ChevronRight, Flame, PenLine } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { TraderAvatar } from "@/components/app/trader-avatar";
import { TimelineList } from "@/components/reviews/timeline-field";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useTrackRecord } from "@/lib/data/store";
import { dailyDiscipline, summarize, type DayRow, type TraderDay } from "@/lib/discipline";
import { disciplineClass, num } from "@/lib/format";
import { useTraders } from "@/lib/hooks";
import { timelineText } from "@/lib/timeline";
import type { Trader } from "@/lib/types";
import { cn } from "@/lib/utils";
import { MOOD_LABEL, StatusBadge } from "./status-badge";

function reviewHref(day: string) {
  return `/reviews?period=day&date=${day}`;
}

/** Une semaine de trading : chaque jour ouvré apparaît une fois. */
const DAYS = 5;

/** Bilans journaliers du binôme : une moitié par trader, séparées par un trait, chacune avec ses propres jours. */
export function DailyReviews() {
  const { data, trader } = useTrackRecord();
  const { list } = useTraders();
  // Une colonne par membre, le membre actif en premier
  const shown = [...list].sort((a, b) => Number(b.id === trader) - Number(a.id === trader));
  const ids = shown.map((t) => t.id);
  const rows = useMemo(() => dailyDiscipline(data, ids, DAYS), [data, ids.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const [openDay, setOpenDay] = useState<string | null>(null);
  const openRow = rows.find((r) => r.day === openDay) ?? null;

  return (
    <Panel
      title="Bilans journaliers"
      actions={
        <Button asChild variant="secondary" size="sm">
          <Link href={reviewHref(format(new Date(), "yyyy-MM-dd"))}>
            <PenLine /> Bilan du jour
          </Link>
        </Button>
      }
      contentClassName="p-0"
    >
      <div className="grid border-t md:grid-cols-2">
        {shown.map((t, i) => (
          <TraderWeek key={t.id} trader={t} isMe={t.id === trader} rows={rows} onOpen={setOpenDay} className={cn(i > 0 && "border-t-2 border-foreground/20 md:border-l-2 md:border-t-0")} />
        ))}
      </div>

      <DaySheet row={openRow} traders={shown} onClose={() => setOpenDay(null)} />
    </Panel>
  );
}

/** Moitié d'un trader : son résumé, puis ses jours de la semaine. */
function TraderWeek({ trader, isMe, rows, onOpen, className }: { trader: Trader; isMe: boolean; rows: DayRow[]; onOpen: (day: string) => void; className?: string }) {
  const s = summarize(rows, trader.id);
  return (
    <section aria-label={`Bilans de ${trader.name}`} className={cn("min-w-0 p-2 sm:p-3", className)}>
      <div className="flex items-center gap-3 px-2 pb-3 pt-1.5">
        <TraderAvatar trader={trader} size={32} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14px] font-semibold leading-tight">
            {trader.name}
            {isMe && <span className="ml-1.5 text-[11px] font-normal text-muted-foreground">(moi)</span>}
          </p>
          <p className="tabular text-[12px] text-muted-foreground">
            {s.reviewed}/{s.expected} bilans remplis
          </p>
        </div>
        <div className="text-right">
          <p className={cn("tabular text-[17px] font-semibold leading-tight", s.average !== null && disciplineClass(s.average))}>{s.average === null ? "—" : `${num(s.average, 1)}/5`}</p>
          <p className="text-[11px] text-muted-foreground">discipline moyenne</p>
        </div>
        <div
          className={cn("tabular flex items-center gap-1 rounded-full px-2 py-1 text-[12px] font-medium", s.streak > 0 ? "bg-gain/10 text-gain" : "bg-muted text-muted-foreground")}
          title="Bilans remplis d'affilée"
        >
          <Flame className="size-3.5" strokeWidth={2} /> {s.streak}
        </div>
      </div>
      <ul>
        {rows.map((row) => (
          <li key={row.day} className="border-t border-border/60">
            <DayLine day={row.day} d={row.traders[trader.id]!} onOpen={() => onOpen(row.day)} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Un jour d'un trader : jour de la semaine, aperçu ou état du bilan, discipline. Hauteur fixe pour que les deux moitiés restent alignées. */
function DayLine({ day, d, onOpen }: { day: string; d: TraderDay; onOpen: () => void }) {
  const date = parseISO(day);
  const today = isToday(date);
  const r = d.review;
  const preview = r && (timelineText(r.timeline) || r.whatWorked || r.mistakes || r.nextPlan || r.emotions?.join(", "));
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group flex h-14 w-full items-center gap-3 rounded-lg px-2 text-left transition-colors hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
    >
      <span className="w-[74px] shrink-0">
        <span className={cn("block text-[13px] font-semibold capitalize leading-tight", today && "text-info")}>{format(date, "EEEE", { locale: fr })}</span>
        <span className="tabular block text-[11px] text-muted-foreground">{today ? "aujourd'hui" : format(date, "d MMM", { locale: fr })}</span>
      </span>
      <span className="flex min-w-0 flex-1 items-center gap-2.5">
        <StatusBadge status={d.status} className="shrink-0" />
        {preview && <span className="hidden truncate text-[12px] text-muted-foreground sm:block md:hidden lg:block">{preview}</span>}
      </span>
      {!!r?.discipline && <DisciplineMeter value={r.discipline} />}
      <ChevronRight className="size-4 shrink-0 text-muted-foreground/60 transition-colors group-hover:text-foreground" strokeWidth={1.75} aria-hidden />
    </button>
  );
}

/** Discipline notée sur 5, en cinq segments. */
function DisciplineMeter({ value }: { value: number }) {
  return (
    <span className={cn("flex shrink-0 items-center gap-2", disciplineClass(value))} title="Discipline">
      <span aria-hidden className="flex gap-0.5">
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n} className={cn("h-3 w-1.5 rounded-sm", n <= value ? "bg-current" : "bg-muted")} />
        ))}
      </span>
      <span className="tabular text-[12px] font-semibold">{value}/5</span>
    </span>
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
                Déroulé, notes et émotions {traders.length > 1 ? "côte à côte" : ""}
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
  // Le bilan du jour n'a plus de champ « état mental » : 3 est la valeur par défaut, pas une réponse
  const mood = r?.mentalState && r.mentalState !== 3 ? MOOD_LABEL[r.mentalState] : null;
  return (
    <div className="space-y-4 rounded-xl border bg-card p-4">
      <div className="flex items-center gap-2.5">
        <TraderAvatar trader={trader} size={26} />
        <span className="font-medium">{trader.name}</span>
        <span className="ml-auto">
          <StatusBadge status={d.status} />
        </span>
      </div>

      <div className={cn("grid gap-2 text-center", mood ? "grid-cols-3" : "grid-cols-2")}>
        <Stat label="Trades" value={String(d.count)} />
        <Stat label="Discipline" value={r?.discipline ? `${r.discipline}/5` : "—"} className={r?.discipline ? disciplineClass(r.discipline) : undefined} />
        {mood && <Stat label="Mental" value={mood} />}
      </div>

      {d.previousPlan && (
        <Section label="Plan prévu (bilan précédent)">
          <p className="whitespace-pre-line text-[13px]">{d.previousPlan}</p>
        </Section>
      )}

      {r ? (
        <>
          {!!r.timeline?.length && (
            <Section label="Déroulé de la journée">
              <TimelineList entries={r.timeline} />
            </Section>
          )}
          {r.whatWorked && (
            <Section label="Notes">
              <p className="whitespace-pre-line text-[13px]">{r.whatWorked}</p>
            </Section>
          )}
          {!!r.emotions?.length && (
            <Section label="Émotions">
              <div className="flex flex-wrap gap-1.5">
                {r.emotions.map((e) => (
                  <span key={e} className="rounded-full border px-2.5 py-0.5 text-[12px]">
                    {e}
                  </span>
                ))}
              </div>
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
