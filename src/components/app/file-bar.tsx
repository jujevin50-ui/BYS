"use client";

import { formatDistanceToNowStrict } from "date-fns";
import { fr } from "date-fns/locale";
import { Command, LogOut, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { useStore } from "@/lib/data/store";
import { cn } from "@/lib/utils";
import { useUI } from "./ui-state";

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
    <span className="inline-flex min-w-0 items-center gap-1.5 text-[11px] text-muted-foreground">
      <span
        className={cn(
          "size-1.5 shrink-0 rounded-full",
          saveState === "saved" ? "bg-gain" : saveState === "error" ? "bg-loss" : saveState === "saving" ? "animate-pulse bg-amber-400" : "bg-muted-foreground/40",
        )}
      />
      <span className="truncate">{label}</span>
    </span>
  );
}

function useFileActions() {
  const { repoLabel, save, close, saveState } = useStore();
  const { setPaletteOpen } = useUI();
  const router = useRouter();
  const onClose = () => {
    if ((saveState === "dirty" || saveState === "error") && !confirm("Des modifications ne sont pas enregistrées. Fermer quand même ?")) return;
    close();
    router.push("/");
  };
  return { repoLabel, save, onClose, openPalette: () => setPaletteOpen(true) };
}

/** En-tête de la sidebar : fichier, état de sauvegarde, actions. */
export function SidebarFileHeader() {
  const { repoLabel, save, onClose, openPalette } = useFileActions();
  return (
    <div className="space-y-2 border-b px-3 pb-3 pt-4">
      <div className="min-w-0 px-1">
        <p className="truncate text-[13px] font-semibold">Track Record</p>
        <p className="truncate text-[11px] text-muted-foreground" title={repoLabel}>
          {repoLabel}
        </p>
        <SaveStatus />
      </div>
      <div className="flex items-center gap-1">
        <Tooltip content="Enregistrer  ⌘S">
          <Button variant="secondary" size="sm" className="flex-1" onClick={() => void save()}>
            <Save />
            Save
          </Button>
        </Tooltip>
        <Tooltip content="Palette de commandes  ⌘K">
          <Button variant="ghost" size="icon-sm" onClick={openPalette} aria-label="Palette de commandes">
            <Command />
          </Button>
        </Tooltip>
        <Tooltip content="Fermer le fichier">
          <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Fermer le fichier">
            <LogOut />
          </Button>
        </Tooltip>
      </div>
    </div>
  );
}

/** Barre simple pour mobile (la sidebar y est masquée). */
export function MobileTopBar() {
  const { repoLabel, save, onClose, openPalette } = useFileActions();
  return (
    <header className="flex h-12 shrink-0 items-center gap-2 border-b bg-window px-3 md:hidden">
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-semibold leading-tight">Track Record</p>
        <p className="truncate text-[11px] leading-tight text-muted-foreground">{repoLabel}</p>
      </div>
      <Button variant="ghost" size="icon-sm" onClick={openPalette} aria-label="Palette de commandes">
        <Command />
      </Button>
      <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Fermer le fichier">
        <LogOut />
      </Button>
      <Button variant="secondary" size="sm" onClick={() => void save()}>
        <Save />
        Save
      </Button>
    </header>
  );
}
