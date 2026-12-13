"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import type { Trade } from "@/lib/types";

interface UIState {
  /** Modale « + Trade » (création ou édition) */
  tradeForm: { open: boolean; editing: Trade | null; defaultDate?: Date };
  openNewTrade: (defaultDate?: Date) => void;
  openEditTrade: (t: Trade) => void;
  closeTradeForm: () => void;

  /** Panneau latéral de détail d'un trade */
  sheetTradeId: string | null;
  openTradeSheet: (id: string) => void;
  closeTradeSheet: () => void;

  /** Palette de commandes ⌘K */
  paletteOpen: boolean;
  setPaletteOpen: (v: boolean) => void;
}

const Ctx = createContext<UIState | null>(null);

export function UIStateProvider({ children }: { children: ReactNode }) {
  const [tradeForm, setTradeForm] = useState<UIState["tradeForm"]>({ open: false, editing: null });
  const [sheetTradeId, setSheetTradeId] = useState<string | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);

  const openNewTrade = useCallback((defaultDate?: Date) => setTradeForm({ open: true, editing: null, defaultDate }), []);
  const openEditTrade = useCallback((t: Trade) => setTradeForm({ open: true, editing: t }), []);
  const closeTradeForm = useCallback(() => setTradeForm((s) => ({ ...s, open: false })), []);

  const value = useMemo(
    () => ({
      tradeForm,
      openNewTrade,
      openEditTrade,
      closeTradeForm,
      sheetTradeId,
      openTradeSheet: setSheetTradeId,
      closeTradeSheet: () => setSheetTradeId(null),
      paletteOpen,
      setPaletteOpen,
    }),
    [tradeForm, openNewTrade, openEditTrade, closeTradeForm, sheetTradeId, paletteOpen],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useUI() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useUI doit être utilisé dans <UIStateProvider>");
  return ctx;
}
