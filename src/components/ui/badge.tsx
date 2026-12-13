import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium leading-4 tabular",
  {
    variants: {
      variant: {
        default: "bg-secondary text-secondary-foreground",
        outline: "border text-muted-foreground",
        gain: "bg-gain/10 text-gain",
        loss: "bg-loss/10 text-loss",
        long: "bg-gain/10 text-gain ring-1 ring-inset ring-gain/20",
        short: "bg-loss/10 text-loss ring-1 ring-inset ring-loss/20",
        a: "bg-traderA/15 text-traderA",
        b: "bg-traderB/15 text-traderB",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
