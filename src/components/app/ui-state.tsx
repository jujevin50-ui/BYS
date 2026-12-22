"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import type { Analysis, OpenPosition, Trade, TradeInput } from "@/lib/types";

export type TradeFormMode = "closed" | "open";

export interface TradeFormState {
  open: boolean;
  /** Trade clôturé en cours d'édition */
  editing: Trade | null;
  /** Position en cours en cours d'édition */
  editingPosition: OpenPosition | null;
  defaultDate?: Date;
  /** « closed » = trade terminé · « open » = position en cours */
  mode: TradeFormMode;
  /** Pré-remplissage (ex : depuis une fiche d'analyse) */
  prefill?: Partial<TradeInput>;
  analysisId?: string;
}

interface UIState {
  tradeForm: TradeFormState;
  openNewTrade: (defaultDate?: Date, opts?: { mode?: TradeFormMode; prefill?: Partial<TradeInput>; analysisId?: string }) => void;
  openEditTrade: (t: Trade) => void;
  openEditPosition: (p: OpenPosition) => void;
  closeTradeForm: () => void;

  /** Panneau latéral de détail d'un trade */
  sheetTradeId: string | null;
  openTradeSheet: (id: string) => void;
  closeTradeSheet: () => void;
  /** Trades de la liste affichée, dans son ordre : la fiche passe de l'un à l'autre */
  sheetOrder: string[];
  setSheetOrder: (ids: string[]) => void;

  /** Fiche d'analyse */
  analysisForm: { open: boolean; editing: Analysis | null };
  openAnalysisForm: (a?: Analysis) => void;
  closeAnalysisForm: () => void;

  /** Clôture d'une position */
  closingPositionId: string | null;
  setClosingPositionId: (id: string | null) => void;

  /** Palette de commandes ⌘K */
  paletteOpen: boolean;
  setPaletteOpen: (v: boolean) => void;
}

const Ctx = createContext<UIState | null>(null);

const CLOSED_FORM: TradeFormState = { open: false, editing: null, editingPosition: null, mode: "closed" };

export function UIStateProvider({ children }: { children: ReactNode }) {
  const [tradeForm, setTradeForm] = useState<TradeFormState>(CLOSED_FORM);
  const [sheetTradeId, setSheetTradeId] = useState<string | null>(null);
  const [sheetOrder, setSheetOrder] = useState<string[]>([]);
  const closeTradeSheet = useCallback(() => setSheetTradeId(null), []);
  const [analysisForm, setAnalysisForm] = useState<UIState["analysisForm"]>({ open: false, editing: null });
  const [closingPositionId, setClosingPositionId] = useState<string | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);

  const openNewTrade = useCallback<UIState["openNewTrade"]>(
    (defaultDate, opts) =>
      setTradeForm({ ...CLOSED_FORM, open: true, defaultDate, mode: opts?.mode ?? "closed", prefill: opts?.prefill, analysisId: opts?.analysisId }),
    [],
  );
  const openEditTrade = useCallback((t: Trade) => setTradeForm({ ...CLOSED_FORM, open: true, editing: t }), []);
  const openEditPosition = useCallback((p: OpenPosition) => setTradeForm({ ...CLOSED_FORM, open: true, editingPosition: p, mode: "open" }), []);
  const closeTradeForm = useCallback(() => setTradeForm((s) => ({ ...s, open: false })), []);

  const value = useMemo<UIState>(
    () => ({
      tradeForm,
      openNewTrade,
      openEditTrade,
      openEditPosition,
      closeTradeForm,
      sheetTradeId,
      openTradeSheet: setSheetTradeId,
      closeTradeSheet,
      sheetOrder,
      setSheetOrder,
      analysisForm,
      openAnalysisForm: (a) => setAnalysisForm({ open: true, editing: a ?? null }),
      closeAnalysisForm: () => setAnalysisForm((s) => ({ ...s, open: false })),
      closingPositionId,
      setClosingPositionId,
      paletteOpen,
      setPaletteOpen,
    }),
    [tradeForm, openNewTrade, openEditTrade, openEditPosition, closeTradeForm, sheetTradeId, closeTradeSheet, sheetOrder, analysisForm, closingPositionId, paletteOpen],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useUI() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useUI doit être utilisé dans <UIStateProvider>");
  return ctx;
}
