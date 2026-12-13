"use client";

import { useEffect } from "react";
import { useStore } from "@/lib/data/store";
import { useUI } from "./ui-state";

function isTyping(target: EventTarget | null) {
  const el = target as HTMLElement | null;
  if (!el) return false;
  return el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName);
}

/** N = nouveau trade · ⌘/Ctrl+S = enregistrer · ⌘/Ctrl+K = palette */
export function KeyboardShortcuts() {
  const { save } = useStore();
  const { openNewTrade, setPaletteOpen, paletteOpen, tradeForm } = useUI();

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
      if (!mod && !e.altKey && e.key.toLowerCase() === "n" && !isTyping(e.target) && !tradeForm.open && !paletteOpen) {
        if (document.querySelector("[role=dialog]")) return;
        e.preventDefault();
        openNewTrade();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [save, openNewTrade, setPaletteOpen, paletteOpen, tradeForm.open]);

  return null;
}
