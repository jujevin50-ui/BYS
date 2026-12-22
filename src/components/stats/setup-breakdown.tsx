"use client";

import { useMemo } from "react";
import { EmptyState } from "@/components/ui/empty-state";
import { Panel } from "@/components/ui/panel";
import { useFilteredTrades } from "@/lib/hooks";
import { pnlBy } from "@/lib/stats";
import type { TraderFilter } from "@/lib/types";
import { BreakdownTable } from "./breakdown-table";

export function SetupBreakdown({ scope }: { scope?: TraderFilter }) {
  const { trades } = useFilteredTrades(scope);
  const rows = useMemo(() => pnlBy(trades, (t) => t.setup || "Sans setup"), [trades]);
  return (
    <Panel title="Performance par stratégie" contentClassName="px-0 pb-1">
      {rows.length ? <BreakdownTable rows={rows} keyLabel="Stratégie" category /> : <EmptyState compact title="Aucun trade sur la période" />}
    </Panel>
  );
}
