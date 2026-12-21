"use client";

import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Indicateur de tendance : variation par rapport à la période précédente.
 * `invert` pour les métriques où une baisse est une bonne nouvelle (drawdown).
 */
export function Delta({
  value,
  invert = false,
  className,
  suffix = "vs période préc.",
  showSuffix = false,
}: {
  /** Variation relative (0,12 = +12 %), ou null si pas de base de comparaison */
  value: number | null;
  invert?: boolean;
  className?: string;
  suffix?: string;
  showSuffix?: boolean;
}) {
  if (value === null || !Number.isFinite(value)) return null;
  const flat = Math.abs(value) < 0.005;
  const good = flat ? null : (value > 0) !== invert;
  const Icon = flat ? Minus : value > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 rounded-full px-1.5 py-px text-[11px] font-medium tabular",
        good === null ? "bg-muted text-muted-foreground" : good ? "bg-gain/10 text-gain" : "bg-loss/10 text-loss",
        className,
      )}
      title={suffix}
    >
      <Icon className="size-3" strokeWidth={2.2} />
      {Math.abs(value * 100).toLocaleString("fr-FR", { maximumFractionDigits: Math.abs(value) < 0.1 ? 1 : 0 })} %
      {showSuffix && <span className="ml-1 font-normal text-muted-foreground">{suffix}</span>}
    </span>
  );
}

/** Barre de progression fine (0 → 1). */
export function ProgressBar({
  value,
  color = "bg-foreground/70",
  className,
  marker,
}: {
  value: number;
  color?: string;
  className?: string;
  /** Repère vertical optionnel (0 → 1), ex. un objectif */
  marker?: number;
}) {
  const v = Math.max(0, Math.min(1, value));
  return (
    <span aria-hidden className={cn("relative block h-1.5 overflow-hidden rounded-full bg-foreground/[0.07]", className)}>
      <span className={cn("block h-full rounded-full transition-[width] duration-700 ease-out", color)} style={{ width: `${v * 100}%` }} />
      {marker !== undefined && (
        <span className="absolute inset-y-0 w-px bg-foreground/50" style={{ left: `${Math.max(0, Math.min(1, marker)) * 100}%` }} />
      )}
    </span>
  );
}

/** Anneau de pourcentage avec la valeur au centre. */
export function Ring({
  value,
  size = 56,
  stroke = 5,
  color = "hsl(var(--chart-gain))",
  children,
}: {
  value: number;
  size?: number;
  stroke?: number;
  color?: string;
  children?: React.ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <span className="relative inline-grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="hsl(var(--foreground) / 0.07)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${c * v} ${c}`}
          className="transition-[stroke-dasharray] duration-700 ease-out"
        />
      </svg>
      <span className="relative text-[12px] font-semibold tabular">{children}</span>
    </span>
  );
}

/** Pastille d'état (qualitatif) : bon / neutre / vigilance. */
export function StatusBadge({ tone, children }: { tone: "good" | "neutral" | "warn"; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium",
        tone === "good" && "bg-gain/10 text-gain",
        tone === "warn" && "bg-loss/10 text-loss",
        tone === "neutral" && "bg-muted text-muted-foreground",
      )}
    >
      <span className={cn("size-1.5 rounded-full", tone === "good" ? "bg-gain" : tone === "warn" ? "bg-loss" : "bg-muted-foreground")} />
      {children}
    </span>
  );
}
