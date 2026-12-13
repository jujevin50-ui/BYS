"use client";

import { formatDistanceToNowStrict } from "date-fns";
import { fr } from "date-fns/locale";
import { Command, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { useStore } from "@/lib/data/store";
import { cn } from "@/lib/utils";
import { useUI } from "./ui-state";

function TrafficLights({ onClose }: { onClose: () => void }) {
  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.();
  };
  return (
    <div className="group/lights no-drag flex items-center gap-2">
      <button
        aria-label="Fermer le fichier"
        onClick={onClose}
        className="flex size-3 items-center justify-center rounded-full bg-[#ff5f57] ring-1 ring-inset ring-black/10"
      >
        <svg viewBox="0 0 12 12" className="size-2 opacity-0 transition-opacity group-hover/lights:opacity-60" aria-hidden>
          <path d="M3.5 3.5l5 5M8.5 3.5l-5 5" stroke="#4d0000" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      </button>
      <span aria-hidden className="flex size-3 items-center justify-center rounded-full bg-[#febc2e] ring-1 ring-inset ring-black/10">
        <svg viewBox="0 0 12 12" className="size-2 opacity-0 transition-opacity group-hover/lights:opacity-60">
          <path d="M3 6h6" stroke="#985700" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      </span>
      <button
        aria-label="Plein écran"
        onClick={toggleFullscreen}
        className="flex size-3 items-center justify-center rounded-full bg-[#28c840] ring-1 ring-inset ring-black/10"
      >
        <svg viewBox="0 0 12 12" className="size-2 opacity-0 transition-opacity group-hover/lights:opacity-60" aria-hidden>
          <path d="M3.5 7.5V3.5h4M8.5 4.5v4h-4" stroke="#006500" strokeWidth="1.2" strokeLinejoin="round" fill="none" />
        </svg>
      </button>
    </div>
  );
}

function SaveStatus() {
  const { saveState, lastSavedAt, canAutoSave } = useStore();
  const [, tick] = useState(0);
  useEffect(() => {
    const i = setInterval(() => tick((n) => n + 1), 30_000);
    return () => clearInterval(i);
  }, []);

  const label =
    saveState === "saving"
      ? "Enregistrement…"
      : saveState === "error"
        ? "Erreur d'enregistrement"
        : saveState === "dirty"
          ? canAutoSave
            ? "Modifié"
            : "Non enregistré"
          : saveState === "saved" && lastSavedAt
            ? `Enregistré ${formatDistanceToNowStrict(lastSavedAt, { locale: fr, addSuffix: true })}`
            : canAutoSave
              ? "Sauvegarde auto"
              : "Non enregistré";

  return (
    <span className="hidden items-center gap-1.5 text-[11px] text-muted-foreground sm:inline-flex">
      <span
        className={cn(
          "size-1.5 rounded-full",
          saveState === "saved" ? "bg-gain" : saveState === "error" ? "bg-loss" : saveState === "saving" ? "animate-pulse bg-amber-400" : "bg-muted-foreground/40",
        )}
      />
      {label}
    </span>
  );
}

export function Titlebar() {
  const { repoLabel, save, close, saveState } = useStore();
  const { setPaletteOpen } = useUI();
  const router = useRouter();

  const onClose = () => {
    if ((saveState === "dirty" || saveState === "error") && !confirm("Des modifications ne sont pas enregistrées. Fermer quand même ?")) return;
    close();
    router.push("/");
  };

  return (
    <header className="drag-region relative flex h-12 shrink-0 items-center gap-3 border-b bg-window/80 px-4 backdrop-blur-xl">
      <TrafficLights onClose={onClose} />
      <div className="pointer-events-none absolute inset-x-0 flex justify-center">
        <div className="pointer-events-auto flex min-w-0 items-center gap-2 px-24 sm:px-28">
          <span className="truncate text-[13px] font-semibold">Track Record</span>
          <span className="hidden text-muted-foreground/50 sm:inline">·</span>
          <span className="hidden truncate text-[13px] text-muted-foreground sm:inline">{repoLabel}</span>
        </div>
      </div>
      <div className="no-drag ml-auto flex items-center gap-2">
        <SaveStatus />
        <Tooltip content="Palette de commandes  ⌘K" side="bottom">
          <Button variant="ghost" size="icon-sm" onClick={() => setPaletteOpen(true)} aria-label="Palette de commandes">
            <Command />
          </Button>
        </Tooltip>
        <Tooltip content="Enregistrer  ⌘S" side="bottom">
          <Button variant="secondary" size="sm" onClick={() => void save()}>
            <Save />
            <span className="hidden sm:inline">Save</span>
          </Button>
        </Tooltip>
      </div>
    </header>
  );
}
