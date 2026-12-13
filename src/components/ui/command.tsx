"use client";

import * as React from "react";
import { Command as Cmdk } from "cmdk";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";

export const Command = React.forwardRef<
  React.ElementRef<typeof Cmdk>,
  React.ComponentPropsWithoutRef<typeof Cmdk>
>(({ className, ...props }, ref) => (
  <Cmdk ref={ref} className={cn("flex h-full w-full flex-col overflow-hidden text-popover-foreground", className)} {...props} />
));
Command.displayName = "Command";

export const CommandInput = React.forwardRef<
  React.ElementRef<typeof Cmdk.Input>,
  React.ComponentPropsWithoutRef<typeof Cmdk.Input>
>(({ className, ...props }, ref) => (
  <div className="flex items-center gap-2 border-b px-3">
    <Search className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.75} />
    <Cmdk.Input
      ref={ref}
      className={cn("flex h-11 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground", className)}
      {...props}
    />
  </div>
));
CommandInput.displayName = "CommandInput";

export const CommandList = ({ className, ...props }: React.ComponentPropsWithoutRef<typeof Cmdk.List>) => (
  <Cmdk.List className={cn("max-h-[340px] overflow-y-auto p-1.5 scrollbar-thin", className)} {...props} />
);

export const CommandEmpty = (props: React.ComponentPropsWithoutRef<typeof Cmdk.Empty>) => (
  <Cmdk.Empty className="py-8 text-center text-sm text-muted-foreground" {...props} />
);

export const CommandGroup = ({ className, ...props }: React.ComponentPropsWithoutRef<typeof Cmdk.Group>) => (
  <Cmdk.Group
    className={cn(
      "[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground",
      className,
    )}
    {...props}
  />
);

export const CommandItem = ({ className, ...props }: React.ComponentPropsWithoutRef<typeof Cmdk.Item>) => (
  <Cmdk.Item
    className={cn(
      "flex cursor-default select-none items-center gap-2.5 rounded-md px-2 py-2 text-[13px] outline-none data-[selected=true]:bg-primary data-[selected=true]:text-primary-foreground [&_svg]:size-4 [&_svg]:stroke-[1.75]",
      className,
    )}
    {...props}
  />
);

export function Kbd({ className, ...props }: React.HTMLAttributes<HTMLElement>) {
  return (
    <kbd
      className={cn(
        "ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded border bg-muted px-1 font-sans text-[10px] font-medium text-muted-foreground",
        className,
      )}
      {...props}
    />
  );
}
