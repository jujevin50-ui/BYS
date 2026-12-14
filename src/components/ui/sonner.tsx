"use client";

import { Toaster as Sonner } from "sonner";
import { useTheme } from "@/lib/theme";

export function Toaster() {
  const { resolved } = useTheme();
  return (
    <Sonner
      position="bottom-right"
      theme={resolved}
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
