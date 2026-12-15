"use client";

import { Save } from "lucide-react";
import { SjLogo } from "./logo";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { useStore } from "@/lib/data/store";
import { cn } from "@/lib/utils";
import { useUI } from "./ui-state";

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

/** En-tête de la sidebar : nom de l'app + petit bouton d'enregistrement. */
export function SidebarFileHeader() {
  const { repoLabel, save } = useFileActions();
  return (
    <div className="flex items-center justify-between border-b px-4 pb-3 pt-4">
      <p className="flex items-center gap-2 text-[17px] font-bold tracking-tight text-white" title={repoLabel}><SjLogo size={26} s="#9B80F5" j="#22BFD0" />BYS</p>
      <SaveButton onSave={() => void save()} />
    </div>
  );
}

function SaveButton({ onSave }: { onSave: () => void }) {
  const { saveState } = useStore();
  const pending = saveState === "dirty" || saveState === "error";
  return (
    <Tooltip content={pending ? "Modifications non enregistrées · ⌘S" : "Enregistré · ⌘S"}>
      <Button variant="ghost" size="icon-sm" onClick={onSave} aria-label="Enregistrer" className="relative text-white hover:bg-white/10 hover:text-white">
        <Save />
        <span className={cn("absolute right-1 top-1 size-1.5 rounded-full", pending ? "bg-amber-400" : saveState === "saving" ? "animate-pulse bg-amber-400" : "bg-gain")} />
      </Button>
    </Tooltip>
  );
}

/** Barre simple pour mobile (la sidebar y est masquée). */
export function MobileTopBar() {
  const { save } = useFileActions();
  return (
    <header className="flex h-12 shrink-0 items-center justify-between border-b bg-window px-3 md:hidden">
      <p className="flex items-center gap-1.5 text-[15px] font-bold tracking-tight"><SjLogo size={22} />BYS</p>
      <SaveButton onSave={() => void save()} />
    </header>
  );
}
