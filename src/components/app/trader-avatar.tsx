import { cn } from "@/lib/utils";
import type { Trader } from "@/lib/types";

export function TraderAvatar({ trader, size = 28, className }: { trader: Trader; size?: number; className?: string }) {
  return (
    <span
      aria-hidden
      style={{ width: size, height: size, fontSize: size * 0.42 }}
      className={cn(
        "inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold text-white shadow-[inset_0_-1px_2px_rgb(0_0_0/0.15)]",
        trader.id === "a"
          ? "bg-gradient-to-br from-amber-300 to-amber-500"
          : "bg-gradient-to-br from-sky-400 to-blue-600",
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
