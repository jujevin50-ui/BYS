"use client";

import { Activity, FilePlus2, FileSearch, FolderOpen, Plus, Save, Users, X } from "lucide-react";
import { useRouter } from "next/navigation";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, Kbd } from "@/components/ui/command";
import { useTrackRecord } from "@/lib/data/store";
import { money } from "@/lib/format";
import { fdate } from "@/lib/format";
import { ALL_NAV } from "./nav";
import { TraderAvatar } from "./trader-avatar";
import { useUI } from "./ui-state";

export function CommandPalette() {
  const { paletteOpen, setPaletteOpen, openNewTrade, openTradeSheet, openAnalysisForm } = useUI();
  const { data, save, saveAs, trader, setTrader, close } = useTrackRecord();
  const recent = (trader === "all" ? data.trades : data.trades.filter((t) => t.traderId === trader)).slice(0, 30);
  const router = useRouter();

  const run = (fn: () => void) => {
    setPaletteOpen(false);
    fn();
  };

  return (
    <DialogPrimitive.Root open={paletteOpen} onOpenChange={setPaletteOpen}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/20 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content className="fixed left-1/2 top-[18%] z-50 w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-xl border bg-popover/95 shadow-window backdrop-blur-2xl data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-[0.98]">
          <DialogPrimitive.Title className="sr-only">Palette de commandes</DialogPrimitive.Title>
          <Command loop>
            <CommandInput placeholder="Aller à, rechercher un trade, une action…" />
            <CommandList>
              <CommandEmpty>Aucun résultat.</CommandEmpty>
              <CommandGroup heading="Navigation">
                {ALL_NAV.map((i) => (
                  <CommandItem key={i.href} value={`aller ${i.label}`} onSelect={() => run(() => router.push(i.href))}>
                    <i.icon />
                    {i.label}
                  </CommandItem>
                ))}
              </CommandGroup>
              <CommandGroup heading="Actions">
                <CommandItem value="nouveau trade ajouter" onSelect={() => run(() => openNewTrade())}>
                  <Plus /> Nouveau trade <Kbd>N</Kbd>
                </CommandItem>
                <CommandItem value="nouvelle analyse fiche setup" onSelect={() => run(() => openAnalysisForm())}>
                  <FileSearch /> Nouvelle analyse <Kbd>A</Kbd>
                </CommandItem>
                <CommandItem value="ouvrir une position trade en cours" onSelect={() => run(() => openNewTrade(undefined, { mode: "open" }))}>
                  <Activity /> Ouvrir une position
                </CommandItem>
                <CommandItem value="enregistrer save" onSelect={() => run(() => void save())}>
                  <Save /> Enregistrer <Kbd>⌘S</Kbd>
                </CommandItem>
                <CommandItem value="enregistrer sous nouveau fichier" onSelect={() => run(() => void saveAs())}>
                  <FilePlus2 /> Enregistrer sous…
                </CommandItem>
                <CommandItem value="espace binôme les deux traders" onSelect={() => run(() => setTrader("all"))}>
                  <Users /> Espace binôme (les deux)
                </CommandItem>
                {data.traders.map((t) => (
                  <CommandItem key={t.id} value={`espace ${t.name}`} onSelect={() => run(() => setTrader(t.id))}>
                    <TraderAvatar trader={t} size={16} /> Passer dans l&apos;espace de {t.name}
                  </CommandItem>
                ))}
                <CommandItem
                  value="fermer le fichier ouvrir un autre"
                  onSelect={() =>
                    run(() => {
                      close();
                      router.push("/");
                    })
                  }
                >
                  <FolderOpen /> Ouvrir un autre fichier
                </CommandItem>
              </CommandGroup>
              <CommandGroup heading="Trades récents">
                {recent.map((t) => (
                  <CommandItem
                    key={t.id}
                    value={`trade ${t.pair} ${t.setup} ${fdate(t.date)} ${t.id}`}
                    onSelect={() =>
                      run(() => {
                        router.push("/trades");
                        openTradeSheet(t.id);
                      })
                    }
                  >
                    <span className={`size-2 rounded-full ${t.traderId === "a" ? "bg-traderA" : "bg-traderB"}`} />
                    <span className="font-medium">{t.pair}</span>
                    <span className="opacity-60">{fdate(t.date, "d MMM")}</span>
                    <span className="tabular ml-auto opacity-80">{money(t.pnl, data.currency, { sign: true })}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
            <div className="flex items-center gap-3 border-t px-3 py-2 text-[11px] text-muted-foreground">
              <span className="flex items-center gap-1"><Kbd className="ml-0">↑↓</Kbd> naviguer</span>
              <span className="flex items-center gap-1"><Kbd className="ml-0">↵</Kbd> ouvrir</span>
              <span className="ml-auto flex items-center gap-1"><Kbd className="ml-0">esc</Kbd> <X className="size-3" /></span>
            </div>
          </Command>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
