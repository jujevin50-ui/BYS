"use client";

import { cn } from "@/lib/utils";

/** Tooltip arrondi commun à tous les graphiques Recharts. */
export function ChartTooltipBox({ title, rows, className }: {
  title?: React.ReactNode;
  rows: { label: React.ReactNode; value: React.ReactNode; color?: string; valueClass?: string }[];
  className?: string;
}) {
  return (
    <div className={cn("min-w-[170px] rounded-xl bg-popover px-3.5 py-3 text-[12px] shadow-[0_8px_30px_rgb(0_0_0/0.10),0_0_0_1px_rgb(0_0_0/0.04)] dark:shadow-[0_8px_30px_rgb(0_0_0/0.5),0_0_0_1px_rgb(255_255_255/0.06)]", className)}>
      {title && <p className="mb-2 text-[13px] font-semibold capitalize text-foreground">{title}</p>}
      <div className="space-y-1.5">
        {rows.map((r, i) => (
          <div key={i} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-2 text-muted-foreground">
              {r.color && <span className="size-[7px] rounded-full" style={{ background: r.color, boxShadow: `0 0 0 2px color-mix(in srgb, ${r.color} 20%, transparent)` }} />}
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

/** Curseur vertical fin + point de survol avec anneau blanc */
export const cursorLine = { stroke: "hsl(var(--foreground) / 0.18)", strokeWidth: 1 } as const;
export const activeDotFx = (color: string) => ({ r: 4, fill: color, stroke: "hsl(var(--card))", strokeWidth: 2 });
/** Domaine Y avec un peu d'air en haut et en bas : la courbe n'est jamais coupée au bord */
export const PAD_DOMAIN: [(m: number) => number, (m: number) => number] = [
  (m) => m - Math.abs(m) * 0.02 - 1,
  (m) => m + Math.abs(m) * 0.02 + 1,
];
