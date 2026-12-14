"use client";

import { useEffect } from "react";
import { useStore } from "@/lib/data/store";
import { useUI } from "./ui-state";

function isTyping(target: EventTarget | null) {
  const el = target as HTMLElement | null;
  if (!el) return false;
  return el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName);
}

/** N = nouveau trade · A = nouvelle analyse · ⌘/Ctrl+S = enregistrer · ⌘/Ctrl+K = palette */
export function KeyboardShortcuts() {
  const { save } = useStore();
  const { openNewTrade, openAnalysisForm, setPaletteOpen, paletteOpen, tradeForm } = useUI();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void save();
        return;
      }
      if (mod && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen(!paletteOpen);
        return;
      }
      const key = e.key.toLowerCase();
      if (!mod && !e.altKey && (key === "n" || key === "a") && !isTyping(e.target) && !tradeForm.open && !paletteOpen) {
        if (document.querySelector("[role=dialog]")) return;
        e.preventDefault();
        if (key === "n") { if (location.pathname.startsWith("/trades")) openNewTrade(); }
        else openAnalysisForm();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [save, openNewTrade, openAnalysisForm, setPaletteOpen, paletteOpen, tradeForm.open]);

  return null;
}
