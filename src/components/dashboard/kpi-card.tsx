"use client";

import { Delta } from "@/components/ui/metric";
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
  sparkVariant = "area",
  featured,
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
  sparkVariant?: "area" | "bars" | "underwater";
  featured?: boolean;
}) {
  return (
    <Card className={cn("group relative flex flex-col gap-3 overflow-hidden p-4 transition-colors hover:border-foreground/10", featured && "col-span-2 md:col-span-1")}>
      <div className="flex h-5 items-center justify-between gap-2">
        <Tooltip content={hint ?? label}>
          <p className="eyebrow cursor-default truncate">{label}</p>
        </Tooltip>
        {gauge !== undefined && <RadialGauge value={gauge} size={20} stroke={3} />}
      </div>
      <div className="flex items-baseline gap-2">
        <p className={cn("num-hero truncate text-[22px]", valueClass)}>{value}</p>
      </div>
      <div className="flex min-h-[18px] items-center gap-1.5 text-[11px]">
        {change !== null ? (
          <>
            <Delta value={Math.max(-9.99, Math.min(9.99, change))} invert={invert} />
            <span className="truncate text-muted-foreground">vs période préc.</span>
          </>
        ) : (
          <span className="truncate text-muted-foreground">{hint}</span>
        )}
      </div>
      <div className="-mx-4 -mb-4 h-10">{spark && <Sparkline data={spark} color={sparkColor} height={40} variant={sparkVariant} />}</div>
    </Card>
  );
}
