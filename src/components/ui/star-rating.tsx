"use client";

import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

export function StarRating({
  value,
  onChange,
  size = 18,
  label = "Note",
}: {
  value: number | undefined;
  onChange?: (v: number) => void;
  size?: number;
  label?: string;
}) {
  return (
    <div role={onChange ? "radiogroup" : undefined} aria-label={label} className="inline-flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => {
        const on = (value ?? 0) >= n;
        return (
          <button
            key={n}
            type="button"
            disabled={!onChange}
            role={onChange ? "radio" : undefined}
            aria-checked={onChange ? value === n : undefined}
            aria-label={`${n} sur 5`}
            onClick={() => onChange?.(value === n ? 0 : n)}
            className={cn(
              "rounded transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:cursor-default",
              onChange && "hover:scale-110",
            )}
          >
            <Star
              style={{ width: size, height: size }}
              strokeWidth={1.5}
              className={on ? "fill-foreground/80 text-foreground/80" : "text-muted-foreground/40"}
            />
          </button>
        );
      })}
    </div>
  );
}
