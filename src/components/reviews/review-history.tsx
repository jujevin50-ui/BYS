"use client";

import { ChevronRight } from "lucide-react";
import { useMemo } from "react";
import { TraderAvatar } from "@/components/app/trader-avatar";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Panel } from "@/components/ui/panel";
import { useTrackRecord } from "@/lib/data/store";
import { money } from "@/lib/format";
import { dateFromPeriodKey, inRange, periodBounds, periodLabel } from "@/lib/periods";
import { timelineText } from "@/lib/timeline";
import type { Review, ReviewPeriod, TraderFilter } from "@/lib/types";
import { cn } from "@/lib/utils";

const PERIOD_NAME: Record<ReviewPeriod, string> = { day: "Jour", week: "Semaine", month: "Mois" };

export function ReviewHistory({
  scope,
  activeId,
  onOpen,
}: {
  scope: TraderFilter;
  activeId?: string;
  onOpen: (r: Review) => void;
}) {
  const { data } = useTrackRecord();
  const items = useMemo(() => {
    return data.reviews
      .filter((r) => scope === "all" || r.traderId === scope)
      .map((r) => {
        const d = dateFromPeriodKey(r.period, r.periodKey);
        const b = periodBounds(r.period, d);
        const pnl = data.trades
          .filter((t) => t.traderId === r.traderId && inRange(t.date, b))
          .reduce((s, t) => s + t.pnl, 0);
        return { r, d, pnl };
      })
      .sort((a, b) => b.d.getTime() - a.d.getTime() || b.r.updatedAt.localeCompare(a.r.updatedAt));
  }, [data.reviews, data.trades, scope]);

  const trader = (id: "a" | "b") => data.traders.find((t) => t.id === id)!;

  return (
    <Panel title="Historique des bilans" subtitle={`${items.length} bilan${items.length > 1 ? "s" : ""}`} contentClassName="px-2 pb-2">
      {items.length === 0 ? (
        <EmptyState compact title="Aucun bilan" description="Remplis ton premier bilan juste au-dessus." />
      ) : (
        <ul className="space-y-0.5">
          {items.map(({ r, d, pnl }) => (
            <li key={r.id}>
              <button
                onClick={() => onOpen(r)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-accent/50",
                  activeId === r.id && "bg-accent/70",
                )}
              >
                <TraderAvatar trader={trader(r.traderId)} size={24} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium first-letter:uppercase">{periodLabel(r.period, d)}</span>
                  <span className="block truncate text-[11px] text-muted-foreground">
                    {PERIOD_NAME[r.period]} ·{" "}
                    {r.period === "day"
                      ? [r.discipline ? `Discipline ${r.discipline}/5` : null, r.emotions?.length ? r.emotions.join(", ") : null, timelineText(r.timeline) || null, r.whatWorked || null].filter(Boolean).join(" · ") || "—"
                      : r.whatWorked || r.nextPlan || "—"}
                  </span>
                </span>
                <Badge variant={pnl > 0 ? "gain" : pnl < 0 ? "loss" : "default"} className="shrink-0">
                  {money(pnl, data.currency, { sign: true, compact: true })}
                </Badge>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.75} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
