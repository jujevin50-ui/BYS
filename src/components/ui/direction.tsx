import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import type { Direction } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Sens d'un trade : une flèche et un mot, sans couleur (le vert et le rouge sont réservés à l'argent). */
export function DirectionTag({ value, label, className }: { value: Direction; label?: string; className?: string }) {
  const Icon = value === "long" ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap text-[12px] font-normal text-muted-foreground", className)}>
      <Icon className="!size-3.5" strokeWidth={1.9} aria-hidden />
      {label ?? (value === "long" ? "Long" : "Short")}
    </span>
  );
}
