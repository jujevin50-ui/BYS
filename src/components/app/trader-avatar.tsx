import { cn } from "@/lib/utils";
import type { Trader } from "@/lib/types";

export function TraderAvatar({ trader, size = 28, className }: { trader: Trader; size?: number; className?: string }) {
  return (
    <span
      aria-hidden
      style={{ width: size, height: size, fontSize: size * 0.42 }}
      className={cn(
        "inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold",
        trader.id === "a"
          ? "bg-traderA/15 text-traderA ring-1 ring-inset ring-traderA/25"
          : "bg-traderB/15 text-traderB ring-1 ring-inset ring-traderB/25",
        className,
      )}
    >
      {trader.name.slice(0, 1).toUpperCase()}
    </span>
  );
}

export function TraderDot({ id, className }: { id: "a" | "b"; className?: string }) {
  return <span aria-hidden className={cn("inline-block size-2 shrink-0 rounded-full", id === "a" ? "bg-traderA" : "bg-traderB", className)} />;
}
