"use client";

import { PAD_DOMAIN, RoundedBar } from "@/components/charts/chart-tooltip";
import { useId } from "react";
import { Area, AreaChart, Bar, BarChart, ResponsiveContainer, YAxis } from "recharts";

/** Mini-graphique sans axes : tendance (aire) ou volume (barres). */
export function Sparkline({
  data,
  color,
  height = 32,
  variant = "area",
  baseline,
}: {
  data: { v: number }[];
  color: string;
  height?: number;
  variant?: "area" | "bars" | "underwater";
  /** remplit vers cette valeur (ex. 0 pour un drawdown) */
  baseline?: number;
}) {
  const id = useId().replace(/:/g, "");
  if (data.length < 2) return <div style={{ height }} />;
  if (variant === "bars") {
    return (
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height={height}>
          <BarChart data={data} margin={{ top: 2, right: 0, bottom: 0, left: 0 }} barCategoryGap={1}>
            <YAxis hide domain={[0, "dataMax"]} />
            <Bar dataKey="v" fill={color} fillOpacity={0.75} isAnimationActive={false} shape={<RoundedBar radius={1.5} />} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    );
  }
  const underwater = variant === "underwater";
  return (
    <div className="chart-fx" style={{ height }}>
      <ResponsiveContainer width="100%" height={height}>
        <AreaChart data={data} margin={{ top: 2, right: 0, bottom: 2, left: 0 }}>
          <defs>
            <linearGradient id={`sp-${id}`} x1="0" y1={underwater ? "1" : "0"} x2="0" y2={underwater ? "0" : "1"}>
              <stop offset="0%" stopColor={color} stopOpacity={0.22} />
              <stop offset="100%" stopColor={color} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <YAxis hide domain={underwater ? ["dataMin", 0] : PAD_DOMAIN} />
          <Area
            type={underwater ? "stepAfter" : "monotone"}
            dataKey="v"
            stroke={color}
            strokeWidth={underwater ? 1.25 : 1.75}
            fill={`url(#sp-${id})`}
            baseValue={baseline ?? (underwater ? 0 : "dataMin")}
            isAnimationActive={false}
            dot={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
