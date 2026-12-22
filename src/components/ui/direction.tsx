import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import type { Direction } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Sens d'un trade : flèche bleue (long) ou violette (short). Jamais vert / rouge, qui disent si le résultat est bon. */
export function DirectionTag({ value, label, className }: { value: Direction; label?: string; className?: string }) {
  const Icon = value === "long" ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap text-[12px] font-normal text-muted-foreground", className)}>
      <Icon className={cn("!size-3.5", value === "long" ? "text-info" : "text-cat")} strokeWidth={2.2} aria-hidden />
      {label ?? (value === "long" ? "Long" : "Short")}
    </span>
  );
}
