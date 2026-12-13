"use client";

import { Toaster as Sonner } from "sonner";

export function Toaster() {
  return (
    <Sonner
      position="bottom-right"
      theme="system"
      toastOptions={{
        classNames: {
          toast:
            "!rounded-xl !border !border-border !bg-popover/95 !text-popover-foreground !shadow-pop backdrop-blur-xl !text-[13px]",
          description: "!text-muted-foreground",
        },
      }}
    />
  );
}
