"use client";

import { isBefore, parseISO, startOfDay } from "date-fns";
import { Plus } from "lucide-react";
import { useState } from "react";
import { PageHeader } from "@/components/app/page-header";
import { TraderAvatar } from "@/components/app/trader-avatar";
import { useUI } from "@/components/app/ui-state";
import { AnalysisCard } from "@/components/desk/analysis-card";
import { DailyReviews } from "@/components/desk/daily-reviews";
import { OpenPositions } from "@/components/desk/open-positions";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { useTrackRecord } from "@/lib/data/store";
import type { Analysis, Trader } from "@/lib/types";
import { cn } from "@/lib/utils";

type Filter = "active" | "history";

const isExpired = (a: Analysis) =>
  a.status === "watching" && !!a.validUntil && isBefore(parseISO(a.validUntil), startOfDay(new Date()));
const isActive = (a: Analysis) => a.status === "watching" && !isExpired(a);

function SectionTitle({ children, n }: { children: React.ReactNode; n?: number }) {
  return (
    <h3 className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
      {children}
      {n !== undefined && <span className="tabular font-normal">· {n}</span>}
    </h3>
  );
}

function TraderColumn({ m, me, filter }: { m: Trader; me: boolean; filter: Filter }) {
  const { data } = useTrackRecord();
  const { openAnalysisForm } = useUI();
  const list = data.analyses
    .filter((a) => a.traderId === m.id && (filter === "active" ? isActive(a) : !isActive(a)))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <section
      className={cn(
        "min-w-0 rounded-2xl border bg-card/40 p-4",
        m.id === "a" ? "border-t-4 border-t-traderA" : "border-t-4 border-t-traderB",
      )}
    >
      <header className="mb-4 flex items-center gap-3">
        <TraderAvatar trader={m} size={32} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[17px] font-semibold tracking-tight">{m.name}</p>
          <p className={cn("text-[11px] font-medium", m.id === "a" ? "text-traderA" : "text-traderB")}>{me ? "Toi" : "Ton binôme"}</p>
        </div>
        {me && (
          <Button size="sm" onClick={() => openAnalysisForm()}>
            <Plus /> Analyse
          </Button>
        )}
      </header>

      <div className="space-y-5">
        <div>
          <OpenPositions scope={m.id} bare />
        </div>
        <div>
          <SectionTitle n={list.length}>{filter === "active" ? "Analyses actives" : "Historique"}</SectionTitle>
          <div className="space-y-3">
            {list.length ? (
              list.map((a) => <AnalysisCard key={a.id} analysis={a} />)
            ) : (
              <p className="rounded-xl border border-dashed px-4 py-5 text-center text-[13px] text-muted-foreground">
                {filter === "active" ? "Aucune analyse en surveillance" : "Rien dans l'historique"}
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export default function DeskPage() {
  const { data, trader } = useTrackRecord();
  const [filter, setFilter] = useState<Filter>("active");
  const members = [...data.traders].sort((a, b) => Number(b.id === trader) - Number(a.id === trader));

  return (
    <>
      <PageHeader
        title="Desk"
        period={false}
        actions={
          <Segmented
            size="sm"
            aria-label="Analyses"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "active", label: "En surveillance" },
              { value: "history", label: "Historique" },
            ]}
          />
        }
      />
      <div className="grid items-start gap-5 lg:grid-cols-2">
        {members.map((m) => (
          <TraderColumn key={m.id} m={m} me={m.id === trader} filter={filter} />
        ))}
      </div>
      <div className="mt-6">
        <DailyReviews />
      </div>
    </>
  );
}
