"use client";

import { useUI } from "@/components/app/ui-state";
import { Sheet } from "@/components/ui/sheet";
import { TradeDetail, useSheetTrade } from "./trade-detail";

/**
 * Lecture d'un trade : panneau ancré à droite. Avec des captures il s'étend sur tout l'écran pour les montrer en grand ;
 * sans capture il reste étroit. La colonne d'informations garde la même place dans les deux cas.
 */
export function TradeSheet() {
  const { closeTradeSheet } = useUI();
  const value = useSheetTrade();
  return (
    <Sheet open={!!value} onOpenChange={(o) => !o && closeTradeSheet()}>
      {value && <TradeDetail value={value} onClose={closeTradeSheet} />}
    </Sheet>
  );
}
