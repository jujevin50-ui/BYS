"use client";

import { usePathname } from "next/navigation";
import { useRef } from "react";
import { AnalysisFormDialog } from "@/components/desk/analysis-form-dialog";
import { ClosePositionDialog } from "@/components/desk/close-position-dialog";
import { TradeFormDialog } from "@/components/trades/trade-form-dialog";
import { TradeSheet } from "@/components/trades/trade-sheet";
import { CommandPalette } from "./command-palette";
import { KeyboardShortcuts } from "./shortcuts";
import { MobileNav, TopNav } from "./sidebar";
import { MobileTopBar } from "./file-bar";
import { UIStateProvider } from "./ui-state";
import { useScrollMemory } from "./use-scroll-memory";
import { useStore, useTrackRecord } from "@/lib/data/store";

/** Coquille de l'app : barre de menu centrée + contenu. */
export function WindowShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const mainRef = useRef<HTMLElement>(null);
  const { trader } = useTrackRecord();
  const { refreshKey } = useStore();
  useScrollMemory(mainRef, `${pathname}:${trader}`, refreshKey);
  return (
    <UIStateProvider>
      <div className="h-app">
        <div className="flex h-full flex-col overflow-hidden bg-window">
          <MobileTopBar />
          <MobileNav />
          <TopNav />
          <div className="flex min-h-0 flex-1 bg-background">
            <main ref={mainRef} className="min-w-0 flex-1 overflow-y-auto overflow-x-hidden bg-background scrollbar-thin">
              <div key={`${pathname}:${trader}:${refreshKey}`} className="page-enter mx-auto max-w-[1600px] px-4 py-5 sm:px-6 sm:py-6 lg:px-8">{children}</div>
            </main>
          </div>
        </div>
      </div>
      <TradeFormDialog />
      <TradeSheet />
      <AnalysisFormDialog />
      <ClosePositionDialog />
      <CommandPalette />
      <KeyboardShortcuts />
    </UIStateProvider>
  );
}
