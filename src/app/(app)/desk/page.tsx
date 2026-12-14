"use client";

import { isBefore, parseISO, startOfDay } from "date-fns";
import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/app/page-header";
import { useUI } from "@/components/app/ui-state";
import { AnalysisCard } from "@/components/desk/analysis-card";
import { DailyReviews } from "@/components/desk/daily-reviews";
import { OpenPositions } from "@/components/desk/open-positions";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Segmented } from "@/components/ui/segmented";
import { useTrackRecord } from "@/lib/data/store";
import type { Analysis } from "@/lib/types";

type Filter = "active" | "triggered" | "invalidated" | "all";

function isExpired(a: Analysis) {
  return a.status === "watching" && !!a.validUntil && isBefore(parseISO(a.validUntil), startOfDay(new Date()));
}

export default function DeskPage() {
  const { data, trader } = useTrackRecord();
  const { openAnalysisForm } = useUI();
  const [filter, setFilter] = useState<Filter>("active");

  const scoped = useMemo(
    () => data.analyses.filter((a) => trader === "all" || a.traderId === trader),
    [data.analyses, trader],
  );
  const counts = {
    active: scoped.filter((a) => a.status === "watching" && !isExpired(a)).length,
    triggered: scoped.filter((a) => a.status === "triggered").length,
    invalidated: scoped.filter((a) => a.status === "invalidated" || isExpired(a)).length,
    all: scoped.length,
  };
  const list = scoped
    .filter((a) =>
      filter === "all"
        ? true
        : filter === "active"
          ? a.status === "watching" && !isExpired(a)
          : filter === "invalidated"
            ? a.status === "invalidated" || isExpired(a)
            : a.status === filter,
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const label = (text: string, n: number) => (
    <span className="inline-flex items-center gap-1.5">
      {text}
      <span className="text-[11px] text-muted-foreground tabular">{n}</span>
    </span>
  );

  return (
    <>
      <PageHeader
        title="Desk"
        subtitle={trader === "all" ? "Analyses, positions et discipline du binôme" : "Tes analyses, positions et ta discipline"}
        period={false}
        actions={
          <Button size="sm" onClick={() => openAnalysisForm()}>
            <Plus /> Analyse
          </Button>
        }
      />

      <div className="space-y-6">
        <section aria-labelledby="desk-analyses">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <h2 id="desk-analyses" className="text-[15px] font-semibold">
              Analyses de setups
            </h2>
            <Segmented
              className="ml-auto"
              size="sm"
              aria-label="Filtrer les analyses"
              value={filter}
              onChange={setFilter}
              options={[
                { value: "active", label: label("Actives", counts.active) },
                { value: "triggered", label: label("Déclenchées", counts.triggered) },
                { value: "invalidated", label: label("Invalidées", counts.invalidated) },
                { value: "all", label: label("Toutes", counts.all) },
              ]}
            />
          </div>
          {list.length ? (
            <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
              {list.map((a) => (
                <AnalysisCard key={a.id} analysis={a} />
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed bg-card/50">
              <EmptyState
                title="Aucune analyse ici"
                description="Remplis une fiche : paire, biais, zones, confluences et invalidation. Ton binôme pourra donner son avis."
                action={
                  <Button size="sm" onClick={() => openAnalysisForm()}>
                    <Plus /> Nouvelle analyse
                  </Button>
                }
              />
            </div>
          )}
        </section>

        <OpenPositions />

        <DailyReviews />
      </div>
    </>
  );
}
