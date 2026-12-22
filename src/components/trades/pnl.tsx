import { money, pnlClass } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Résultat d'un trade dans une liste : pastille verte ou rouge, lisible sans parcourir la ligne. */
export function Pnl({ value, currency, className }: { value: number; currency: string; className?: string }) {
  return (
    <span className={cn("inline-block rounded-md px-1.5 py-0.5 font-semibold tabular", value > 0 ? "bg-gain/10" : value < 0 ? "bg-loss/10" : "bg-muted", pnlClass(value), className)}>
      {money(value, currency, { sign: true })}
    </span>
  );
}
