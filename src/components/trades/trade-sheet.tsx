"use client";

import { useEffect } from "react";
import { useUI } from "@/components/app/ui-state";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { TradeDetail, useSheetTrade } from "./trade-detail";

/** Fiche d'un trade par-dessus la page. Absente quand le Trade log l'affiche lui-même à côté de sa liste. */
export function TradeSheet() {
  const { closeTradeSheet, sheetDocked } = useUI();
  const value = useSheetTrade();
  return (
    <Sheet open={!!value && !sheetDocked} onOpenChange={(o) => !o && closeTradeSheet()}>
      <SheetContent aria-describedby={undefined} hideClose className="inset-y-0 right-0 w-full max-w-[600px] rounded-none border-y-0 border-r-0">
        {value && (
          <>
            <SheetTitle className="sr-only">Trade {value.trade.pair}</SheetTitle>
            <TradeDetail key={value.trade.id} value={value} onClose={closeTradeSheet} />
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

/** Fiche à côté de la liste (grand écran) : la liste reste utilisable, un clic sur une autre ligne change de trade. */
export function TradeSidePanel() {
  const { closeTradeSheet } = useUI();
  const value = useSheetTrade();
  const open = !!value;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      // Échap ferme d'abord ce qui est au-dessus : fenêtre, menu, capture agrandie
      if (e.key !== "Escape" || e.defaultPrevented || document.querySelector("[role=dialog],[role=menu],[role=listbox]")) return;
      closeTradeSheet();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, closeTradeSheet]);

  if (!value) return null;
  return (
    <aside
      aria-label={`Trade ${value.trade.pair}`}
      className="sticky top-6 flex h-[calc(100dvh/var(--app-zoom,1)-108px)] w-[420px] shrink-0 flex-col overflow-hidden rounded-xl border bg-card"
    >
      <TradeDetail key={value.trade.id} value={value} onClose={closeTradeSheet} />
    </aside>
  );
}
