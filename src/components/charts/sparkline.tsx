"use client";

import { useId } from "react";
import { Area, AreaChart, ResponsiveContainer, YAxis } from "recharts";
import { usePrefersReducedMotion } from "@/lib/hooks";

export function Sparkline({ data, color, height = 32 }: { data: { v: number }[]; color: string; height?: number }) {
  const id = useId().replace(/:/g, "");
  const reduced = usePrefersReducedMotion();
  if (data.length < 2) return <div style={{ height }} />;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 2, right: 0, bottom: 2, left: 0 }}>
        <defs>
          <linearGradient id={`sp-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.25} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        <YAxis hide domain={["dataMin", "dataMax"]} />
        <Area
          type="monotone"
          dataKey="v"
          stroke={color}
          strokeWidth={1.5}
          fill={`url(#sp-${id})`}
          isAnimationActive={!reduced}
          animationDuration={500}
          dot={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
