import { Check, CircleHelp, Minus, PenLine, type LucideIcon } from "lucide-react";
import { STATUS_LABELS, type ReviewStatus } from "@/lib/discipline";
import { cn } from "@/lib/utils";

const STYLE: Record<ReviewStatus, string> = {
  done: "bg-info/10 text-info",
  missing: "border border-dashed border-loss/40 text-loss/80",
  pending: "border border-dashed text-muted-foreground",
  off: "text-muted-foreground",
};
const ICON: Record<ReviewStatus, LucideIcon> = {
  done: Check,
  missing: CircleHelp,
  pending: PenLine,
  off: Minus,
};

export function StatusBadge({ status, className }: { status: ReviewStatus; className?: string }) {
  const Icon = ICON[status];
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium", STYLE[status], className)}>
      <Icon className="size-3" strokeWidth={2.25} aria-hidden />
      {STATUS_LABELS[status]}
    </span>
  );
}

export const MOOD_LABEL = ["", "Difficile", "Tendu", "Neutre", "Serein", "Excellent"];
