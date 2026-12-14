import { cn } from "@/lib/utils";

/** Score du setup : valeur + anneau de progression (vert ≥ 70 %, neutre ≥ 40 %, sinon gris). */
export function ScoreRing({ score, ratio, size = 18, className }: { score: number; ratio: number; size?: number; className?: string }) {
  const stroke = 2.5;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const tone = ratio >= 0.7 ? "text-gain" : ratio >= 0.4 ? "text-foreground/70" : "text-muted-foreground";
  return (
    <span className={cn("inline-flex items-center gap-1.5 tabular", className)} title={`Score ${score} (${Math.round(ratio * 100)} %)`}>
      <span className="font-medium">{score}</span>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className={cn("-rotate-90", tone)} aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeOpacity={0.18} strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - ratio)}
          className="transition-[stroke-dashoffset] duration-300 motion-reduce:transition-none"
        />
      </svg>
    </span>
  );
}
