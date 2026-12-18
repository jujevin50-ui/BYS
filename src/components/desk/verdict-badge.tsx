import { Check, CircleDashed, CircleHelp, Minus, PenLine, X, type LucideIcon } from "lucide-react";
import { VERDICT_LABELS, type PlanVerdict } from "@/lib/discipline";
import { cn } from "@/lib/utils";

const STYLE: Record<PlanVerdict, string> = {
  respected: "bg-gain/10 text-gain",
  partial: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
  broken: "bg-loss/10 text-loss",
  missing: "border border-dashed border-loss/40 text-loss/80",
  pending: "border border-dashed text-muted-foreground",
  off: "text-muted-foreground/60",
};
const ICON: Record<PlanVerdict, LucideIcon> = {
  respected: Check,
  partial: CircleDashed,
  broken: X,
  missing: CircleHelp,
  pending: PenLine,
  off: Minus,
};

export function VerdictBadge({ verdict, short, className }: { verdict: PlanVerdict; short?: boolean; className?: string }) {
  const Icon = ICON[verdict];
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium", STYLE[verdict], className)}>
      <Icon className="size-3" strokeWidth={2.25} aria-hidden />
      {short ? VERDICT_LABELS[verdict].replace("Plan ", "") : VERDICT_LABELS[verdict]}
    </span>
  );
}

export const MOOD_LABEL = ["", "Difficile", "Tendu", "Neutre", "Serein", "Excellent"];
