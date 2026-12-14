"use client";

import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { Sparkline } from "@/components/charts/sparkline";
import { RadialGauge } from "@/components/charts/radial-gauge";
import { Card } from "@/components/ui/card";
import { Tooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export function KpiCard({
  label,
  value,
  valueClass,
  change,
  invert,
  spark,
  sparkColor = "hsl(var(--chart-neutral))",
  gauge,
  hint,
}: {
  label: string;
  value: React.ReactNode;
  valueClass?: string;
  /** variation relative vs période précédente (0.12 = +12 %) */
  change: number | null;
  /** true si une baisse est une bonne nouvelle (drawdown) */
  invert?: boolean;
  spark?: { v: number }[];
  sparkColor?: string;
  gauge?: number;
  hint?: string;
}) {
  const good = change !== null && (invert ? change < 0 : change > 0);
  const bad = change !== null && (invert ? change > 0 : change < 0);
  return (
    <Card className="flex flex-col justify-between gap-2 p-4">
      <div className="flex items-start justify-between gap-2">
        <Tooltip content={hint ?? label}>
          <p className="cursor-default truncate text-xs font-medium text-muted-foreground">{label}</p>
        </Tooltip>
        {change !== null && (
          <span
            className={cn(
              "inline-flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular",
              good && "bg-gain/10 text-gain",
              bad && "bg-loss/10 text-loss",
              !good && !bad && "bg-muted text-muted-foreground",
            )}
            title="vs période précédente"
          >
            {change >= 0 ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />}
            {Math.abs(change * 100) >= 1000 ? "999+" : Math.abs(change * 100).toFixed(0)}%
          </span>
        )}
      </div>
      <div className="flex items-end justify-between gap-2">
        <p className={cn("tabular truncate text-[22px] font-semibold leading-none tracking-tight", valueClass)}>{value}</p>
        {gauge !== undefined && <RadialGauge value={gauge} size={36} stroke={4} />}
      </div>
      <div className="-mx-1 h-8">{spark && <Sparkline data={spark} color={sparkColor} />}</div>
    </Card>
  );
}
