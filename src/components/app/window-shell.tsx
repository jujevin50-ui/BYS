"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { TradeFormDialog } from "@/components/trades/trade-form-dialog";
import { TradeSheet } from "@/components/trades/trade-sheet";
import { CommandPalette } from "./command-palette";
import { KeyboardShortcuts } from "./shortcuts";
import { MobileNav, Sidebar } from "./sidebar";
import { Titlebar } from "./titlebar";
import { UIStateProvider } from "./ui-state";

/** Fenêtre façon macOS : titlebar + sidebar translucide + contenu. */
export function WindowShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const mainRef = useRef<HTMLElement>(null);
  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
  }, [pathname]);
  return (
    <UIStateProvider>
      <div className="h-dvh p-0 lg:p-3">
        <div className="flex h-full flex-col overflow-hidden bg-window lg:rounded-[14px] lg:border lg:shadow-window">
          <Titlebar />
          <MobileNav />
          <div className="flex min-h-0 flex-1">
            <Sidebar />
            <main ref={mainRef} className="min-w-0 flex-1 overflow-y-auto bg-background scrollbar-thin">
              <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">{children}</div>
            </main>
          </div>
        </div>
      </div>
      <TradeFormDialog />
      <TradeSheet />
      <CommandPalette />
      <KeyboardShortcuts />
    </UIStateProvider>
  );
}
