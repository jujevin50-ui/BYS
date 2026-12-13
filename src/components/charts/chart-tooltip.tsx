"use client";

import { cn } from "@/lib/utils";

/** Tooltip arrondi commun à tous les graphiques Recharts. */
export function ChartTooltipBox({ title, rows, className }: {
  title?: React.ReactNode;
  rows: { label: React.ReactNode; value: React.ReactNode; color?: string; valueClass?: string }[];
  className?: string;
}) {
  return (
    <div className={cn("min-w-[140px] rounded-lg border bg-popover/95 px-3 py-2 text-xs shadow-pop backdrop-blur-xl", className)}>
      {title && <p className="mb-1.5 font-medium text-muted-foreground">{title}</p>}
      <div className="space-y-1">
        {rows.map((r, i) => (
          <div key={i} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5">
              {r.color && <span className="size-2 rounded-full" style={{ background: r.color }} />}
              {r.label}
            </span>
            <span className={cn("tabular font-semibold", r.valueClass)}>{r.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export const axisProps = {
  axisLine: false,
  tickLine: false,
  tickMargin: 8,
} as const;
